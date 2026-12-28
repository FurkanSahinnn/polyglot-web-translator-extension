/** Answers a translation request: settings, the translation itself, and its records. */

import { runtime } from '@/shared/browser-api';
import { MAX_SELECTION_LENGTH, isLocalProvider, isProviderType, isTargetLanguage } from '@/shared/constants';
import { reportError } from '@/shared/logger';
import { appendHistory, readApiKeys, readPreferences, updateProviderCheck } from '@/shared/store';
import type {
  ExtensionMessage,
  HistoryEntry,
  PageTranslationPayload,
  ProviderType,
  TranslateRequest,
  TranslationBroadcastPayload,
  TranslationResponsePayload,
  UserPreferences
} from '@/shared/types';
import { generateId } from '@/shared/utils';
import { noteLocalOutcome } from './bridge/status';
import { TranslationFailure, abortFailure, toFailure } from './failure';
import { takeRequest } from './rate-limit';
import { runTranslation, type FinishedTranslation } from './run-translation';
import type { RequestOrigin } from './sender';

export interface TranslateContext {
  /** Asked for on a web page, so the side panel may have to show that it is running. */
  fromWebPage: boolean;
  origin: Promise<RequestOrigin>;
  signal: AbortSignal;
  onProgress: (text: string) => void;
}

/** Never rejects. */
export async function translate(
  request: TranslateRequest,
  context: TranslateContext
): Promise<TranslationResponsePayload> {
  let provider: ProviderType | undefined;
  let announceEnd: (() => void) | undefined;

  try {
    const text = readText(request);
    const preferences = await readPreferences();
    provider = isProviderType(request.provider) ? request.provider : preferences.defaultProvider;
    if (!takeRequest('translate')) {
      throw new TranslationFailure('too-many-requests', 'More than 30 translations in one minute.');
    }

    // It ends up in the prompt, so only languages we offer.
    const targetLang = isTargetLanguage(request.targetLang)
      ? request.targetLang
      : preferences.defaultTargetLang;
    const model = request.model || preferences.selectedModels[provider] || '';
    if (context.fromWebPage) {
      announceEnd = announcePageTranslation(provider, targetLang, await context.origin);
    }
    const output = await translateAndLearn(provider, model, {
      text,
      targetLang,
      signal: context.signal,
      onProgress: context.onProgress
    });
    if (context.signal.aborted) throw abortFailure(context.signal);

    const entry: HistoryEntry = {
      id: generateId(),
      originalText: text,
      translation: output.text,
      sourceLang: 'auto',
      detectedSourceLang: await detectLanguage(text),
      targetLang,
      provider,
      model: output.model,
      timestamp: Date.now(),
      truncated: output.truncated || undefined,
      dictionary: output.dictionary
    };
    await publish(entry, preferences, await context.origin);

    return {
      success: true,
      provider,
      result: {
        translation: entry.translation,
        detectedSourceLang: entry.detectedSourceLang,
        provider,
        model: entry.model,
        timestamp: entry.timestamp,
        truncated: entry.truncated,
        dictionary: entry.dictionary
      }
    };
  } catch (error) {
    if (!(error instanceof TranslationFailure)) reportError('translate', error);
    const failure = toFailure(error);
    return { success: false, provider, errorCode: failure.code, error: failure.message };
  } finally {
    announceEnd?.();
  }
}

/** Says that it runs; the returned function says that it is over, however it went. */
function announcePageTranslation(
  provider: ProviderType,
  targetLang: string,
  origin: RequestOrigin
): () => void {
  const base = {
    id: generateId(),
    windowId: origin.windowId,
    provider,
    targetLang,
    startedAt: Date.now()
  };
  const say = (running: boolean) =>
    runtime.broadcast({
      type: 'PAGE_TRANSLATION',
      payload: { ...base, running }
    } satisfies ExtensionMessage<PageTranslationPayload>);
  say(true);
  return () => say(false);
}

function readText(request: TranslateRequest): string {
  const text = typeof request?.text === 'string' ? request.text.trim() : '';
  if (!text) throw new TranslationFailure('empty-text', 'There is no text to translate.');
  if (text.length > MAX_SELECTION_LENGTH) {
    throw new TranslationFailure(
      'too-long',
      `${text.length} characters, the limit is ${MAX_SELECTION_LENGTH}.`
    );
  }
  return text;
}

/** Runs the translation and corrects what we believe about the provider if it disagrees. */
async function translateAndLearn(
  provider: ProviderType,
  model: string,
  job: { text: string; targetLang: string; signal: AbortSignal; onProgress: (t: string) => void }
): Promise<FinishedTranslation> {
  const local = isLocalProvider(provider);
  const apiKey = local ? undefined : (await readApiKeys())[provider]?.trim();

  try {
    const output = await runTranslation({ ...job, provider, model, apiKey });
    if (local) await noteLocalOutcome(provider);
    return output;
  } catch (error) {
    const failure = toFailure(error);
    if (local) await noteLocalOutcome(provider, failure);
    await invalidateCheck(provider, model, failure);
    throw failure;
  }
}

/**
 * Settings trusts a stored verdict so that it does not pay for the same check
 * twice. Only failures that disprove the verdict remove it: being offline or rate
 * limited says nothing about the key or the model.
 */
async function invalidateCheck(
  provider: ProviderType,
  model: string,
  failure: TranslationFailure
): Promise<void> {
  if (failure.code !== 'auth' && failure.code !== 'model-unavailable') return;

  try {
    await updateProviderCheck(provider, (current) => {
      if (!current) return undefined;
      if (failure.code === 'auth') {
        return {
          ...current,
          keyValid: false,
          keyError: failure.message,
          modelValid: false,
          checkedAt: undefined
        };
      }
      // The request may have named another model than the one that was checked.
      if (current.model !== model) return current;
      return { ...current, modelValid: false, modelError: failure.message, checkedAt: undefined };
    });
  } catch (error) {
    reportError('invalidate provider check', error);
  }
}

/** Save and announce a finished translation. Neither may turn it into a failure. */
async function publish(
  entry: HistoryEntry,
  preferences: UserPreferences,
  origin: RequestOrigin
): Promise<void> {
  if (preferences.saveHistory && !origin.incognito) {
    try {
      await appendHistory(entry);
    } catch (error) {
      reportError('save history', error);
    }
  }

  runtime.broadcast({
    type: 'TRANSLATION_BROADCAST',
    payload: { entry, windowId: origin.windowId }
  } satisfies ExtensionMessage<TranslationBroadcastPayload>);
}

/** Two-letter code of the source language, or 'auto' when the browser is not sure. */
function detectLanguage(text: string): Promise<string> {
  return new Promise((resolve) => {
    if (typeof chrome.i18n?.detectLanguage !== 'function') {
      resolve('auto');
      return;
    }
    chrome.i18n.detectLanguage(text, (result) => {
      void chrome.runtime.lastError;
      const best = result?.isReliable ? result.languages[0]?.language : undefined;
      // "zh-CN" and "zh-TW" are both "zh" everywhere else in the extension.
      resolve(best && best !== 'und' ? best.split('-')[0] : 'auto');
    });
  });
}
