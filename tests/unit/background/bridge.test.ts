// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LocalStatusSnapshot } from '@/shared/types';
import {
  installBrokenHost,
  installNativeHost,
  openTranslatePort,
  pageSender,
  sendMessage,
  settle,
  startWorker,
  type WorkerFake
} from './helpers';

const status = (fake: WorkerFake, refresh = false) =>
  sendMessage(fake, { type: 'GET_LOCAL_STATUS', payload: { refresh } }, pageSender()) as Promise<LocalStatusSnapshot>;
const stored = (fake: WorkerFake) => fake.data.localStatus as LocalStatusSnapshot;
const request = { text: 'Hello, how are you?', provider: 'claude-cli', targetLang: 'tr' } as const;

/** All three engines ready; translations are handled by `translate`. */
const readyHost: Parameters<typeof installNativeHost>[1] = (message, reply) => {
  if (message.type === 'status') {
    reply({ type: 'status', id: message.id, engine: message.engine, status: { state: 'ready' } });
  }
};

afterEach(() => {
  vi.useRealTimers();
});

describe('connecting', () => {
  it('does not start the host with the browser', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const fake = await startWorker({}, (f) => (host = installNativeHost(f, readyHost)));
    fake.chrome.runtime.onStartup.emit();
    await settle();
    expect(host.hosts).toHaveLength(0);
  });

  it('says when the permission is missing', async () => {
    const fake = await startWorker();
    expect(await status(fake)).toMatchObject({ bridge: 'permission-needed' });
    expect(await openTranslatePort(fake, request).finished).toMatchObject({ errorCode: 'bridge-permission' });
  });

  it.each([
    ['Specified native messaging host not found.', 'missing', 'bridge-missing'],
    ['No such native application com.polyglot.bridge', 'missing', 'bridge-missing'],
    ['Access to the specified native messaging host is forbidden.', 'missing', 'bridge-missing'],
    ["'runtime.connectNative' is not available in this context.", 'permission-needed', 'bridge-permission'],
    ['Native host has exited.', 'error', 'bridge-error']
  ])('reads %j as %s', async (reason, bridge, errorCode) => {
    const fake = await startWorker({}, (f) => installBrokenHost(f, reason));
    const snapshot = await status(fake);
    expect(snapshot.bridge).toBe(bridge);
    expect(snapshot.detail).toContain(reason);
    if (reason.includes('forbidden')) expect(snapshot.detail).toContain(fake.chrome.runtime.id);
    expect(await openTranslatePort(fake, request).finished).toMatchObject({ success: false, errorCode });
  });

  it('refuses a bridge that speaks another protocol', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const fake = await startWorker({}, (f) => (host = installNativeHost(f, readyHost, 2)));
    expect(await status(fake)).toMatchObject({ bridge: 'outdated' });
    expect(await openTranslatePort(fake, request).finished).toMatchObject({ errorCode: 'bridge-outdated' });
    expect(host.types()).toEqual(['hello', 'hello']);
  });

  it('restarts the extension after the grant only when the browser requires it', async () => {
    const fake = await startWorker();
    fake.chrome.permissions.onAdded.emit({ permissions: ['nativeMessaging'] });
    await settle();
    expect(fake.runtime.reload).toHaveBeenCalledTimes(1);

    const restarted = await startWorker(fake.data);
    expect(restarted.chrome.tabs).toMatchObject({ create: expect.any(Function) });
    const create = (restarted.chrome.tabs as unknown as { create: ReturnType<typeof vi.fn> }).create;
    expect(create).toHaveBeenCalledWith({ url: expect.stringMatching(/options\/index\.html#local$/) });
    expect(restarted.data.resumeLocalSetup).toBe(false);

    const capable = await startWorker({}, (f) => void installNativeHost(f, readyHost));
    capable.chrome.permissions.onAdded.emit({ permissions: ['nativeMessaging'] });
    await settle();
    expect(capable.runtime.reload).not.toHaveBeenCalled();
  });

  it('closes the port after a few idle minutes and opens a new one when needed', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const fake = await startWorker({}, (f) => (host = installNativeHost(f, readyHost)));
    vi.useFakeTimers();
    const first = status(fake, true);
    await vi.advanceTimersByTimeAsync(100);
    await first;
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(host.hosts[0].closed).toBe(false);
    await vi.advanceTimersByTimeAsync(2 * 60_000);
    expect(host.hosts[0].closed).toBe(true);
    const second = status(fake, true);
    await vi.advanceTimersByTimeAsync(100);
    expect((await second).bridge).toBe('ready');
    expect(host.hosts).toHaveLength(2);
  });
});

describe('status', () => {
  it('asks once for simultaneous callers, then answers from the cache', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const fake = await startWorker({}, (f) => (host = installNativeHost(f, readyHost)));
    const [a, b] = await Promise.all([status(fake), status(fake)]);
    expect(a).toEqual(b);
    expect(a).toMatchObject({ bridge: 'ready', bridgeVersion: '1.2.3', engines: { 'codex-cli': { state: 'ready' } } });
    await status(fake);
    expect(host.types()).toEqual(['hello', 'status', 'status', 'status']);
    // "Check again" also starts the bridge afresh, since it may have been updated.
    await status(fake, true);
    expect(host.types().slice(4)).toEqual(['hello', 'status', 'status', 'status']);
    expect(host.hosts.map(({ closed }) => closed)).toEqual([true, false]);
    expect(host.requests.at(-1)).toMatchObject({ refresh: true });
    expect(stored(fake).bridge).toBe('ready');
  });

  it('does not cut off a running translation to check again', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const fake = await startWorker({}, (f) => (host = installNativeHost(f, readyHost)));
    openTranslatePort(fake, { text: 'Hello.', provider: 'codex-cli' });
    await settle();
    await status(fake, true);
    expect(host.hosts).toHaveLength(1);
    expect(host.hosts[0].closed).toBe(false);
  });

  it('looks again soon after a problem, past the host’s own cache', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const localStatus = {
      bridge: 'ready',
      engines: { 'claude-cli': { state: 'signed-out' } },
      checkedAt: Date.now() - 15_000
    };
    const fake = await startWorker({ localStatus }, (f) => (host = installNativeHost(f, readyHost)));
    expect((await status(fake)).engines['claude-cli']).toMatchObject({ state: 'ready' });
    expect(host.requests.at(-1)).toMatchObject({ refresh: true });
  });

  it('asks again when the cached answer is old', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const old = { bridge: 'missing', engines: {}, checkedAt: Date.now() - 6 * 60_000 };
    const fake = await startWorker({ localStatus: old }, (f) => (host = installNativeHost(f, readyHost)));
    expect((await status(fake)).bridge).toBe('ready');
    expect(host.hosts).toHaveLength(1);
  });

  it('keeps the others when one CLI cannot be checked', async () => {
    const fake = await startWorker({}, (f) =>
      void installNativeHost(f, (message, reply) => {
        if (message.type === 'status' && message.engine === 'codex-cli') {
          reply({ type: 'error', id: message.id, code: 'cli-error', message: 'crashed' });
        } else readyHost(message, reply);
      })
    );
    expect((await status(fake)).engines).toEqual({
      'claude-cli': { state: 'ready' },
      'codex-cli': { state: 'error', detail: 'crashed' },
      'opencode-cli': { state: 'ready' }
    });
  });

  it('drops the port when the permission is removed', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const fake = await startWorker({}, (f) => (host = installNativeHost(f, readyHost)));
    await status(fake);
    fake.chrome.permissions.onRemoved.emit({ permissions: ['nativeMessaging'] });
    await settle();
    expect(host.hosts[0].closed).toBe(true);
    expect(stored(fake).bridge).toBe('permission-needed');
  });
});

describe('models', () => {
  it('returns and caches the list', async () => {
    const models = [{ value: 'sonnet', label: 'Sonnet' }];
    const fake = await startWorker({}, (f) =>
      void installNativeHost(f, (message, reply) => reply({ type: 'models', id: message.id, models, defaultModel: 'sonnet' }))
    );
    const ask = { type: 'GET_LOCAL_MODELS', payload: { provider: 'claude-cli' } };
    expect(await sendMessage(fake, ask, pageSender())).toEqual({ models, defaultModel: 'sonnet' });
    expect(fake.data.dynamicModels).toEqual({ 'claude-cli': models });
  });
});

describe('translating', () => {
  it('streams deltas and reports the model that ran', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const fake = await startWorker({}, (f) => {
      host = installNativeHost(f, async (message, reply) => {
        for (const text of ['Mer', 'haba']) {
          reply({ type: 'delta', id: message.id, text });
          await settle(60);
        }
        reply({ type: 'done', id: message.id, model: 'sonnet', truncated: false });
      });
    });
    const { finished, messages } = openTranslatePort(fake, request);
    expect(await finished).toMatchObject({
      success: true,
      result: { translation: 'Merhaba', model: 'sonnet', provider: 'claude-cli' }
    });
    expect(messages.filter((m) => m.type === 'progress')).toEqual([
      { type: 'progress', text: 'Mer' },
      { type: 'progress', text: 'Merhaba' }
    ]);
    expect(host.requests[1]).not.toHaveProperty('model');
    expect(stored(fake)).toMatchObject({ bridge: 'ready', engines: { 'claude-cli': { state: 'ready' } } });
  });

  it('keeps simultaneous translations apart on one port', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const waiting: Array<() => void> = [];
    const fake = await startWorker({}, (f) => {
      host = installNativeHost(f, (message, reply) => {
        if (message.type !== 'translate') return;
        const name = message.user.includes('Alpha') ? 'A' : 'B';
        reply({ type: 'delta', id: message.id, text: `${name}1` });
        waiting.unshift(() => {
          reply({ type: 'delta', id: message.id, text: `${name}2` });
          reply({ type: 'done', id: message.id, truncated: false });
        });
        if (waiting.length === 2) waiting.forEach((finish) => finish());
      });
    });
    const a = openTranslatePort(fake, { ...request, text: 'Alpha is here.' });
    const b = openTranslatePort(fake, { ...request, text: 'Beta is here.' });
    expect((await a.finished).result?.translation).toBe('A1A2');
    expect((await b.finished).result?.translation).toBe('B1B2');
    expect(host.hosts).toHaveLength(1);
  });

  it('cancels at the host when the page goes away', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const fake = await startWorker({}, (f) => (host = installNativeHost(f, () => undefined)));
    const { port } = openTranslatePort(fake, request);
    await settle();
    port.disconnect();
    await settle();
    const [translate, cancel] = host.requests.slice(1);
    expect(cancel).toEqual({ type: 'cancel', id: translate.id });
    expect(host.hosts[0].closed).toBe(false);
    expect(fake.data.history).toBeUndefined();
    expect(fake.data.localStatus).toBeUndefined();
  });

  it('fails when the host dies midway, and reconnects for the next one', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    let dies = true;
    const fake = await startWorker({}, (f) => {
      host = installNativeHost(f, (message, reply) => {
        reply({ type: 'delta', id: message.id, text: 'Merhaba' });
        if (dies) setTimeout(() => host.hosts[0].disconnect(), 5);
        else reply({ type: 'done', id: message.id, truncated: false });
      });
    });
    expect(await openTranslatePort(fake, request).finished).toMatchObject({ errorCode: 'bridge-error' });
    expect(stored(fake)).toMatchObject({ bridge: 'error', checkedAt: 0 });
    dies = false;
    expect(await openTranslatePort(fake, request).finished).toMatchObject({ success: true });
    expect(stored(fake).bridge).toBe('ready');
  });

  it('gives up on a silent host', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const fake = await startWorker({}, (f) => (host = installNativeHost(f, () => undefined)));
    vi.useFakeTimers();
    const { finished } = openTranslatePort(fake, request);
    await vi.advanceTimersByTimeAsync(91_000);
    expect(await finished).toMatchObject({ errorCode: 'timeout' });
    expect(host.types()).toEqual(['hello', 'translate', 'cancel']);
  });

  it.each([
    ['cli-signed-out', 'cli-signed-out', 'signed-out'],
    ['cli-missing', 'cli-missing', 'not-installed'],
    ['cli-outdated', 'cli-outdated', 'outdated'],
    ['cli-unsafe', 'cli-unsafe', 'outdated'],
    ['cli-error', 'provider-error', undefined],
    ['rate-limited', 'rate-limited', undefined]
  ] as const)('maps the host error %s', async (code, errorCode, state) => {
    const fake = await startWorker({}, (f) =>
      void installNativeHost(f, (message, reply) => reply({ type: 'error', id: message.id, code, message: 'why' }))
    );
    expect(await openTranslatePort(fake, request).finished).toEqual({
      success: false,
      provider: 'claude-cli',
      errorCode,
      error: 'why'
    });
    expect(stored(fake)?.engines['claude-cli']?.state).toBe(state);
  });

  it('checks a local model through the same path, with or without a model name', async () => {
    let host!: ReturnType<typeof installNativeHost>;
    const fake = await startWorker({}, (f) => {
      host = installNativeHost(f, (message, reply) => {
        reply({ type: 'delta', id: message.id, text: 'Merhaba' });
        reply({ type: 'done', id: message.id, truncated: false });
      });
    });
    const check = (model: string) =>
      sendMessage(fake, { type: 'VALIDATE_MODEL', payload: { provider: 'codex-cli', model, targetLang: 'tr' } }, pageSender());
    expect(await check('')).toEqual({ ok: true, sample: 'Merhaba' });
    expect(await check('gpt-6')).toEqual({ ok: true, sample: 'Merhaba' });
    expect(host.requests[1]).not.toHaveProperty('model');
    expect(host.requests[2]).toMatchObject({ engine: 'codex-cli', model: 'gpt-6' });
  });
});
