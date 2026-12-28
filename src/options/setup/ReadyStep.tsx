import { useEffect, useState } from 'react';
import { MODEL_PROBE_TEXT, PROVIDERS } from '@/shared/constants';
import { CheckCircleIcon } from '@/shared/icons';
import type { TranslationKeys } from '@/shared/i18n';
import { Button } from '@/shared/ui';
import type { ProviderType } from '@/shared/types';
import { useTexts } from '../i18n';
import { sampleLanguage } from '../model-check';
import { readShortcut } from '../shortcut';
import { StepHeading } from './StepHeading';

export function ReadyStep({
  provider,
  targetLang,
  sample,
  onFinish
}: {
  provider: ProviderType;
  targetLang: string;
  sample?: string;
  onFinish: () => void;
}) {
  const { t, format } = useTexts();
  const [shortcut, setShortcut] = useState('');
  useEffect(() => void readShortcut().then(setShortcut), []);
  const code = sampleLanguage(targetLang);
  const language = t.languages[code as keyof TranslationKeys['languages']] ?? code;

  return (
    <>
      <CheckCircleIcon className="mb-3 h-9 w-9 text-emerald-600 dark:text-emerald-400" />
      <StepHeading title={t.setup.readyTitle}>
        {format(t.setup.readyText, { provider: PROVIDERS[provider].displayName })}
      </StepHeading>

      <dl className="space-y-3 rounded-xl bg-slate-100 p-4 dark:bg-slate-800/60">
        <div>
          <dt className="text-[13px] text-slate-600 dark:text-slate-400">{t.languages.en}</dt>
          <dd lang="en" className="text-sm text-slate-700 dark:text-slate-300">
            {MODEL_PROBE_TEXT}
          </dd>
        </div>
        <div>
          <dt className="text-[13px] text-slate-600 dark:text-slate-400">{language}</dt>
          <dd
            lang={code}
            dir="auto"
            className="break-anywhere text-base font-medium text-slate-900 dark:text-slate-50"
          >
            {sample}
          </dd>
        </div>
      </dl>

      <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {shortcut ? format(t.setup.howToShortcut, { shortcut }) : t.setup.howTo}
      </p>

      <Button variant="primary" size="lg" fullWidth className="mt-5" onClick={onFinish}>
        {t.setup.finish}
      </Button>
    </>
  );
}
