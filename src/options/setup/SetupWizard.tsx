import { useCallback, useState } from 'react';
import { languageNames, type LanguageCode } from '@/shared/i18n';
import { PolyglotMark } from '@/shared/icons';
import { Card, SegmentedControl } from '@/shared/ui';
import type { UserPreferences } from '@/shared/types';
import type { ApiConnections, ApiConnectionsState } from '../api-connections';
import { forgetPlace } from '../entry-view';
import type { UpdatePreferences } from '../hooks';
import { useTexts } from '../i18n';
import type { LocalTools, LocalToolsState } from '../local-tools';
import { ApiSetup } from './ApiSetup';
import { ChooseWay } from './ChooseWay';
import { LocalSetup } from './LocalSetup';

type Way = 'local' | 'api';

const LANGUAGE_OPTIONS = Object.entries(languageNames).map(([value, label]) => ({
  value: value as LanguageCode,
  label
}));

/** Guided setup for someone who has nothing working yet. */
export function SetupWizard({
  startWith,
  preferences,
  onChange,
  api,
  connections,
  local,
  tools,
  onClose
}: {
  startWith?: Way;
  preferences: UserPreferences;
  onChange: UpdatePreferences;
  api: ApiConnectionsState;
  connections: ApiConnections;
  local: LocalToolsState;
  tools: LocalTools;
  onClose: () => void;
}) {
  const { t } = useTexts();
  const [way, setWay] = useState<Way | undefined>(startWith);
  const [lastStep, setLastStep] = useState(false);
  const onLastStep = useCallback(() => setLastStep(true), []);

  const close = () => {
    forgetPlace();
    onClose();
  };
  const back = () => {
    forgetPlace();
    setWay(undefined);
  };

  const shared = { preferences, onChange, onBack: back, onFinish: close, onLastStep };

  return (
    <main className="mx-auto w-full max-w-xl px-4 py-6 sm:py-10">
      <div className="mb-6 flex justify-end">
        <SegmentedControl
          size="sm"
          label={t.options.language}
          value={preferences.language}
          onChange={(language) => onChange({ language })}
          options={LANGUAGE_OPTIONS}
        />
      </div>

      <div className="mb-6 text-center">
        <PolyglotMark className="mx-auto mb-4 h-14 w-14" />
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
          {t.setup.title}
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{t.setup.subtitle}</p>
      </div>

      {way === 'local' ? (
        <LocalSetup state={local} tools={tools} {...shared} />
      ) : way === 'api' ? (
        <ApiSetup api={api} connections={connections} {...shared} />
      ) : (
        <Card className="p-5 sm:p-6">
          <ChooseWay onLocal={() => setWay('local')} onApi={() => setWay('api')} />
        </Card>
      )}

      {!lastStep && (
        <p className="mt-4 text-center">
          <button
            type="button"
            onClick={close}
            className="rounded px-2 py-1 text-[13px] text-slate-600 underline-offset-2 hover:underline dark:text-slate-400"
          >
            {t.setup.skip}
          </button>
        </p>
      )}
    </main>
  );
}
