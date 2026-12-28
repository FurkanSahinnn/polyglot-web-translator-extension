import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { VARIANTS, isRunning, startHost, until } from '../test-support/harness.js';

const variants = /** @type {import('../test-support/harness.js').Variant[]} */ (Object.keys(VARIANTS));

for (const variant of variants) {
  test(`${variant}: translates and streams`, async (t) => {
    const host = await startHost(t, variant);
    const text = 'Merhaba 👋 "$(id)" {env:HOME} @/etc/passwd %PATH% \\';
    const reply = await host.translate(text);
    assert.equal(reply.type, 'done');
    assert.equal(reply.text, `<${text}>`);
    assert.equal(reply.truncated, false);
    assert.ok(reply.model);
    assert.equal(host.replies.filter((item) => item.type === 'delta').length, 3);
  });

  test(`${variant}: page text never reaches the command line or the configuration`, async (t) => {
    const host = await startHost(t, variant);
    await host.translate('page-text', { system: 'system-text {env:HOME}' });
    const starts = host.calls().filter((call) => call.args);
    assert.ok(starts.length > 0);
    assert.doesNotMatch(JSON.stringify(starts.map(({ args, config }) => [args, config])), /page-text/);
    if (variant !== 'claude') {
      assert.doesNotMatch(JSON.stringify(starts.map(({ args, config }) => [args, config])), /system-text/);
    }
    assert.match(JSON.stringify(host.calls()), /system-text \{env:HOME\}/);
  });

  test(`${variant}: reports its status and models`, async (t) => {
    const host = await startHost(t, variant);
    const status = await host.status();
    assert.equal(status.state, 'ready');
    assert.match(status.version, /^\d+\.\d+\.\d+$/);
    assert.equal(status.account, { claude: 'Max', codex: 'ChatGPT Plus', 'opencode 1': 'acme', 'opencode 2': 'acme' }[variant]);
    const reply = await host.models();
    assert.deepEqual(
      reply.models,
      {
        claude: [{ value: 'opus', label: 'Opus' }],
        codex: [{ value: 'gpt-a', label: 'GPT A' }, { value: 'gpt-b', label: 'GPT B' }],
        'opencode 1': [{ value: 'acme/one', label: 'Acme / One' }],
        'opencode 2': [{ value: 'acme/one', label: 'Acme / One' }]
      }[variant]
    );
    assert.equal(reply.defaultModel, { claude: 'haiku', codex: 'gpt-a', 'opencode 1': 'acme/one', 'opencode 2': 'acme/one' }[variant]);
  });

  test(`${variant}: says when it is signed out`, async (t) => {
    const host = await startHost(t, variant, { mode: 'signed-out' });
    assert.equal((await host.status()).state, 'signed-out');
    if (variant === 'claude' || variant === 'codex') assert.equal((await host.translate()).code, 'cli-signed-out');
  });

  test(`${variant}: stops when a tool shows up`, async (t) => {
    for (const mode of ['tools', 'tool-call']) {
      const host = await startHost(t, variant, { mode });
      const reply = await host.translate();
      assert.equal(reply.code, 'cli-unsafe', mode);
      assert.equal(reply.text, '');
    }
  });

  for (const [mode, code] of Object.entries({ limit: 'rate-limited', 'no-model': 'model-unavailable', offline: 'network', crash: 'cli-error', interrupted: 'network' })) {
    test(`${variant}: ${mode} becomes ${code}`, async (t) => {
      const host = await startHost(t, variant, { mode });
      const reply = await host.translate('Hello', { model: 'acme/one' });
      assert.equal(reply.type, 'error');
      assert.equal(reply.code, code, reply.message);
    });
  }

  test(`${variant}: gives up on a tool that goes silent`, async (t) => {
    const host = await startHost(t, variant, { mode: 'silent', limits: { idleMs: 1500 } });
    assert.equal((await host.translate()).code, 'timeout');
  });

  test(`${variant}: limits the total time and the length`, async (t) => {
    const slow = await startHost(t, variant, { mode: 'slow', limits: { totalMs: 3000 } });
    const late = await slow.translate();
    assert.equal(late.code, 'timeout');
    assert.equal(late.text, '<Hello>');

    const huge = await startHost(t, variant, { mode: 'huge', limits: { outputChars: 250_000 } });
    const long = await huge.translate();
    assert.equal(long.type, 'done');
    assert.equal(long.truncated, true);
    assert.equal(long.text.length, 250_000);
  });

  test(`${variant}: cancelling and leaving end every process`, async (t) => {
    const host = await startHost(t, variant, { mode: 'grandchild' });
    void host.host.handle({ type: 'translate', id: 'x', engine: VARIANTS[variant].engine, system: 's', user: 'u' });
    await until(() => host.calls().some((call) => call.grandchild));
    const { grandchild } = host.calls().find((call) => call.grandchild);
    assert.ok(isRunning(grandchild));
    void host.host.handle({ type: 'cancel', id: 'x' });
    assert.equal((await host.next((reply) => reply.id === 'x')).code, 'cancelled');
    // Claude has a process per translation; the others keep theirs until we leave.
    if (variant !== 'claude') await host.host.shutdown();
    await until(() => !isRunning(grandchild), 5000);
  });

  test(`${variant}: runs three at a time and keeps them apart`, async (t) => {
    const host = await startHost(t, variant);
    const texts = Array.from({ length: 8 }, (_, i) => `text ${i}`);
    const replies = await Promise.all(texts.map((text) => host.translate(text)));
    assert.deepEqual(replies.map((reply) => reply.text), texts.map((text) => `<${text}>`));
    if (variant !== 'claude') {
      // OpenCode also starts once to find out which MCP servers to switch off.
      const starts = host.calls().filter((call) => call.started);
      assert.equal(starts.length, variant === 'codex' ? 1 : 2, 'one server for all');
    }
  });
}

test('claude: is started without tools, settings files or sessions', async (t) => {
  const host = await startHost(t, 'claude');
  await host.translate('Hello', { model: 'sonnet' });
  const { args, env, cwd } = host.calls().find((call) => call.args?.includes('--system-prompt'));
  assert.deepEqual(args, [
    '-p', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
    '--no-session-persistence', '--safe-mode', '--strict-mcp-config', '--tools', '',
    '--settings', '{"permissions":{"deny":["Read"]}}', '--disable-slash-commands',
    '--model', 'sonnet', '--effort', 'low', '--system-prompt', 'Translate to Turkish.'
  ]);
  assert.equal(env.attachments, '1', '@path mentions would read files');
  assert.deepEqual(readdirSync(cwd), []);
});

test('claude: does not trust a stream that never listed its tools', async (t) => {
  const host = await startHost(t, 'claude', { mode: 'no-init' });
  assert.equal((await host.translate()).code, 'cli-unsafe');
});

test('a version too old to be used without tools', async (t) => {
  for (const variant of /** @type {const} */ (['claude', 'codex', 'opencode 2'])) {
    const host = await startHost(t, variant, { mode: 'old' });
    assert.equal((await host.status()).state, 'outdated', variant);
    assert.equal((await host.translate()).code, 'cli-outdated', variant);
  }
});

test('an answer cut off by the model is marked', async (t) => {
  for (const variant of /** @type {const} */ (['claude', 'opencode 2'])) {
    const host = await startHost(t, variant, { mode: 'cut' });
    assert.equal((await host.translate()).truncated, true, variant);
  }
});

test('codex: isolates every thread, refuses requests and drops the thread', async (t) => {
  const host = await startHost(t, 'codex');
  await host.translate('Hello', { model: 'gpt-b' });
  const { params } = host.calls().find((call) => call.method === 'thread/start');
  assert.equal(params.isolatedDynamicTools, true);
  assert.deepEqual([params.dynamicTools, params.environments], [[], []]);
  assert.deepEqual([params.ephemeral, params.sandbox, params.approvalPolicy], [true, 'read-only', 'never']);
  assert.equal(params.developerInstructions, 'Translate to Turkish.');
  assert.equal('effort' in host.calls().find((call) => call.method === 'turn/start').params, false, 'gpt-b has no low effort');
  await until(() => host.calls().some((call) => call.method === 'thread/unsubscribe'));

  const asking = await startHost(t, 'codex', { mode: 'tool-call' });
  await asking.translate();
  await until(() => asking.calls().some((call) => call.answer?.id === 900 && call.answer.error));
});

test('codex: a cancelled turn is interrupted, not left running', async (t) => {
  const host = await startHost(t, 'codex', { mode: 'slow' });
  void host.host.handle({ type: 'translate', id: 'x', engine: 'codex-cli', system: 's', user: 'u' });
  await host.next((reply) => reply.type === 'delta');
  void host.host.handle({ type: 'cancel', id: 'x' });
  await host.next((reply) => reply.code === 'cancelled');
  assert.ok(host.calls().some((call) => call.method === 'turn/interrupt'));
});

test('opencode 1: disables MCP servers, sets the prompt per request, deletes the session', async (t) => {
  const host = await startHost(t, 'opencode 1');
  await host.translate('Hello', { model: 'acme/one' });
  const { config, configDir, args } = host.calls().findLast((call) => call.started);
  assert.deepEqual(args, ['serve', '--pure', '--hostname', '127.0.0.1', '--port', '0']);
  assert.deepEqual(config.mcp, { gmail: { enabled: false } });
  assert.deepEqual(config.agent[config.default_agent].permission, { '*': 'deny' });
  assert.ok(existsSync(path.join(configDir, 'AGENTS.md')), 'hides the global one');
  const prompt = host.calls().find((call) => call.url?.endsWith('/prompt_async')).body;
  assert.equal(prompt.system, 'Translate to Turkish.');
  assert.deepEqual(prompt.model, { providerID: 'acme', modelID: 'one' });
  assert.ok(host.calls().some((call) => call.method === 'DELETE' && call.url === '/session/ses_1'));
});

test('opencode 1: leaving in the middle still deletes the session', async (t) => {
  const host = await startHost(t, 'opencode 1', { mode: 'slow' });
  void host.host.handle({ type: 'translate', id: 'x', engine: 'opencode-cli', system: 's', user: 'u' });
  await host.next((reply) => reply.type === 'delta');
  await host.host.shutdown();
  assert.ok(host.calls().some((call) => call.method === 'DELETE' && call.url === '/session/ses_1'));
});

test('opencode 2: one process per system prompt, no MCP, sessions deleted', async (t) => {
  const host = await startHost(t, 'opencode 2');
  await host.translate('a', { system: 'first' });
  await host.translate('b', { system: 'first' });
  await host.translate('c', { system: 'second' });
  const starts = host.calls().filter((call) => call.args?.[0] === 'acp');
  assert.deepEqual(starts.map((call) => call.system), ['first', 'second']);
  assert.equal(starts[0].config.mcp.servers.gmail.disabled, true);
  assert.deepEqual(starts[0].config.agents[starts[0].config.default_agent].permissions, [{ action: '*', resource: '*', effect: 'deny' }]);
  assert.equal(host.calls().filter((call) => call.method === 'session/delete').length, 3);
});

test('opencode: a preview build without a version is refused', async (t) => {
  const host = await startHost(t, 'opencode 1', { env: { FAKE_VERSION: '0.0.0-next-1' } });
  const status = await host.status();
  assert.equal(status.state, 'outdated');
  assert.match(status.detail, /preview build/);
});

test('a CLI that is not there', async (t) => {
  const host = await startHost(t, 'claude', { config: { claude: { path: path.join(t.name, 'nothing') } } });
  assert.equal((await host.status()).state, 'not-installed');
  assert.equal((await host.translate()).code, 'cli-missing');
});
