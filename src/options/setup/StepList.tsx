import { cn } from '@/shared/cn';
import { CheckIcon } from '@/shared/icons';
import { useTexts } from '../i18n';

/** Where the user is in setup. On narrow screens only the current step has its name. */
export function StepList({ steps, current }: { steps: string[]; current: number }) {
  const { t } = useTexts();
  return (
    <ol
      aria-label={t.setup.progress}
      className="mb-5 flex items-center justify-center gap-2 text-[13px]"
    >
      {steps.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li
            key={label}
            aria-current={active ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            {index > 0 && (
              <span aria-hidden="true" className="h-px w-3 bg-slate-300 sm:w-5 dark:bg-slate-700" />
            )}
            <span
              aria-hidden="true"
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                done && 'bg-emerald-700 text-white dark:bg-emerald-600',
                active && 'bg-brand-600 text-white',
                !done && !active && 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              )}
            >
              {done ? <CheckIcon className="h-3.5 w-3.5" /> : index + 1}
            </span>
            <span
              className={
                active
                  ? 'font-medium text-slate-900 dark:text-slate-100'
                  : 'text-slate-600 max-sm:sr-only dark:text-slate-400'
              }
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
