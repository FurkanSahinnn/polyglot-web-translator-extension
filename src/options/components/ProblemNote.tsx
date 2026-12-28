import type { ReactNode } from 'react';
import { cn } from '@/shared/cn';
import { AlertIcon } from '@/shared/icons';
import type { ProviderType } from '@/shared/types';
import { useTexts } from '../i18n';
import type { Problem } from '../problem';

/** What went wrong, what to do about it, and the technical detail for who wants it. */
export function ProblemNote({
  problem,
  provider,
  tone = 'danger',
  extra,
  action
}: {
  problem: Problem;
  provider: ProviderType;
  tone?: 'danger' | 'warning';
  extra?: string;
  action?: ReactNode;
}) {
  const { t, describe } = useTexts();
  const { title, hint } = describe(problem.code, provider);

  return (
    <div
      className={cn(
        'rounded-lg px-3 py-2.5 text-[13px] leading-relaxed',
        tone === 'danger'
          ? 'bg-red-50 text-red-900 dark:bg-red-500/10 dark:text-red-200'
          : 'bg-amber-50 text-amber-900 dark:bg-amber-500/10 dark:text-amber-200'
      )}
    >
      <div className="flex items-start gap-2">
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
        <div className="min-w-0 flex-1">
          <p className="font-medium">{title}</p>
          {hint && <p className="break-anywhere">{hint}</p>}
          {extra && <p>{extra}</p>}
          {problem.detail && <TechnicalDetail text={problem.detail} label={t.options.details} />}
        </div>
      </div>
      {action && <div className="mt-2 pl-6">{action}</div>}
    </div>
  );
}

export function TechnicalDetail({ text, label }: { text: string; label: string }) {
  return (
    <details className="mt-1">
      <summary className="inline-block cursor-pointer rounded text-xs underline underline-offset-2">
        {label}
      </summary>
      <p className="break-anywhere mt-1 max-h-32 overflow-y-auto font-mono text-xs" lang="en">
        {text}
      </p>
    </details>
  );
}
