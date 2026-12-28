/**
 * One translation from prompt to finished output, whichever provider does it.
 * Used by real translations and by the model check in Settings, so that a passing
 * check proves the exact path a translation takes.
 */

import { TRANSLATION_MAX_MS, isLocalProvider } from '@/shared/constants';
import type { ApiProviderType, ProviderType } from '@/shared/types';
import { completeWithClaude } from './api/claude';
import type { Completion, CompletionRequest } from './api/completion';
import { completeWithGemini } from './api/gemini';
import { completeWithOpenAI } from './api/openai';
import { completeWithOpenRouter } from './api/openrouter';
import {
  buildTranslationPrompt,
  cleanPartialOutput,
  finishOutput,
  type TranslationOutput
} from './api/shared';
import { isWellFormedKey } from './api/validate';
import { completeWithBridge } from './bridge/client';
import { TranslationFailure, toFailure } from './failure';
import { retryOnce } from './retry';
import { startWatchdog } from './watchdog';

const PROGRESS_INTERVAL_MS = 50;

const API_CLIENTS: Record<ApiProviderType, (request: CompletionRequest) => Promise<Completion>> = {
  gemini: completeWithGemini,
  openai: completeWithOpenAI,
  claude: completeWithClaude,
  openrouter: completeWithOpenRouter
};

export interface TranslationJob {
  provider: ProviderType;
  /** May be empty for a local CLI, which then uses its default. */
  model: string;
  text: string;
  targetLang: string;
  /** Required for API providers. */
  apiKey?: string;
  signal: AbortSignal;
  /** The cleaned-up translation so far. Not called for dictionary lookups. */
  onProgress?: (text: string) => void;
}

export interface FinishedTranslation extends TranslationOutput {
  model: string;
}

/** Rejects with a TranslationFailure. */
export async function runTranslation(job: TranslationJob): Promise<FinishedTranslation> {
  const prompt = buildTranslationPrompt(job.text, job.targetLang);
  const progress = reportProgress(prompt.mode === 'text' ? job.onProgress : undefined, job.text);
  // Never touched, so it caps the whole job, retry included.
  const cap = startWatchdog(job.signal, TRANSLATION_MAX_MS, 'The translation took too long.');

  let raw = '';
  const onText = (delta: string) => {
    raw += delta;
    progress.update(raw);
  };

  try {
    const { signal } = cap;
    const { provider, model, apiKey } = job;
    let completion: Completion & { model?: string };

    if (isLocalProvider(provider)) {
      completion = await completeWithBridge({ engine: provider, model, prompt, signal, onText });
    } else {
      if (!apiKey) throw new TranslationFailure('no-api-key', 'No API key is saved.');
      if (!model) throw new TranslationFailure('no-model', 'No model is selected.');
      if (!isWellFormedKey(apiKey)) {
        throw new TranslationFailure('auth', 'The saved API key contains invalid characters.');
      }
      const complete = API_CLIENTS[provider];
      completion = await retryOnce(
        () => complete({ prompt, apiKey, model, signal, onText }),
        // Starting over would replace text the user is already reading.
        () => raw === '',
        signal
      );
    }

    return {
      ...finishOutput(raw, job.text, prompt, completion.truncated),
      model: completion.model || model
    };
  } catch (error) {
    throw toFailure(error);
  } finally {
    progress.stop();
    cap.dispose();
  }
}

/** Passes on the latest text at most every PROGRESS_INTERVAL_MS. */
function reportProgress(listener: ((text: string) => void) | undefined, source: string) {
  let latest = '';
  let shown = '';
  let timer: ReturnType<typeof setTimeout> | undefined;

  const flush = () => {
    const text = cleanPartialOutput(latest, source);
    if (text && text !== shown) {
      shown = text;
      listener?.(text);
    }
  };

  return {
    update(raw: string) {
      latest = raw;
      if (!listener || timer !== undefined) return;
      flush();
      timer = setTimeout(() => {
        timer = undefined;
        flush();
      }, PROGRESS_INTERVAL_MS);
    },
    stop: () => clearTimeout(timer)
  };
}
