import { useEffect, useState } from 'react';
import { PROVIDERS } from '../constants';
import { interpolate, type TranslationKeys } from '../i18n';
import { SpinnerIcon } from '../icons';
import type { ProviderType } from '../types';

/** Fast answers should not flash a clock at the reader. */
const SHOW_ELAPSED_AFTER_S = 3;

interface RunningCardProps {
  provider: ProviderType;
  targetLang: string;
  startedAt: number;
  /** What has been written so far. */
  partial?: string;
  t: TranslationKeys;
}

/** The translation as it is being written. */
export function RunningCard({ provider, targetLang, startedAt, partial, t }: RunningCardProps) {
  const seconds = useSecondsSince(startedAt);

  return (
    <section aria-busy="true" className="surface-card px-3.5 py-3">
      <p className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
        <SpinnerIcon className="h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-brand-400" />
        <span className="min-w-0 flex-1 truncate">
          {interpolate(t.translator.translating, {
            provider: PROVIDERS[provider].displayName
          })}
        </span>
        {seconds >= SHOW_ELAPSED_AFTER_S && (
          <span className="shrink-0 tabular-nums">
            {interpolate(t.translator.elapsed, { seconds })}
          </span>
        )}
      </p>
      {partial && (
        <p
          dir="auto"
          lang={targetLang}
          className="break-anywhere mt-2 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-900 dark:text-slate-100"
        >
          {partial}
        </p>
      )}
    </section>
  );
}

function useSecondsSince(start: number): number {
  const [now, setNow] = useState(start);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [start]);
  return Math.max(0, Math.floor((now - start) / 1000));
}
