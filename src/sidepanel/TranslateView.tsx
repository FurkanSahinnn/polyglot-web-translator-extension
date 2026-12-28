import type { Translator } from '@/shared/translate-ui/useTranslator';
import type { HistoryEntry } from '@/shared/types';
import { Composer } from '@/shared/translate-ui/Composer';
import { ProviderNotice } from '@/shared/translate-ui/ProviderNotice';
import { RunningCard } from '@/shared/translate-ui/RunningCard';
import { SetupPrompt } from '@/shared/translate-ui/SetupPrompt';
import { TranslationCard } from '@/shared/translate-ui/TranslationCard';

const PROBLEM_ID = 'provider-problem';

interface TranslateViewProps {
  translator: Translator;
  /** The window's newest translation, from here or from a page. */
  latest?: HistoryEntry;
}

export function TranslateView({ translator, latest }: TranslateViewProps) {
  const { settings, state, readiness } = translator;
  const { t, language } = settings;

  // Our own result also arrives as `latest`, except when the worker placed the
  // request in another window.
  const own =
    state.phase === 'done' && (!latest || latest.timestamp < state.result.timestamp)
      ? { ...state.result, originalText: state.job.text, targetLang: state.job.targetLang }
      : undefined;
  const shown = own ?? latest;

  return (
    <div className="space-y-3">
      {translator.needsSetup ? (
        <SetupPrompt t={t} />
      ) : (
        <>
          <Composer
            translator={translator}
            rows={5}
            problemId={readiness.ready ? undefined : PROBLEM_ID}
          />
          <ProviderNotice id={PROBLEM_ID} translator={translator} />
        </>
      )}

      {state.phase === 'running' ? (
        <RunningCard state={state} t={t} />
      ) : shown ? (
        <section>
          <h2 className="mb-1.5 px-1 text-[13px] font-semibold text-slate-700 dark:text-slate-300">
            {t.sidePanel.latest}
          </h2>
          <TranslationCard
            result={shown}
            originalText={shown.originalText}
            targetLang={shown.targetLang}
            showTime
            language={language}
            t={t}
          />
        </section>
      ) : (
        !translator.needsSetup &&
        state.phase !== 'failed' && (
          <p className="px-4 py-6 text-center text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
            {t.sidePanel.composeEmpty}
          </p>
        )
      )}
    </div>
  );
}
