/** Texts for every component of this page, without handing them down as props. */

import { createContext, useContext, useMemo } from 'react';
import {
  defaultLanguage,
  describeError,
  getTranslations,
  type ErrorText,
  type LanguageCode,
  type TranslationKeys
} from '@/shared/i18n';
import type { ProviderType, TranslationErrorCode } from '@/shared/types';
import { formatMessage } from '@/shared/useLanguage';

export const LanguageContext = createContext<LanguageCode>(defaultLanguage);

export interface Texts {
  t: TranslationKeys;
  format: typeof formatMessage;
  /** What went wrong, worded for someone who is already in Settings. */
  describe: (code: TranslationErrorCode, provider: ProviderType) => ErrorText;
}

export function useTexts(): Texts {
  const language = useContext(LanguageContext);

  return useMemo(() => {
    const t = getTranslations(language);
    const hints: Partial<Record<TranslationErrorCode, string>> = t.options.hintsHere;
    return {
      t,
      format: formatMessage,
      describe: (code, provider) => {
        const text = describeError(language, code, provider);
        return { title: text.title, hint: hints[code] ?? text.hint };
      }
    };
  }, [language]);
}
