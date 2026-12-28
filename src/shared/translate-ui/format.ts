import type { LanguageCode, TranslationKeys } from '../i18n';

/** Name of a language in the interface language; undefined when it is not known. */
export function languageLabel(
  t: TranslationKeys,
  language: LanguageCode,
  code: string | undefined
): string | undefined {
  if (!code || code === 'auto') return undefined;
  const known = (t.languages as Record<string, string>)[code];
  if (known) return known;
  try {
    return new Intl.DisplayNames([language], { type: 'language' }).of(code);
  } catch {
    return code;
  }
}

/** The interface language, in the reader's own regional flavour (en-GB, not en-US). */
export function dateLocale(language: LanguageCode): string {
  return navigator.language?.split('-')[0] === language ? navigator.language : language;
}
