/**
 * The strings the page UI needs. Reading the sections straight off `en` and `tr`
 * lets the bundler drop everything else from a script that runs in every page.
 */

import type { LanguageCode } from '@/shared/i18n';
import { en } from '@/shared/i18n/en';
import { tr } from '@/shared/i18n/tr';

const english = {
  ...en.translationPopup,
  close: en.common.close,
  cancel: en.common.cancel,
  copy: en.common.copy,
  copied: en.common.copied,
  dictionary: en.dictionary,
  languages: en.languages as Record<string, string>
};

export type Strings = typeof english;

const turkish: Strings = {
  ...tr.translationPopup,
  close: tr.common.close,
  cancel: tr.common.cancel,
  copy: tr.common.copy,
  copied: tr.common.copied,
  dictionary: tr.dictionary,
  languages: tr.languages
};

export function getStrings(language: LanguageCode): Strings {
  return language === 'tr' ? turkish : english;
}
