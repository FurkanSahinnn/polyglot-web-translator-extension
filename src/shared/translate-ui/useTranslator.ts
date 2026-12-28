/** Everything behind the translate form, shared by the popup and the side panel. */

import { useEffect, useRef } from 'react';
import { MAX_SELECTION_LENGTH, isLocalProvider } from '../constants';
import type { Readiness } from '../readiness';
import type { ProviderType } from '../types';
import { useSessionDraft, type Surface } from './session-draft';
import { useTranslation } from './useTranslation';
import { useTranslationSettings } from './useTranslationSettings';

export function useTranslator(surface: Surface) {
  const settings = useTranslationSettings();
  const draft = useSessionDraft(surface);
  const { state, start, reset } = useTranslation();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const provider = settings.preferences.defaultProvider;
  const targetLang = settings.preferences.defaultTargetLang;
  const readiness: Readiness = settings.readiness[provider];
  const tooLong = draft.text.trim().length > MAX_SELECTION_LENGTH;
  // A local tool may have been signed in to since the last check, so trying is
  // allowed; without a key or a model there is nothing to try.
  const blocked = tooLong || (!readiness.ready && !isLocalProvider(provider));

  const translate = () => {
    if (blocked) return;
    const text = draft.text.trim();
    if (text) start({ text, provider, targetLang });
    else inputRef.current?.focus();
  };

  const dismissFailure = useRef<() => void>(() => undefined);
  dismissFailure.current = () => {
    if (state.phase === 'failed') reset();
  };
  useEffect(() => {
    // Whatever was wrong with the provider has been fixed in the meantime.
    if (readiness.ready) dismissFailure.current();
  }, [readiness.ready]);

  return {
    loading: settings.loading || draft.loading,
    settings,
    draft,
    state,
    inputRef,
    provider,
    targetLang,
    readiness,
    tooLong,
    blocked,
    /** Nothing works and nothing was begun either: the user is new here. */
    needsSetup:
      !settings.anyReady &&
      state.phase === 'idle' &&
      (readiness.reason === 'no-api-key' || readiness.reason === 'bridge-permission'),
    translate,
    cancel: reset,
    dismissResult: () => {
      if (state.phase === 'done') reset();
    },
    setProvider: (next: ProviderType) => {
      // The message on screen is about the provider being left.
      dismissFailure.current();
      settings.save({ defaultProvider: next });
    },
    setTargetLang: (next: string) => settings.save({ defaultTargetLang: next })
  };
}

export type Translator = ReturnType<typeof useTranslator>;
