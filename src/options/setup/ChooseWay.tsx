import type { ReactNode } from 'react';
import { ArrowRightIcon, ComputerIcon, KeyIcon } from '@/shared/icons';
import { useTexts } from '../i18n';
import { StepHeading } from './StepHeading';

/** The first question: a tool that is already on this computer, or an API key. */
export function ChooseWay({ onLocal, onApi }: { onLocal: () => void; onApi: () => void }) {
  const { t } = useTexts();
  return (
    <>
      <StepHeading title={t.setup.wayTitle} />
      <div className="space-y-3">
        <WayButton
          icon={<ComputerIcon className="h-6 w-6" />}
          title={t.setup.wayLocal}
          text={t.setup.wayLocalText}
          onClick={onLocal}
        />
        <WayButton
          icon={<KeyIcon className="h-6 w-6" />}
          title={t.setup.wayApi}
          text={t.setup.wayApiText}
          onClick={onApi}
        />
      </div>
    </>
  );
}

function WayButton({
  icon,
  title,
  text,
  onClick
}: {
  icon: ReactNode;
  title: string;
  text: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-4 rounded-xl border border-slate-300 bg-white p-4 text-left transition hover:border-brand-500 hover:bg-brand-50/50 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-brand-400 dark:hover:bg-brand-500/10"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-slate-900 dark:text-slate-100">
          {title}
        </span>
        <span className="mt-0.5 block text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
          {text}
        </span>
      </span>
      <ArrowRightIcon className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600 dark:group-hover:text-brand-300" />
    </button>
  );
}
