import type { ReactNode } from 'react';
import { cn } from '../cn';
import type { TranslationKeys } from '../i18n';
import { AlertIcon, InfoIcon } from '../icons';

const TONES = {
  danger:
    'border-red-200 bg-red-50 text-red-900 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-100',
  warning:
    'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100',
  info: 'border-slate-200 bg-white text-slate-700 dark:border-slate-700/70 dark:bg-slate-900 dark:text-slate-300'
};

interface NoticeProps {
  id?: string;
  tone: keyof typeof TONES;
  title: string;
  hint?: string;
  /** Technical text, shown on request. */
  detail?: string;
  action?: ReactNode;
  t: TranslationKeys;
}

export function Notice({ id, tone, title, hint, detail, action, t }: NoticeProps) {
  const Icon = tone === 'info' ? InfoIcon : AlertIcon;
  return (
    <div
      id={id}
      role={tone === 'danger' ? 'alert' : undefined}
      className={cn('flex gap-2.5 rounded-xl border p-3', TONES[tone])}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0 opacity-80" />
      <div className="min-w-0 flex-1">
        <p className="break-anywhere text-sm font-semibold">{title}</p>
        {hint && <p className="break-anywhere mt-0.5 text-xs leading-relaxed">{hint}</p>}
        {action && <div className="mt-2.5 flex flex-wrap gap-2">{action}</div>}
        {detail && (
          <details className="mt-2 text-xs">
            <summary className="w-fit cursor-pointer rounded font-medium">
              {t.translator.details}
            </summary>
            <p
              lang="en"
              className="scrollbar-thin break-anywhere mt-1 max-h-32 overflow-y-auto font-mono text-[11px] leading-relaxed"
            >
              {detail}
            </p>
          </details>
        )}
      </div>
    </div>
  );
}
