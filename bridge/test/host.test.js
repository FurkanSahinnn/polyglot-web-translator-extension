import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FrameReader, encodeFrame } from '../src/framing.js';
import { createLog } from '../src/log.js';
import { isAllowedCaller } from '../src/origin.js';
import { fakeCli, isRunning, readCalls, startHost, tempDir, until } from '../test-support/harness.js';

const MAIN = fileURLToPath(new URL('../src/main.js', import.meta.url));
const ID = 'abcdefghijklmnopabcdefghijklmnop';
const ORIGIN = `chrome-extension://${ID}/`;

test('greets first and only speaks its own protocol', async (t) => {
  const { host, next, ask } = await startHost(t, 'claude');
  assert.equal((await ask({ type: 'hello', protocol: 2, extensionVersion: '9' })).code, 'unsupported-protocol');
  const hello = await ask({ type: 'hello', protocol: 1, extensionVersion: '9' });
  assert.deepEqual([hello.protocol, hello.platform], [1, process.platform]);
  void host.handle(undefined);
  assert.equal((await next((reply) => reply.id === '')).code, 'bad-request');
});

test('keeps ids apart, and forgets them afterwards', async (t) => {
  const { host, next, replies } = await startHost(t, 'claude', { mode: 'slow' });
  const request = { type: 'translate', id: 'same', engine: 'claude-cli', system: 's', user: 'u' };
  void host.handle(request);
  void host.handle(request);
  assert.equal((await next((reply) => reply.id === 'same' && reply.type === 'error')).code, 'bad-request');
  void host.handle({ type: 'cancel', id: 'unknown' });
  void host.handle({ type: 'cancel', id: 'same' });
  await next((reply) => reply.id === 'same' && reply.code === 'cancelled');
  assert.equal(replies.filter((reply) => reply.id === 'unknown').length, 0);
});

test('waiting translations can be cancelled, and there is an end to waiting', async (t) => {
  const { host, next, replies, calls } = await startHost(t, 'claude', {
    mode: 'slow',
    limits: { concurrentPerEngine: 1, queuedPerEngine: 1 }
  });
  const request = (/** @type {string} */ id) => ({ type: 'translate', id, engine: 'claude-cli', system: 's', user: id });
  void host.handle(request('one'));
  await next((reply) => reply.type === 'delta');
  void host.handle(request('two'));
  void host.handle(request('three'));
  assert.equal((await next((reply) => reply.id === 'three')).code, 'rate-limited');
  void host.handle({ type: 'cancel', id: 'two' });
  assert.equal((await next((reply) => reply.id === 'two')).code, 'cancelled');
  assert.deepEqual(calls().filter((call) => call.user).map((call) => call.user), ['Request:\n\none'], 'two never started');
  await until(() => replies.filter((reply) => reply.id === 'one').length === 3);
});

test('a status is remembered for a while, but not after a failure', async (t) => {
  const { status, translate, calls } = await startHost(t, 'claude', { mode: 'limit' });
  const checks = () => calls().filter((call) => call.args?.[0] === 'auth').length;
  await Promise.all([status(), status()]);
  await status();
  assert.equal(checks(), 1);
  await status(true);
  assert.equal(checks(), 2);
  await translate();
  await status();
  assert.equal(checks(), 3);
});

test('only the installed extensions may call', () => {
  const allowed = { chromiumIds: [ID], firefoxIds: ['polyglot@example.com'] };
  assert.ok(isAllowedCaller([ORIGIN], allowed));
  assert.ok(isAllowedCaller([ORIGIN, '--parent-window=0'], allowed));
  assert.ok(isAllowedCaller(['/some/manifest.json', 'polyglot@example.com'], allowed));
  for (const args of [
    [],
    ['chrome-extension://ponmlkjihgfedcbaponmlkjihgfedcba/'],
    [`https://${ID}/`],
    [`${ORIGIN}x`],
    [`x ${ORIGIN}`],
    ['/some/manifest.json'],
    ['/some/manifest.json', 'other@example.com']
  ]) {
    assert.equal(isAllowedCaller(args, allowed), false, args.join(' '));
  }
});

/** The real program, as a browser would start it. @param {import('node:test').TestContext} t */
function startProgram(t, args = [ORIGIN], mode = '') {
  const root = tempDir(t);
  const log = path.join(root, 'calls.jsonl');
  const data = path.join(root, 'data');
  mkdirSync(data);
  writeFileSync(path.join(data, 'install.json'), JSON.stringify({ chromiumIds: [ID], firefoxIds: [] }));
  writeFileSync(path.join(data, 'config.json'), JSON.stringify({ claude: { path: fakeCli('claude') } }));
  const child = spawn(process.execPath, [MAIN, ...args], {
    env: { ...process.env, POLYGLOT_BRIDGE_HOME: data, FAKE_MODE: mode, FAKE_LOG: log }
  });
  child.stdin.on('error', () => {});
  t.after(() => child.kill('SIGKILL'));
  const reader = new FrameReader();
  /** @type {any[]} */
  const replies = [];
  child.stdout.on('data', (chunk) => replies.push(...reader.push(chunk)));
  const exit = new Promise((resolve) => child.once('close', resolve));
  const send = (/** @type {object[]} */ ...messages) => child.stdin.write(Buffer.concat(messages.map(encodeFrame)));
  return { child, replies, exit, send, calls: () => readCalls(log), logFile: path.join(data, 'logs', 'bridge.log') };
}

const hello = { type: 'hello', id: '1', protocol: 1, extensionVersion: '2.0.0' };
const translate = { type: 'translate', id: '2', engine: 'claude-cli', system: 'private-system', user: 'private-text' };

test('the program translates over stdin and stdout, and logs no text', async (t) => {
  const program = startProgram(t);
  program.send(hello, translate);
  await until(() => program.replies.some((reply) => reply.type === 'done'));
  assert.deepEqual(program.replies.map((reply) => reply.type), ['hello', 'delta', 'delta', 'delta', 'done']);
  program.child.stdin.end();
  assert.equal(await program.exit, 0);
  const log = readFileSync(program.logFile, 'utf8');
  assert.match(log, /translated engine="claude-cli"/);
  assert.doesNotMatch(log, /private/);
});

test('the program refuses a stranger without a word', async (t) => {
  const program = startProgram(t, ['chrome-extension://ponmlkjihgfedcbaponmlkjihgfedcba/']);
  program.send(hello);
  assert.equal(await program.exit, 1);
  assert.deepEqual(program.replies, []);
});

test('when the browser leaves, so does everything the program started', async (t) => {
  const program = startProgram(t, [ORIGIN], 'grandchild');
  program.send(hello, translate);
  await until(() => program.calls().some((call) => call.grandchild));
  const { grandchild } = program.calls().find((call) => call.grandchild);
  program.child.stdin.end();
  const started = Date.now();
  assert.equal(await program.exit, 0);
  // Browsers wait two seconds before they kill the program.
  assert.ok(Date.now() - started < 2000);
  await until(() => !isRunning(grandchild), 3000);
});

test('the program gives up on a stream it cannot follow', async (t) => {
  const program = startProgram(t);
  program.child.stdin.write(Buffer.from([255, 255, 255, 255, 1]));
  assert.equal(await program.exit, 1);
});

test('the log starts over when it grows', (t) => {
  const dir = tempDir(t);
  const log = createLog(dir);
  const message = 'word '.repeat(60);
  for (let i = 0; i < 1500; i++) log('event', { message, i });
  const size = (/** @type {string} */ name) => readFileSync(path.join(dir, name)).length;
  assert.ok(size('bridge.log') < 260 * 1024);
  assert.ok(size('bridge.log.1') > 200 * 1024);
});
