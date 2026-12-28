import type { ReactNode } from 'react';
import { cn } from '../cn';
import { PROVIDERS } from '../constants';
import type { LanguageCode, TranslationKeys } from '../i18n';
import { AlertIcon } from '../icons';
import type { TranslationResult } from '../types';
import { formatHistoryTimestamp } from '../utils';
import { ClampedText } from './ClampedText';
import { CopyAction } from './CopyAction';
import { DictionaryView } from './DictionaryView';
import { dateLocale, languageLabel } from './format';

interface TranslationCardProps {
  result: TranslationResult;
  targetLang: string;
  /** Shown above the translation when given. */
  originalText?: string;
  /** Shorten long texts, for lists. */
  clamp?: boolean;
  showTime?: boolean;
  /** Buttons after "Copy". */
  actions?: ReactNode;
  language: LanguageCode;
  t: TranslationKeys;
}

/** A finished translation, wherever it is shown. */
export function TranslationCard({
  result,
  targetLang,
  originalText,
  clamp,
  showTime,
  actions,
  language,
  t
}: TranslationCardProps) {
  const sourceLang = result.detectedSourceLang === 'auto' ? undefined : result.detectedSourceLang;
  const route = [languageLabel(t, language, sourceLang), languageLabel(t, language, targetLang)]
    .filter(Boolean)
    .join(' → ');
  const provider = PROVIDERS[result.provider]?.displayName ?? t.translator.unknownProvider;

  return (
    <article className="surface-card">
      <header className="flex items-baseline justify-between gap-3 px-3.5 pt-3">
        <h3 className="break-anywhere min-w-0 text-xs font-semibold text-slate-700 dark:text-slate-300">
          {route}
        </h3>
        {showTime && (
          <time
            dateTime={new Date(result.timestamp).toISOString()}
            className="shrink-0 text-xs text-slate-600 dark:text-slate-400"
          >
            {formatHistoryTimestamp(result.timestamp, dateLocale(language))}
          </time>
        )}
      </header>

      <div className="space-y-2 px-3.5 pb-3 pt-2">
        {originalText && (
          <div className="border-s-2 border-slate-200 ps-2.5 dark:border-slate-700">
            <span className="sr-only">{t.translator.original}</span>
            <ClampedText
              text={originalText}
              lang={sourceLang}
              lines={clamp || originalText.length > 280 ? 3 : undefined}
              className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400"
              t={t}
            />
          </div>
        )}
        {originalText && <span className="sr-only">{t.translator.translation}</span>}
        {result.dictionary ? (
          <DictionaryView
            entry={result.dictionary}
            sourceLang={sourceLang}
            targetLang={targetLang}
            labels={t.dictionary}
          />
        ) : (
          <ClampedText
            text={result.translation}
            lang={targetLang}
            lines={clamp ? 6 : undefined}
            className="text-[15px] leading-relaxed text-slate-900 dark:text-slate-100"
            t={t}
          />
        )}
        {result.truncated && (
          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
            <AlertIcon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {t.dictionary.truncated}
          </p>
        )}
      </div>

      {/* Sticks to the bottom edge (past the page's padding of 3), so copying a long text needs no scrolling. */}
      <footer
        className={cn(
          'flex items-center justify-between gap-2 rounded-b-xl border-t border-slate-200 bg-white py-1.5 pe-1.5 ps-3.5 dark:border-slate-700/70 dark:bg-slate-900',
          !clamp && 'sticky -bottom-3'
        )}
      >
        <p
          className="min-w-0 truncate text-xs text-slate-600 dark:text-slate-400"
          title={result.model}
        >
          {provider}
          {result.model && <span className="hidden min-[340px]:inline"> · {result.model}</span>}
        </p>
        <div className="flex shrink-0 items-center">
          <CopyAction text={result.translation} compact={Boolean(actions)} t={t} />
          {actions}
        </div>
      </footer>
    </article>
  );
}
