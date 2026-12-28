/**
 * The connection to the native messaging host on the user's computer.
 *
 * One port is shared by all requests. It is opened by the first request that
 * needs it, which is always something a person did or a page of ours asked for,
 * never by the browser starting up. It is closed again after a few idle minutes,
 * because an open native port keeps both the worker and the host running.
 */

import {
  BRIDGE_HOST_NAME,
  BRIDGE_PROTOCOL_VERSION,
  LOCAL_IDLE_TIMEOUT_MS
} from '@/shared/constants';
import type { BridgeErrorCode, BridgeRequest, BridgeResponse } from '@/shared/bridge-protocol';
import { errorMessage } from '@/shared/logger';
import type {
  DynamicModelItem,
  LocalEngineStatus,
  LocalProviderType,
  TranslationErrorCode
} from '@/shared/types';
import type { TranslationPrompt } from '../api/shared';
import { TranslationFailure, abortFailure } from '../failure';
import { startWatchdog } from '../watchdog';

const IDLE_DISCONNECT_MS = 3 * 60_000;
const HELLO_TIMEOUT_MS = 10_000;
/** Status and model lists start the CLI but not a model. */
const QUERY_TIMEOUT_MS = 45_000;

type WithoutId<T> = T extends unknown ? Omit<T, 'id'> : never;
type BridgeCall = WithoutId<BridgeRequest>;
type HelloReply = Extract<BridgeResponse, { type: 'hello' }>;

interface PendingCall {
  receive: (reply: BridgeResponse) => void;
  fail: (failure: TranslationFailure) => void;
}

class Connection {
  readonly pending = new Map<string, PendingCall>();
  /** Settles once the host has answered `hello` with a protocol we speak. */
  hello!: Promise<HelloReply>;
  constructor(readonly port: chrome.runtime.Port) {}
}

const CODE_MAP: Record<BridgeErrorCode, TranslationErrorCode> = {
  // About one request; the bridge itself still works for the others.
  'bad-request': 'provider-error',
  'unsupported-protocol': 'bridge-outdated',
  'cli-missing': 'cli-missing',
  'cli-signed-out': 'cli-signed-out',
  'cli-outdated': 'cli-outdated',
  'cli-unsafe': 'cli-unsafe',
  'model-unavailable': 'model-unavailable',
  'rate-limited': 'rate-limited',
  network: 'network',
  timeout: 'timeout',
  refused: 'refused',
  cancelled: 'cancelled',
  'cli-error': 'provider-error',
  internal: 'provider-error'
};

/** Browsers explain a refused or lost host only in prose. Chrome's wording, then Firefox's. */
function disconnectFailure(reason: string): TranslationFailure {
  const notInstalled =
    /host not found|no such native application|does not have permission to use native application/i;
  if (notInstalled.test(reason)) return new TranslationFailure('bridge-missing', reason);

  // Chrome leaves the method in place after the permission is taken away.
  if (/not available in this context/i.test(reason)) {
    return new TranslationFailure('bridge-permission', reason);
  }

  // A host is installed, but for another copy of the extension. Running the
  // install command shown in Settings adds this copy's id, so it counts as missing.
  if (/forbidden/i.test(reason)) {
    return new TranslationFailure(
      'bridge-missing',
      `${reason} The bridge is installed, but not for this extension ID (${chrome.runtime.id}).`
    );
  }
  return new TranslationFailure('bridge-error', reason);
}

let connection: Connection | undefined;
let lastId = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

/** Close the port, failing whatever is still running. The next request opens a new one. */
export function disconnectBridge(failure?: TranslationFailure): void {
  const closing = connection;
  if (!closing) return;
  drop(closing, failure ?? new TranslationFailure('bridge-error', 'The bridge was disconnected.'));
  closing.port.disconnect();
}

/**
 * Make the next request start the bridge afresh, unless that would cut something
 * off. After an update, the running one is still the old version.
 */
export function restartIdleBridge(): void {
  if (connection?.pending.size === 0) disconnectBridge();
}

function drop(target: Connection, failure: TranslationFailure): void {
  if (connection === target) {
    connection = undefined;
    clearTimeout(idleTimer);
  }
  const calls = [...target.pending.values()];
  target.pending.clear();
  calls.forEach((call) => call.fail(failure));
}

/** False until the permission is granted, and in Chrome until a restart after that. */
export function canConnectNative(): boolean {
  return typeof chrome.runtime.connectNative === 'function';
}

function connect(): Connection {
  if (connection) return connection;

  if (!canConnectNative()) {
    throw new TranslationFailure('bridge-permission', 'Native messaging is not allowed yet.');
  }

  let port: chrome.runtime.Port;
  try {
    port = chrome.runtime.connectNative(BRIDGE_HOST_NAME);
  } catch (error) {
    throw disconnectFailure(errorMessage(error));
  }

  const opened = new Connection(port);
  connection = opened;

  port.onMessage.addListener((reply: BridgeResponse) => {
    // Replies to calls that were cancelled or timed out find nobody waiting.
    opened.pending.get(reply?.id)?.receive(reply);
  });
  port.onDisconnect.addListener(() => {
    const reason =
      chrome.runtime.lastError?.message ??
      (port as { error?: { message?: string } }).error?.message ??
      'The bridge closed the connection.';
    drop(opened, disconnectFailure(reason));
  });

  opened.hello = greet(opened);
  return opened;
}

async function greet(target: Connection): Promise<HelloReply> {
  try {
    const reply = await call<HelloReply>(
      target,
      {
        type: 'hello',
        protocol: BRIDGE_PROTOCOL_VERSION,
        extensionVersion: chrome.runtime.getManifest().version
      },
      { idleMs: HELLO_TIMEOUT_MS, onReply: (message) => (message.type === 'hello' ? message : undefined) }
    );
    if (reply.protocol !== BRIDGE_PROTOCOL_VERSION) {
      throw new TranslationFailure(
        'bridge-outdated',
        `Bridge ${reply.version} speaks protocol ${reply.protocol}, this extension needs ${BRIDGE_PROTOCOL_VERSION}.`
      );
    }
    return reply;
  } catch (error) {
    // A silent host is a broken bridge, not a slow translation.
    const failure =
      error instanceof TranslationFailure && error.code !== 'timeout'
        ? error
        : new TranslationFailure('bridge-error', 'The bridge did not answer.');
    if (connection === target) disconnectBridge(failure);
    throw failure;
  }
}

interface CallOptions<T> {
  /** Longest silence for this call. */
  idleMs: number;
  signal?: AbortSignal;
  /** Return a value to finish the call, or undefined to keep listening. */
  onReply: (reply: BridgeResponse) => T | undefined;
}

/** Send one request on an open port and follow its replies. */
function call<T>(target: Connection, message: BridgeCall, options: CallOptions<T>): Promise<T> {
  const id = String(++lastId);
  const watchdog = startWatchdog(options.signal, options.idleMs, 'The local tool stopped responding.');

  return new Promise<T>((resolve, reject) => {
    const settle = (finish: () => void) => {
      target.pending.delete(id);
      watchdog.dispose();
      scheduleIdleDisconnect(target);
      finish();
    };

    target.pending.set(id, {
      receive: (reply) => {
        watchdog.touch();
        if (reply.type === 'error') {
          const code = CODE_MAP[reply.code] ?? 'bridge-error';
          settle(() => reject(new TranslationFailure(code, reply.message)));
          return;
        }
        const result = options.onReply(reply);
        if (result !== undefined) settle(() => resolve(result));
      },
      fail: (failure) => settle(() => reject(failure))
    });

    const abort = () => {
      settle(() => reject(abortFailure(watchdog.signal)));
      // Without this the host would let the CLI finish an answer nobody reads.
      if (message.type === 'translate') post(target, { type: 'cancel', id });
    };
    if (watchdog.signal.aborted) {
      settle(() => reject(abortFailure(watchdog.signal)));
      return;
    }
    watchdog.signal.addEventListener('abort', abort, { once: true });

    clearTimeout(idleTimer);
    post(target, { ...message, id } as BridgeRequest);
  });
}

function post(target: Connection, message: BridgeRequest): void {
  try {
    target.port.postMessage(message);
  } catch (error) {
    // The port died and its disconnect event has not been delivered yet.
    drop(target, disconnectFailure(errorMessage(error)));
  }
}

function scheduleIdleDisconnect(target: Connection): void {
  if (connection !== target || target.pending.size > 0) return;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => disconnectBridge(), IDLE_DISCONNECT_MS);
}

/** Connect if needed, then send. */
async function request<T>(message: BridgeCall, options: CallOptions<T>): Promise<T> {
  const target = connect();
  await target.hello;
  return call(target, message, options);
}

/* -------------------------------------------------------------------------- */
/* What the rest of the worker uses. Everything rejects with a TranslationFailure. */
/* -------------------------------------------------------------------------- */

export async function bridgeVersion(): Promise<string> {
  return (await connect().hello).version;
}

export function queryEngineStatus(
  engine: LocalProviderType,
  refresh: boolean
): Promise<LocalEngineStatus> {
  return request(
    { type: 'status', engine, refresh },
    {
      idleMs: QUERY_TIMEOUT_MS,
      onReply: (reply) => (reply.type === 'status' ? reply.status : undefined)
    }
  );
}

export function queryEngineModels(
  engine: LocalProviderType
): Promise<{ models: DynamicModelItem[]; defaultModel?: string }> {
  return request(
    { type: 'models', engine },
    {
      idleMs: QUERY_TIMEOUT_MS,
      onReply: (reply) =>
        reply.type === 'models'
          ? { models: reply.models, defaultModel: reply.defaultModel }
          : undefined
    }
  );
}

export function completeWithBridge(options: {
  engine: LocalProviderType;
  /** Empty: whatever the bridge uses for that engine by default. */
  model: string;
  prompt: TranslationPrompt;
  signal: AbortSignal;
  onText: (delta: string) => void;
}): Promise<{ truncated: boolean; model?: string }> {
  return request(
    {
      type: 'translate',
      engine: options.engine,
      ...(options.model ? { model: options.model } : {}),
      system: options.prompt.system,
      user: options.prompt.user
    },
    {
      idleMs: LOCAL_IDLE_TIMEOUT_MS,
      signal: options.signal,
      onReply: (reply) => {
        if (reply.type === 'delta') options.onText(reply.text);
        return reply.type === 'done'
          ? { truncated: reply.truncated, model: reply.model }
          : undefined;
      }
    }
  );
}
