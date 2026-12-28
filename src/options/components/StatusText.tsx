import { cn } from '@/shared/cn';
import { isLocalProvider } from '@/shared/constants';
import { SpinnerIcon } from '@/shared/icons';
import type { ProviderType, TranslationErrorCode } from '@/shared/types';
import { useTexts } from '../i18n';
import type { ProviderStatus } from '../provider-status';

const DOTS: Record<ProviderStatus['state'], string> = {
  ready: 'bg-emerald-500',
  checking: '',
  'not-set-up': 'bg-slate-400 dark:bg-slate-500',
  problem: 'bg-amber-500'
};

/** Where a provider stands, in a few words. */
export function StatusText({
  provider,
  status,
  detail
}: {
  provider: ProviderType;
  status: ProviderStatus;
  detail?: string;
}) {
  const { t } = useTexts();
  const problems: Partial<Record<TranslationErrorCode, string>> = t.options.shortProblems;

  const text = {
    ready: t.options.statusReady,
    checking: t.options.statusChecking,
    'not-set-up': isLocalProvider(provider)
      ? t.options.statusNotInstalled
      : t.options.statusNoKey,
    problem:
      status.state === 'problem' ? (problems[status.code] ?? t.options.statusProblem) : ''
  }[status.state];

  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-slate-600 dark:text-slate-400">
      {status.state === 'checking' ? (
        <SpinnerIcon className="h-3 w-3 shrink-0" />
      ) : (
        <span
          aria-hidden="true"
          className={cn('h-2 w-2 shrink-0 rounded-full', DOTS[status.state])}
        />
      )}
      <span className="break-anywhere min-w-0">
        {text}
        {detail && ` · ${detail}`}
      </span>
    </span>
  );
}
