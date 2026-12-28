import { vi } from 'vitest';
import type { BridgeRequest, BridgeResponse } from '@/shared/bridge-protocol';
import { FakePort, installChromeFake } from '../../support/chrome-fake';
import type { TranslatePortMessage } from '@/shared/translate-client';
import type { TranslateRequest } from '@/shared/types';

export const EXTENSION_ID = 'abcdefghijklmnopabcdefghijklmnop';
export const PAGE_URL = `chrome-extension://${EXTENSION_ID}/src/options/index.html`;

type Sender = Partial<chrome.runtime.MessageSender>;

export const contentSender = (tab: Partial<chrome.tabs.Tab> = {}): Sender => ({
  id: EXTENSION_ID,
  url: 'https://example.com/',
  tab: { id: 1, windowId: 10, incognito: false, ...tab } as chrome.tabs.Tab
});
/** The options page: ours, but shown in an ordinary tab. */
export const pageSender = (): Sender => ({ ...contentSender(), url: PAGE_URL });

/** The shared fake plus the APIs only the worker uses. */
export function installWorkerFake(initial: Record<string, unknown> = {}) {
  const base = installChromeFake(initial);
  const chrome = Object.assign(base.chrome, {
    windows: {
      getLastFocused: vi.fn((callback: (w: unknown) => void) => callback({ id: 10, incognito: false }))
    },
    sidePanel: { open: vi.fn(async () => undefined) },
    i18n: {
      detectLanguage: vi.fn((_text: string, callback: (r: unknown) => void) =>
        callback({ isReliable: false, languages: [] })
      )
    }
  });
  Object.assign(chrome.tabs, { create: vi.fn(async () => undefined) });
  const runtime = Object.assign(chrome.runtime, {
    reload: vi.fn(),
    connectNative: undefined as undefined | ((name: string) => unknown)
  });
  const withLastError = (message: string, callback: () => void) => {
    runtime.lastError = { message };
    callback();
    runtime.lastError = undefined;
  };
  return { chrome, runtime, data: base.data, withLastError };
}

export type WorkerFake = ReturnType<typeof installWorkerFake>;

export async function startWorker(initial: Record<string, unknown> = {}, prepare?: (fake: WorkerFake) => void) {
  vi.resetModules();
  const fake = installWorkerFake(initial);
  prepare?.(fake);
  await import('@/background/service-worker');
  // Let the start-up reads finish, except where a test looks at that moment itself.
  await settle();
  return fake;
}

export const settle = (ms = 20) => new Promise((resolve) => setTimeout(resolve, ms));

/** Deliver a one-shot message to the worker; undefined when nobody will answer. */
export function sendMessage(fake: WorkerFake, message: unknown, sender: Sender): Promise<unknown> {
  return new Promise((resolve) => {
    let answered = false;
    const results = fake.chrome.runtime.onMessage.emit(message, sender, (response: unknown) => {
      answered = true;
      resolve(response);
    });
    if (!answered && !results.includes(true)) resolve(undefined);
  });
}

/** Open a translate port as `sender` and collect what comes back. */
export function openTranslatePort(fake: WorkerFake, request: TranslateRequest, sender: Sender = contentSender()) {
  const [near, far] = FakePort.pair('polyglot-translate', sender);
  const messages: TranslatePortMessage[] = [];
  const finished = new Promise<Extract<TranslatePortMessage, { type: 'finish' }>['response']>((resolve) => {
    near.onMessage.addListener(((message: TranslatePortMessage) => {
      messages.push(message);
      if (message.type === 'finish') resolve(message.response);
    }) as never);
  });
  fake.chrome.runtime.onConnect.emit(far);
  near.postMessage({ type: 'start', payload: request });
  return { port: near, messages, finished };
}

/** An event-stream response that arrives in exactly these chunks. */
export function streamResponse(chunks: Array<string | Uint8Array>, options: { gapMs?: number; hang?: boolean } = {}) {
  const encoder = new TextEncoder();
  let index = 0;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (index >= chunks.length) {
        if (options.hang) await new Promise(() => undefined);
        controller.close();
        return;
      }
      if (options.gapMs) await settle(options.gapMs);
      const chunk = chunks[index++];
      controller.enqueue(typeof chunk === 'string' ? encoder.encode(chunk) : chunk);
    }
  });
  return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
}

export const sse = (...events: unknown[]) => events.map((event) => `data: ${JSON.stringify(event)}\n\n`);

export const errorResponse = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

/** A `fetch` that gives these answers in order and gives up when aborted, like the real one. */
export function mockFetch(...answers: Array<Response | Error>) {
  const queue = [...answers];
  const fetchMock = vi.fn((_url: string, init: RequestInit) => {
    const answer = queue.shift();
    if (answer instanceof Response) {
      // Aborting has to break a body that is still arriving, as it does for real.
      const body = answer.body?.pipeThrough(new TransformStream(), { signal: init.signal ?? undefined });
      return Promise.resolve(new Response(body, answer));
    }
    if (answer) return Promise.reject(answer);
    return new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(init.signal?.reason));
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return {
    fetchMock,
    url: (call = 0) => fetchMock.mock.calls[call][0],
    body: (call = 0) => JSON.parse(String(fetchMock.mock.calls[call][1].body)) as Record<string, unknown>,
    headers: (call = 0) => fetchMock.mock.calls[call][1].headers as Record<string, string>,
    signal: (call = 0) => fetchMock.mock.calls[call][1].signal as AbortSignal
  };
}

/** A scripted native host. `answer` sees every request; hello is answered for it. */
export function installNativeHost(
  fake: WorkerFake,
  answer: (request: BridgeRequest, reply: (response: BridgeResponse) => void) => void,
  protocol = 1
) {
  const requests: BridgeRequest[] = [];
  const hosts: FakePort[] = [];
  fake.runtime.connectNative = vi.fn(() => {
    const [near, host] = FakePort.pair('native');
    hosts.push(host);
    host.onMessage.addListener(((request: BridgeRequest) => {
      requests.push(request);
      const reply = (response: BridgeResponse) => host.postMessage(response);
      if (request.type === 'hello') {
        reply({ type: 'hello', id: request.id, protocol, version: '1.2.3', platform: 'linux' });
      } else {
        answer(request, reply);
      }
    }) as never);
    return near;
  });
  fake.chrome.permissions.contains.mockImplementation((_p, callback) => callback(true));
  return { requests, hosts, types: () => requests.map((request) => request.type) };
}

/** A host the browser refuses to start, with its own wording of why. */
export function installBrokenHost(fake: WorkerFake, reason: string) {
  fake.runtime.connectNative = vi.fn(() => {
    const [near] = FakePort.pair('native');
    setTimeout(() => {
      near.closed = true;
      fake.withLastError(reason, () => near.onDisconnect.emit(near));
    }, 0);
    return near;
  });
  fake.chrome.permissions.contains.mockImplementation((_p, callback) => callback(true));
}
