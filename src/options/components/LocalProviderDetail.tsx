import { useEffect } from 'react';
import { LOCAL_PROVIDERS } from '@/shared/constants';
import { RefreshIcon } from '@/shared/icons';
import { Button } from '@/shared/ui';
import type { LocalProviderType } from '@/shared/types';
import { useOnReturn } from '../hooks';
import { useTexts } from '../i18n';
import { isToolReady, type LocalTools, type LocalToolsState } from '../local-tools';
import { ModelSelect } from './ModelSelect';
import { ProblemNote } from './ProblemNote';
import { SampleResult } from './SampleResult';
import { ToolFix } from './ToolFix';
import { Waiting } from './Waiting';

export function LocalProviderDetail({
  tool,
  model,
  state,
  tools
}: {
  tool: LocalProviderType;
  model: string;
  state: LocalToolsState;
  tools: LocalTools;
}) {
  const { t, format } = useTexts();
  const { displayName } = LOCAL_PROVIDERS[tool];
  const engine = state.status?.engines[tool];
  const ready = isToolReady(state, tool);

  // Signing in or installing happens elsewhere, so look again on the way back.
  useOnReturn(() => void tools.refreshQuietly(), !ready);

  const facts = [
    { label: t.options.version, value: engine?.version },
    { label: t.options.location, value: engine?.path },
    { label: t.options.account, value: engine?.account }
  ].filter((fact) => fact.value);

  return (
    <>
      {!ready && <ToolFix tool={tool} state={state} />}

      {facts.length > 0 && (
        <dl className="grid gap-x-4 gap-y-1 text-[13px] leading-relaxed sm:grid-cols-[max-content_1fr]">
          {facts.map((fact) => (
            <div key={fact.label} className="contents">
              <dt className="text-slate-600 dark:text-slate-400">{fact.label}</dt>
              <dd className="break-anywhere mb-1 text-slate-900 sm:mb-0 dark:text-slate-100">
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {ready && <ReadyTool tool={tool} model={model} state={state} tools={tools} />}

      <div className="flex flex-wrap gap-2">
        {ready && (
          <Button
            size="sm"
            loading={state.tests[tool].status === 'running'}
            onClick={() => void tools.test(tool)}
          >
            {t.options.testTranslation}
          </Button>
        )}
        <Button
          size="sm"
          variant={ready ? 'ghost' : 'secondary'}
          loading={state.checking}
          onClick={() => void tools.refresh()}
        >
          {!state.checking && <RefreshIcon className="h-3.5 w-3.5" />}
          {t.options.checkAgain}
        </Button>
      </div>

      <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
        {format(t.options.toolPrivacy, { provider: displayName })}
      </p>
    </>
  );
}

function ReadyTool({
  tool,
  model,
  state,
  tools
}: {
  tool: LocalProviderType;
  model: string;
  state: LocalToolsState;
  tools: LocalTools;
}) {
  const { t, format } = useTexts();
  const { items, defaultModel, loading, problem } = state.models[tool];
  const test = state.tests[tool];

  useEffect(() => {
    void tools.loadModels(tool);
  }, [tools, tool]);

  const defaultLabel = items.find((item) => item.value === defaultModel)?.label ?? defaultModel;

  return (
    <>
      <ModelSelect
        models={items}
        value={model}
        emptyLabel={
          defaultLabel
            ? format(t.options.toolDefaultModelNamed, { model: defaultLabel })
            : t.options.toolDefaultModel
        }
        hint={loading ? t.options.modelsLoading : undefined}
        onChange={(value) => void tools.setModel(tool, value)}
      />
      {problem && (
        <ProblemNote
          problem={problem}
          provider={tool}
          tone="warning"
          extra={t.options.modelsFailed}
        />
      )}
      <div aria-live="polite">
        {test.status === 'running' && <Waiting>{t.options.testRunning}</Waiting>}
        {test.status === 'passed' && (
          <SampleResult title={t.options.testPassed} sample={test.sample} />
        )}
        {test.status === 'failed' && test.problem && (
          <ProblemNote problem={test.problem} provider={tool} />
        )}
      </div>
    </>
  );
}
