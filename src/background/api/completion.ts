/** What a provider integration takes and gives, before any cleaning up. */

import { TranslationFailure } from '../failure';
import type { TranslationPrompt } from './shared';

export interface CompletionRequest {
  prompt: TranslationPrompt;
  apiKey: string;
  model: string;
  signal: AbortSignal;
  /** The next raw piece of model output. */
  onText: (delta: string) => void;
}

export interface Completion {
  /** The output stops mid-way. */
  truncated: boolean;
}

export function refused(provider: string, reason: string): TranslationFailure {
  return new TranslationFailure('refused', `${provider} declined the text (${reason}).`);
}
