import { AlertIcon } from '@/shared/icons';
import { Button, Field, SegmentedControl } from '@/shared/ui';
import type { ApiProviderType } from '@/shared/types';
import type { ApiConnection, ApiConnections } from '../api-connections';
import { useTexts } from '../i18n';
import { ModelSelect } from './ModelSelect';
import { ProblemNote } from './ProblemNote';
import { SampleResult } from './SampleResult';
import { Waiting } from './Waiting';

/** Which model an API provider uses, who chooses it, and whether it works. */
export function ApiModel({
  provider,
  connection,
  connections
}: {
  provider: ApiProviderType;
  connection: ApiConnection;
  connections: ApiConnections;
}) {
  const { t, format } = useTexts();
  const { mode, model, models, modelsProblem, switchedFrom } = connection;
  const label = models.find((item) => item.value === model)?.label ?? model;

  return (
    <div className="space-y-3">
      <Field
        label={t.options.modelChoice}
        hint={mode === 'auto' ? t.options.modeAutoHint : t.options.modeManualHint}
      >
        <SegmentedControl
          size="sm"
          value={mode}
          onChange={(next) => connections.setMode(provider, next)}
          options={[
            { value: 'auto', label: t.options.modeAuto },
            { value: 'manual', label: t.options.modeManual }
          ]}
        />
      </Field>

      {switchedFrom && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] leading-relaxed text-amber-900 dark:bg-amber-500/10 dark:text-amber-200"
        >
          <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span className="break-anywhere">
            {format(t.options.modelSwitched, { from: switchedFrom, to: label })}
          </span>
        </p>
      )}

      {mode === 'manual' && (
        <ModelSelect
          models={models}
          value={model}
          recommended={connection.recommended}
          invalid={connection.modelStatus === 'failed'}
          hint={model ? undefined : t.options.modelNeeded}
          onChange={(value) => connections.setModel(provider, value)}
        />
      )}

      <div aria-live="polite" className="space-y-3">
        {connection.modelsLoading ? (
          <Waiting>{t.options.modelsLoading}</Waiting>
        ) : (
          <Verdict provider={provider} connection={connection} label={label} />
        )}
        {modelsProblem && (
          <ProblemNote
            problem={modelsProblem}
            provider={provider}
            tone="warning"
            extra={t.options.modelsFailed}
          />
        )}
      </div>

      {(connection.modelStatus === 'failed' || modelsProblem) && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => connections.recheck(provider)}>
            {t.options.checkAgain}
          </Button>
          {mode === 'auto' && models.length > 0 && (
            <Button size="sm" onClick={() => connections.setMode(provider, 'manual')}>
              {t.options.chooseModel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function Verdict({
  provider,
  connection,
  label
}: {
  provider: ApiProviderType;
  connection: ApiConnection;
  label: string;
}) {
  const { t, format } = useTexts();
  const { modelStatus, modelProblem, alsoTried } = connection;

  if (modelStatus === 'checking') {
    return <Waiting>{format(t.options.modelTrying, { model: connection.trying ?? label })}</Waiting>;
  }
  if (modelStatus === 'valid') {
    return (
      <SampleResult
        title={format(t.options.modelWorks, { model: label })}
        sample={connection.sample}
      />
    );
  }
  if (modelStatus === 'failed' && modelProblem) {
    return (
      <ProblemNote
        problem={modelProblem}
        provider={provider}
        extra={alsoTried ? format(t.options.alsoTried, { count: alsoTried }) : undefined}
      />
    );
  }
  return null;
}
