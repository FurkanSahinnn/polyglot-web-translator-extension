/** A failure as Settings shows it: the wording comes from the code, the detail is technical. */

import type { TranslationErrorCode } from '@/shared/types';

export interface Problem {
  code: TranslationErrorCode;
  /** In English, for the "Details" line only. */
  detail?: string;
}

/** Lets a rejected promise carry a code, so nobody has to guess it from prose. */
export class ProblemError extends Error {
  constructor(
    readonly code: TranslationErrorCode,
    detail: string
  ) {
    super(detail);
    this.name = 'ProblemError';
  }
}

export function toProblem(error: unknown): Problem {
  if (error instanceof ProblemError) return { code: error.code, detail: error.message };
  return { code: 'unknown', detail: error instanceof Error ? error.message : undefined };
}
