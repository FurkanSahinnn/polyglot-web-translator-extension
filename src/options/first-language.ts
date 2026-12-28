/** Start in the user's own language instead of always in English. */

import { storage } from '@/shared/browser-api';
import { COMMON_LANGUAGES, STORAGE_KEYS } from '@/shared/constants';
import { languageNames, type LanguageCode } from '@/shared/i18n';
import { patchPreferences } from '@/shared/store';
import type { UserPreferences } from '@/shared/types';

/** The browser's language for the page and as the first guess for translations. */
export function languageDefaults(browserLanguage: string): Partial<UserPreferences> {
  const code = browserLanguage.toLowerCase().split('-')[0];
  const defaults: Partial<UserPreferences> = {};
  if (code in languageNames) defaults.language = code as LanguageCode;
  if (COMMON_LANGUAGES.some((language) => language.code === code)) {
    defaults.defaultTargetLang = code;
  }
  return defaults;
}

/** Does something only while no preference has ever been saved. */
export async function applyLanguageDefaults(): Promise<void> {
  const key = STORAGE_KEYS.PREFERENCES;
  const stored = await storage.get<Record<string, unknown>>([key]);
  if (stored[key]) return;
  await patchPreferences(languageDefaults(navigator.language));
}
