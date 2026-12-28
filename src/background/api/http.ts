/**
 * The HTTP side every provider shares: timeouts, streaming, and turning whatever
 * went wrong into a typed failure.
 */

import { API_IDLE_TIMEOUT_MS } from '@/shared/constants';
import { errorMessage } from '@/shared/logger';
import type { TranslationErrorCode } from '@/shared/types';
import { TranslationFailure, abortFailure } from '../failure';
import { startWatchdog, type Watchdog } from '../watchdog';
import { SseParser } from './sse';

/* -------------------------------------------------------------------------- */
/* Failures                                                                    */
/* -------------------------------------------------------------------------- */

/** The fields of the providers' error envelopes that say more than the status does. */
export interface ApiErrorBody {
  message: string;
  code?: string;
  param?: string;
  /** OpenRouter's content filter lists why it flagged the input. */
  moderated: boolean;
  /** Google reports a bad key as a plain 400 with this reason attached. */
  invalidKey: boolean;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

export function parseErrorBody(body: unknown): ApiErrorBody {
  // Google wraps a failed streaming request's error in an array.
  const envelope = asRecord(Array.isArray(body) ? body[0] : body);
  const error = asRecord(envelope.error);
  const details = Array.isArray(error.details) ? error.details : [];
  const message = [error.message, envelope.error, envelope.message].find(
    (candidate): candidate is string => typeof candidate === 'string'
  );

  return {
    message: (message ?? '').slice(0, 500),
    code: typeof error.code === 'string' ? error.code : undefined,
    param: typeof error.param === 'string' ? error.param : undefined,
    moderated: Array.isArray(asRecord(error.metadata).reasons),
    invalidKey: details.some((detail) => asRecord(detail).reason === 'API_KEY_INVALID')
  };
}

function codeForStatus(status: number, body: ApiErrorBody): TranslationErrorCode {
  if (body.invalidKey) return 'auth';
  if (body.moderated) return 'refused';
  // OpenAI sends this with 403 when the key's project may not use the model, and
  // OpenRouter answers a retired id with 400.
  if (body.code === 'model_not_found' || /not a valid model/i.test(body.message)) {
    return 'model-unavailable';
  }
  // Anthropic reports an empty balance as a plain 400.
  if (
    status === 402 ||
    body.code === 'insufficient_quota' ||
    /credit balance is too low/i.test(body.message)
  ) {
    return 'no-credit';
  }
  if (status === 401) return 'auth';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'model-unavailable';
  if (status === 429) return 'rate-limited';
  return 'provider-error';
}

export function httpFailure(
  provider: string,
  status: number,
  body: ApiErrorBody,
  retryAfterMs?: number
): TranslationFailure {
  const code = codeForStatus(status, body);
  // An exhausted quota is also a 429, but no short wait brings it back.
  const retryable =
    (status === 429 && code !== 'no-credit') || status === 408 || status >= 500;

  return new TranslationFailure(
    code,
    `${provider}: ${body.message || 'request failed'} (HTTP ${status})`,
    { retryable, retryAfterMs, param: body.param }
  );
}

/** `Retry-After` is either seconds or a date. */
function readRetryAfter(headers: Headers): number | undefined {
  const value = headers.get('retry-after');
  if (!value) return undefined;
  const ms = /^\d+(\.\d+)?$/.test(value.trim())
    ? Number(value) * 1000
    : Date.parse(value) - Date.now();
  return Number.isNaN(ms) ? undefined : Math.max(0, ms);
}

async function readFailure(provider: string, response: Response): Promise<TranslationFailure> {
  const text = await response.text().catch(() => '');
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    // An HTML error page from something in between is of no use to anyone.
    body = { message: text.trimStart().startsWith('<') ? '' : text };
  }
  return httpFailure(provider, response.status, parseErrorBody(body), readRetryAfter(response.headers));
}

function transportFailure(provider: string, error: unknown, signal: AbortSignal): TranslationFailure {
  if (error instanceof TranslationFailure) return error;
  if (signal.aborted) return abortFailure(signal);
  // fetch() and body reads report every connection problem as a TypeError.
  return new TranslationFailure('network', `${provider}: ${errorMessage(error)}`, {
    retryable: true
  });
}

/* -------------------------------------------------------------------------- */
/* Requests                                                                    */
/* -------------------------------------------------------------------------- */

export interface StreamRequest {
  provider: string;
  url: string;
  headers: Record<string, string>;
  body: unknown;
  signal: AbortSignal;
  /**
   * One parsed event. Also called, once, with the whole body when the server
   * answers with plain JSON instead of a stream.
   */
  onData: (data: unknown) => void;
}

/** POST a request and read its event stream to the end. Rejects with a TranslationFailure. */
export async function postStream(request: StreamRequest): Promise<void> {
  const { provider } = request;
  const watchdog = startWatchdog(
    request.signal,
    API_IDLE_TIMEOUT_MS,
    `${provider}: no response for ${API_IDLE_TIMEOUT_MS / 1000} seconds.`
  );

  try {
    const response = await fetch(request.url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...request.headers },
      body: JSON.stringify(request.body),
      signal: watchdog.signal
    });
    watchdog.touch();

    if (!response.ok) throw await readFailure(provider, response);

    if (response.headers.get('content-type')?.includes('application/json')) {
      request.onData(await response.json());
      return;
    }
    await readEvents(provider, response, watchdog, request.onData);
  } catch (error) {
    throw transportFailure(provider, error, watchdog.signal);
  } finally {
    watchdog.dispose();
  }
}

async function readEvents(
  provider: string,
  response: Response,
  watchdog: Watchdog,
  onData: (data: unknown) => void
): Promise<void> {
  if (!response.body) return;

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = new SseParser();

  const emit = (events: string[]) => {
    for (const data of events) {
      if (data === '[DONE]') continue;
      let parsed: unknown;
      try {
        parsed = JSON.parse(data);
      } catch {
        // Skipping it would silently drop part of the translation.
        throw new TranslationFailure('provider-error', `${provider}: unreadable stream event.`);
      }
      onData(parsed);
    }
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      watchdog.touch();
      if (done) break;
      emit(parser.push(decoder.decode(value, { stream: true })));
    }
    emit(parser.push(decoder.decode()));
    emit(parser.end());
  } finally {
    // Stops the download when an event ended the request early.
    reader.cancel().catch(() => undefined);
  }
}

/** A small GET that only has to succeed. Rejects with a TranslationFailure. */
export async function getOk(
  provider: string,
  url: string,
  headers: Record<string, string>,
  timeoutMs: number
): Promise<void> {
  const watchdog = startWatchdog(undefined, timeoutMs, `${provider}: the check timed out.`);
  try {
    const response = await fetch(url, { headers, signal: watchdog.signal });
    if (!response.ok) throw await readFailure(provider, response);
  } catch (error) {
    throw transportFailure(provider, error, watchdog.signal);
  } finally {
    watchdog.dispose();
  }
}
