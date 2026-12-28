/**
 * Starts a translation in the background worker and streams it back.
 *
 * Used by the on-page card, the popup and the side panel. It is a port rather
 * than `sendMessage` for three reasons: partial text can arrive while the model
 * writes, traffic keeps the worker alive through a slow answer, and closing the
 * port is an unmistakable "cancel" even when the page simply goes away.
 */

import type { TranslateRequest, TranslationResponsePayload } from './types';

export const TRANSLATE_PORT = 'polyglot-translate';

/** client -> worker. Exactly one per port; disconnecting cancels. */
export interface TranslatePortRequest {
  type: 'start';
  payload: TranslateRequest;
}

/** worker -> client. */
export type TranslatePortMessage =
  /** The whole translation so far, already cleaned up. Never sent for dictionary lookups. */
  | { type: 'progress'; text: string }
  /** Sent every PING_INTERVAL_MS so silence means the worker died. */
  | { type: 'ping' }
  | { type: 'finish'; response: TranslationResponsePayload };

export const PING_INTERVAL_MS = 15_000;
const SILENCE_LIMIT_MS = 50_000;

export interface TranslationHandle {
  /** Never rejects. */
  response: Promise<TranslationResponsePayload>;
  /** Stops the work; `response` settles with `errorCode: 'cancelled'`. Safe to repeat. */
  cancel: () => void;
}

export function startTranslation(
  payload: TranslateRequest,
  onProgress?: (text: string) => void
): TranslationHandle {
  let settle: (response: TranslationResponsePayload) => void = () => undefined;
  let done = false;
  let port: chrome.runtime.Port | null = null;
  let watchdog: ReturnType<typeof setTimeout> | undefined;

  const response = new Promise<TranslationResponsePayload>((resolve) => {
    settle = resolve;
  });

  const finish = (result: TranslationResponsePayload) => {
    if (done) return;
    done = true;
    clearTimeout(watchdog);
    settle(result);
    try {
      port?.disconnect();
    } catch {
      /* already closed */
    }
  };

  const fail = (error: string) => finish({ success: false, errorCode: 'unknown', error });

  const armWatchdog = () => {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => fail('The background worker stopped responding.'), SILENCE_LIMIT_MS);
  };

  try {
    port = chrome.runtime.connect({ name: TRANSLATE_PORT });
    port.onMessage.addListener((message: TranslatePortMessage) => {
      if (done) return;
      armWatchdog();
      if (message.type === 'progress') onProgress?.(message.text);
      if (message.type === 'finish') finish(message.response);
    });
    port.onDisconnect.addListener(() => {
      const reason = chrome.runtime.lastError?.message;
      fail(reason ?? 'The background worker closed the connection.');
    });
    armWatchdog();
    port.postMessage({ type: 'start', payload } satisfies TranslatePortRequest);
  } catch (error) {
    // Thrown when the extension was updated or reloaded under an open page.
    fail(error instanceof Error ? error.message : 'Could not reach the extension.');
  }

  return {
    response,
    cancel: () => finish({ success: false, errorCode: 'cancelled' })
  };
}
