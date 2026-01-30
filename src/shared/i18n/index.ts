/**
 * Internationalization (i18n) module
 */

import { en, type TranslationKeys } from './en';
import { tr } from './tr';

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

export type { TranslationKeys };
