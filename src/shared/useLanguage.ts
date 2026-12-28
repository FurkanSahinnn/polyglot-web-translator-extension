/** The language of the extension's own pages. */

import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEYS } from './constants';
import {
  defaultLanguage,
  getTranslations,
  interpolate,
  type LanguageCode,
  type TranslationKeys
} from './i18n';
import { reportError } from './logger';
import { normalizePreferences, onStoreChange, patchPreferences, readPreferences } from './store';

interface UseLanguageReturn {
  language: LanguageCode;
  t: TranslationKeys;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  formatMessage: (template: string, params?: Record<string, string | number>) => string;
}

export function formatMessage(template: string, params?: Record<string, string | number>): string {
  return params ? interpolate(template, params) : template;
}

/**
 * Tell the browser which language the page is in. Screen readers choose their
 * voice by it, and CSS needs it to turn a Turkish "i" into "İ" instead of "I".
 */
export function useDocumentLanguage(language: LanguageCode): void {
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
}

export function useLanguage(): UseLanguageReturn {
  const [language, setLanguageState] = useState<LanguageCode>(defaultLanguage);
  useDocumentLanguage(language);

  useEffect(() => {
    let active = true;
    readPreferences()
      .then((preferences) => active && setLanguageState(preferences.language))
      .catch((error: unknown) => reportError('load language', error));

    const stop = onStoreChange([STORAGE_KEYS.PREFERENCES], (changes) =>
      setLanguageState(normalizePreferences(changes[STORAGE_KEYS.PREFERENCES].newValue).language)
    );
    return () => {
      active = false;
      stop();
    };
  }, []);

  const setLanguage = useCallback(async (next: LanguageCode) => {
    setLanguageState(next);
    try {
      await patchPreferences({ language: next });
    } catch (error) {
      reportError('save language', error);
    }
  }, []);

  return { language, t: getTranslations(language), setLanguage, formatMessage };
}
