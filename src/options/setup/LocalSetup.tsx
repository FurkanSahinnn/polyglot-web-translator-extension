import { useEffect, useState } from 'react';
import { LOCAL_PROVIDERS, LOCAL_PROVIDER_IDS } from '@/shared/constants';
import { ProviderTile, RefreshIcon } from '@/shared/icons';
import { Button, Card } from '@/shared/ui';
import type { LocalProviderType, UserPreferences } from '@/shared/types';
import { BridgePanel } from '../components/BridgePanel';
import { LanguageSelect } from '../components/LanguageSelect';
import { ProblemNote } from '../components/ProblemNote';
import { StatusText } from '../components/StatusText';
import { ToolFix } from '../components/ToolFix';
import { Waiting } from '../components/Waiting';
import { forgetPlace } from '../entry-view';
import { useOnReturn, type UpdatePreferences } from '../hooks';
import { useTexts } from '../i18n';
import { isToolReady, type LocalTools, type LocalToolsState } from '../local-tools';
import { toolStatus } from '../provider-status';
import { localStep } from './local-step';
import { ReadyStep } from './ReadyStep';
import { StepHeading } from './StepHeading';
import { StepList } from './StepList';

/** From "nothing installed" to a translation made by a tool on this computer. */
export function LocalSetup({
  state,
  tools,
  preferences,
  onChange,
  onBack,
  onFinish,
  onLastStep
}: {
  state: LocalToolsState;
  tools: LocalTools;
  preferences: UserPreferences;
  onChange: UpdatePreferences;
  onBack: () => void;
  onFinish: () => void;
  onLastStep: () => void;
}) {
  const { t } = useTexts();
  const [chosen, setChosen] = useState<LocalProviderType>();
  const [proven, setProven] = useState<LocalProviderType>();
  const step = localStep(state, proven);

  const choose = async (tool: LocalProviderType) => {
    setChosen(tool);
    if (!(await tools.test(tool))) return;
    // Picking a tool here is the user naming the default.
    onChange({ defaultProvider: tool });
    forgetPlace();
    setProven(tool);
  };

  useEffect(() => {
    if (step === 'ready') onLastStep();
  }, [step, onLastStep]);

  const names = [t.setup.stepConnect, t.setup.stepInstall, t.setup.stepTool, t.setup.stepReady];
  const current = { connect: 0, install: 1, choose: 2, ready: 3 }[step];

  return (
    <>
      <StepList steps={names} current={current} />
      <Card className="p-5 sm:p-6">
        {step === 'connect' && (
          <>
            <StepHeading title={t.setup.connectTitle} />
            <BridgePanel state={state} tools={tools} place="setup" />
          </>
        )}

        {step === 'install' && (
          <>
            <StepHeading
              title={
                state.status?.bridge === 'outdated' ? t.setup.updateTitle : t.setup.installTitle
              }
            />
            <BridgePanel state={state} tools={tools} place="setup" />
          </>
        )}

        {step === 'choose' && (
          <ChooseTool
            state={state}
            tools={tools}
            chosen={chosen}
            targetLang={preferences.defaultTargetLang}
            onTargetLang={(defaultTargetLang) => onChange({ defaultTargetLang })}
            onChoose={(tool) => void choose(tool)}
          />
        )}

        {step === 'ready' && proven ? (
          <ReadyStep
            provider={proven}
            targetLang={preferences.defaultTargetLang}
            sample={state.tests[proven].sample}
            onFinish={onFinish}
          />
        ) : (
          <div className="mt-6">
            <Button variant="ghost" className="-ml-3.5" onClick={onBack}>
              {t.common.back}
            </Button>
          </div>
        )}
      </Card>
    </>
  );
}

function ChooseTool({
  state,
  tools,
  chosen,
  targetLang,
  onTargetLang,
  onChoose
}: {
  state: LocalToolsState;
  tools: LocalTools;
  chosen: LocalProviderType | undefined;
  targetLang: string;
  onTargetLang: (code: string) => void;
  onChoose: (tool: LocalProviderType) => void;
}) {
  const { t, format } = useTexts();
  const ready = LOCAL_PROVIDER_IDS.filter((tool) => isToolReady(state, tool));
  const others = LOCAL_PROVIDER_IDS.filter((tool) => !ready.includes(tool));
  const running = LOCAL_PROVIDER_IDS.some((tool) => state.tests[tool].status === 'running');

  useOnReturn(() => void tools.refreshQuietly(), others.length > 0 && !running);

  return (
    <>
      <StepHeading title={ready.length > 0 ? t.setup.toolTitle : t.setup.noToolTitle}>
        {ready.length > 0 ? t.setup.toolText : t.setup.noToolText}
      </StepHeading>

      <div className="space-y-5">
        {ready.length > 0 && <LanguageSelect value={targetLang} onChange={onTargetLang} />}

        <ul className="space-y-3">
          {[...ready, ...others].map((tool) => {
            const { displayName } = LOCAL_PROVIDERS[tool];
            const usable = ready.includes(tool);
            const test = state.tests[tool];
            const engine = state.status?.engines[tool];
            return (
              <li key={tool} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                <div className="flex flex-wrap items-center gap-3">
                  <ProviderTile provider={tool} />
                  <div className="min-w-0 flex-1 basis-32">
                    <p className="text-[15px] font-medium text-slate-900 dark:text-slate-100">
                      {displayName}
                    </p>
                    <StatusText
                      provider={tool}
                      status={usable ? { state: 'ready' } : toolStatus(state, tool)}
                      detail={engine?.account}
                    />
                  </div>
                  {usable && (
                    <Button
                      variant={tool === ready[0] ? 'primary' : 'secondary'}
                      loading={test.status === 'running'}
                      disabled={running}
                      onClick={() => onChoose(tool)}
                    >
                      {format(t.setup.useTool, { provider: displayName })}
                    </Button>
                  )}
                </div>

                <div aria-live="polite">
                  {test.status === 'running' && (
                    <div className="mt-3">
                      <Waiting>{t.options.testRunning}</Waiting>
                    </div>
                  )}
                  {tool === chosen && test.status === 'failed' && test.problem && (
                    <div className="mt-3">
                      <ProblemNote problem={test.problem} provider={tool} />
                    </div>
                  )}
                </div>
                {!usable && (
                  <div className="mt-3">
                    <ToolFix tool={tool} state={state} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {others.length > 0 && (
          <Button size="sm" loading={state.checking} onClick={() => void tools.refresh()}>
            {!state.checking && <RefreshIcon className="h-3.5 w-3.5" />}
            {t.options.checkAgain}
          </Button>
        )}
        <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
          {t.setup.toolPrivacy}
        </p>
      </div>
    </>
  );
}
