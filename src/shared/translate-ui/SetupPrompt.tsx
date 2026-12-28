import type { ReactNode } from 'react';
import type { TranslationKeys } from '../i18n';
import { ComputerIcon, KeyIcon } from '../icons';
import { Button } from '../ui';
import { openSettings } from './open-settings';

/** Shown until there is anything to translate with. */
export function SetupPrompt({ t }: { t: TranslationKeys }) {
  const text = t.translator;
  return (
    <section className="space-y-3">
      <div className="px-1">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {text.setupTitle}
        </h2>
        <p className="mt-1 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
          {text.setupHint}
        </p>
      </div>
      <Choice
        icon={<ComputerIcon className="h-5 w-5" />}
        title={text.setupLocalTitle}
        hint={text.setupLocalHint}
        action={
          <Button size="sm" variant="primary" onClick={() => openSettings('local')}>
            {text.setupLocalAction}
          </Button>
        }
      />
      <Choice
        icon={<KeyIcon className="h-5 w-5" />}
        title={text.setupApiTitle}
        hint={text.setupApiHint}
        action={
          <Button size="sm" onClick={() => openSettings()}>
            {text.setupApiAction}
          </Button>
        }
      />
    </section>
  );
}

function Choice({
  icon,
  title,
  hint,
  action
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  action: ReactNode;
}) {
  return (
    <div className="surface-card flex gap-3 p-3.5">
      <span className="mt-0.5 shrink-0 text-brand-600 dark:text-brand-400">{icon}</span>
      <div className="min-w-0">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        <p className="mb-3 mt-0.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
          {hint}
        </p>
        {action}
      </div>
    </div>
  );
}
