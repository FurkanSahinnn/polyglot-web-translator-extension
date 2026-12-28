/**
 * The one error type that crosses module boundaries in the worker.
 *
 * `code` is what the UI acts on and localises; `message` is English detail for a
 * "details" line and never the headline.
 */

import { errorMessage } from '@/shared/logger';
import type { TranslationErrorCode } from '@/shared/types';

interface FailureOptions {
  /** Trying the same request again shortly may work. */
  retryable?: boolean;
  /** How long the provider asked us to wait. */
  retryAfterMs?: number;
  /** The request field the provider objected to, when it named one. */
  param?: string;
}

export class TranslationFailure extends Error {
  readonly retryable: boolean;
  readonly retryAfterMs?: number;
  readonly param?: string;

  constructor(
    readonly code: TranslationErrorCode,
    message: string,
    options: FailureOptions = {}
  ) {
    super(message);
    this.name = 'TranslationFailure';
    this.retryable = options.retryable ?? false;
    this.retryAfterMs = options.retryAfterMs;
    this.param = options.param;
  }
}

export function toFailure(error: unknown): TranslationFailure {
  if (error instanceof TranslationFailure) return error;
  return new TranslationFailure('unknown', errorMessage(error));
}

export function cancelled(): TranslationFailure {
  return new TranslationFailure('cancelled', 'The request was cancelled.');
}

/** What an aborted signal stands for: a cancel, unless a timeout said otherwise. */
export function abortFailure(signal: AbortSignal): TranslationFailure {
  return signal.reason instanceof TranslationFailure ? signal.reason : cancelled();
}
