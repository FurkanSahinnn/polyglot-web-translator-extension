/**
 * Internationalization (i18n) module
 */

import { en, type TranslationKeys } from './en';
import { tr } from './tr';
import { errorsEn, errorsTr, type ErrorText } from './errors';
import { PROVIDERS } from '../constants';
import type { ProviderType, TranslationErrorCode } from '../types';

export type LanguageCode = 'en' | 'tr';

export const translations: Record<LanguageCode, TranslationKeys> = {
  en,
  tr,
};

export const languageNames: Record<LanguageCode, string> = {
  en: 'English',
  tr: 'Türkçe',
};

export const defaultLanguage: LanguageCode = 'en';

/**
 * Get translations for a specific language
 */
export function getTranslations(lang: LanguageCode): TranslationKeys {
  return translations[lang] || translations[defaultLanguage];
}

/**
 * Template string replacement
 * Usage: t('Hello {name}', { name: 'World' }) => 'Hello World'
 */
export function interpolate(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) => {
    return params[key]?.toString() ?? `{${key}}`;
  });
}

const ERROR_TEXT: Record<LanguageCode, Record<TranslationErrorCode, ErrorText>> = {
  en: errorsEn,
  tr: errorsTr,
};

/** Localised title and hint for a failed translation. */
export function describeError(
  lang: LanguageCode,
  code: TranslationErrorCode,
  provider?: ProviderType
): ErrorText {
  const text = (ERROR_TEXT[lang] ?? ERROR_TEXT[defaultLanguage])[code] ?? ERROR_TEXT[lang].unknown;
  const config = provider ? PROVIDERS[provider] : undefined;
  const params = {
    provider: config?.displayName ?? (lang === 'tr' ? 'Sağlayıcı' : 'The provider'),
    command: config?.kind === 'local' ? config.loginCommand : '',
  };
  return { title: interpolate(text.title, params), hint: interpolate(text.hint, params) };
}

export { errorAction, type ErrorAction, type ErrorText } from './errors';
export type { TranslationKeys };
