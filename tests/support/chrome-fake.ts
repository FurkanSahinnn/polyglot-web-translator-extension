/**
 * A small in-memory `chrome` for unit tests: storage with change events,
 * messaging between contexts, and ports. Anything else a test needs is added by
 * that test with `vi.fn()`.
 */
import { vi } from 'vitest';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Listener = (...args: any[]) => unknown;

export class FakeEvent<T extends Listener = Listener> {
  readonly listeners = new Set<T>();
  addListener = (listener: T) => void this.listeners.add(listener);
  removeListener = (listener: T) => void this.listeners.delete(listener);
  hasListener = (listener: T) => this.listeners.has(listener);
  emit(...args: unknown[]) {
    return [...this.listeners].map((listener) => listener(...args));
  }
}

export class FakePort {
  onMessage = new FakeEvent();
  onDisconnect = new FakeEvent();
  peer!: FakePort;
  closed = false;
  constructor(
    readonly name: string,
    readonly sender?: Partial<chrome.runtime.MessageSender>
  ) {}

  postMessage = (message: unknown) => {
    if (this.closed) throw new Error('Attempting to use a disconnected port object');
    const copy = structuredClone(message);
    queueMicrotask(() => {
      if (!this.peer.closed) this.peer.onMessage.emit(copy, this.peer);
    });
  };

  disconnect = () => {
    if (this.closed) return;
    this.closed = true;
    queueMicrotask(() => {
      if (this.peer.closed) return;
      this.peer.closed = true;
      this.peer.onDisconnect.emit(this.peer);
    });
  };

  /** Two connected ends: [the side that called connect, the receiving side]. */
  static pair(name: string, sender?: Partial<chrome.runtime.MessageSender>): [FakePort, FakePort] {
    const near = new FakePort(name);
    const far = new FakePort(name, sender);
    near.peer = far;
    far.peer = near;
    return [near, far];
  }
}

export function installChromeFake(initial: Record<string, unknown> = {}) {
  const data: Record<string, unknown> = structuredClone(initial);
  const onChanged = new FakeEvent();
  const onConnect = new FakeEvent();
  const id = 'abcdefghijklmnopabcdefghijklmnop';

  const local = {
    get: vi.fn((keys: string | string[] | null, callback: (items: Record<string, unknown>) => void) => {
      const wanted = keys === null ? Object.keys(data) : [keys].flat();
      const result = Object.fromEntries(wanted.filter((k) => k in data).map((k) => [k, structuredClone(data[k])]));
      setTimeout(() => callback(result), 0);
    }),
    set: vi.fn((items: Record<string, unknown>, callback?: () => void) => {
      setTimeout(() => {
        const changes: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(items)) {
          changes[key] = { oldValue: data[key], newValue: structuredClone(value) };
          data[key] = structuredClone(value);
        }
        callback?.();
        onChanged.emit(changes, 'local');
      }, 0);
    }),
    remove: vi.fn((keys: string | string[], callback?: () => void) => {
      setTimeout(() => {
        for (const key of [keys].flat()) delete data[key];
        callback?.();
      }, 0);
    }),
    setAccessLevel: vi.fn(async () => undefined)
  };

  const fake = {
    runtime: {
      id,
      lastError: undefined as { message: string } | undefined,
      getURL: (path: string) => `chrome-extension://${id}/${path}`,
      getManifest: () => ({ version: '2.0.0' }),
      onMessage: new FakeEvent(),
      onConnect,
      onInstalled: new FakeEvent(),
      onStartup: new FakeEvent(),
      sendMessage: vi.fn((_message: unknown, callback?: (response: unknown) => void) => callback?.(undefined)),
      connect: vi.fn(({ name }: { name: string }) => {
        const [near, far] = FakePort.pair(name, { id, url: `chrome-extension://${id}/src/popup/index.html` });
        queueMicrotask(() => onConnect.emit(far));
        return near;
      }),
      openOptionsPage: vi.fn()
    },
    storage: { local, onChanged },
    permissions: {
      contains: vi.fn((_p: unknown, callback: (granted: boolean) => void) => callback(false)),
      request: vi.fn((_p: unknown, callback: (granted: boolean) => void) => callback(false)),
      onAdded: new FakeEvent(),
      onRemoved: new FakeEvent()
    },
    tabs: {
      query: vi.fn((_q: unknown, callback?: (tabs: unknown[]) => void) => (callback ? callback([]) : Promise.resolve([]))),
      sendMessage: vi.fn((_id: number, _m: unknown, callback?: (r: unknown) => void) => callback?.(undefined))
    },
    commands: { onCommand: new FakeEvent(), getAll: vi.fn((cb: (c: unknown[]) => void) => cb([])) },
    contextMenus: { onClicked: new FakeEvent(), removeAll: vi.fn((cb?: () => void) => cb?.()), create: vi.fn() },
    notifications: { create: vi.fn() },
    scripting: { executeScript: vi.fn(async () => []) }
  };

  vi.stubGlobal('chrome', fake);
  return { chrome: fake, data };
}
