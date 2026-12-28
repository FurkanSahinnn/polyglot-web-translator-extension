import type { ReactNode } from 'react';
import { SpinnerIcon } from '@/shared/icons';

export function Waiting({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-2 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
      <SpinnerIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-600 dark:text-brand-400" />
      <span>{children}</span>
    </p>
  );
}
