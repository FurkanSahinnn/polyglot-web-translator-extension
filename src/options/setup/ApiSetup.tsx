import { useEffect, useState } from 'react';
import { API_PROVIDERS, API_PROVIDER_IDS, COMMON_LANGUAGES, PROVIDERS } from '@/shared/constants';
import { cn } from '@/shared/cn';
import { ProviderTile } from '@/shared/icons';
import { Button, Card } from '@/shared/ui';
import type { ApiProviderType, UserPreferences } from '@/shared/types';
import { isConnected, type ApiConnections, type ApiConnectionsState } from '../api-connections';
import { ApiModel } from '../components/ApiModel';
import { KeyField } from '../components/KeyField';
import type { UpdatePreferences } from '../hooks';
import { useTexts } from '../i18n';
import { ReadyStep } from './ReadyStep';
import { StepHeading } from './StepHeading';
import { StepList } from './StepList';

type Step = 'provider' | 'language' | 'key';

/** Provider, language, key. The model is found automatically and tried out. */
export function ApiSetup({
  api,
  connections,
  preferences,
  onChange,
  onBack,
  onFinish,
  onLastStep
}: {
  api: ApiConnectionsState;
  connections: ApiConnections;
  preferences: UserPreferences;
  onChange: UpdatePreferences;
  onBack: () => void;
  onFinish: () => void;
  onLastStep: () => void;
}) {
  const { t, format } = useTexts();
  const [step, setStep] = useState<Step>('provider');
  const [provider, setProvider] = useState<ApiProviderType>('gemini');
  const connection = api.providers[provider];
  const ready = step === 'key' && isConnected(connection);

  useEffect(() => {
    if (!ready) return;
    // Setting a provider up here is the user naming the default.
    onChange({ defaultProvider: provider });
    onLastStep();
  }, [ready, provider, onChange, onLastStep]);

  const steps = [t.setup.stepProvider, t.setup.stepLanguage, t.setup.stepKey, t.setup.stepReady];
  const current = ready ? 3 : { provider: 0, language: 1, key: 2 }[step];
  const back = { provider: onBack, language: () => setStep('provider'), key: () => setStep('language') };

  return (
    <>
      <StepList steps={steps} current={current} />
      <Card className="p-5 sm:p-6">
        {step === 'provider' && (
          <>
            <StepHeading title={t.setup.providerTitle}>{t.setup.providerText}</StepHeading>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {API_PROVIDER_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setProvider(id);
                    setStep('language');
                  }}
                  className="flex items-center gap-3 rounded-xl border border-slate-300 bg-white p-3.5 text-left transition hover:border-brand-500 hover:bg-brand-50/50 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-brand-400 dark:hover:bg-brand-500/10"
                >
                  <ProviderTile provider={id} />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                      {PROVIDERS[id].displayName}
                    </span>
                    {API_PROVIDERS[id].freeTier && (
                      <span className="text-[13px] text-emerald-700 dark:text-emerald-400">
                        {t.setup.freeTier}
                      </span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 'language' && (
          <>
            <StepHeading title={t.setup.languageTitle}>{t.setup.languageText}</StepHeading>
            <div className="grid gap-2 min-[400px]:grid-cols-2 sm:grid-cols-3">
              {COMMON_LANGUAGES.map(({ code, flag }) => {
                const active = code === preferences.defaultTargetLang;
                return (
                  <button
                    key={code}
                    type="button"
                    aria-current={active || undefined}
                    onClick={() => {
                      onChange({ defaultTargetLang: code });
                      setStep('key');
                    }}
                    className={cn(
                      'flex items-center gap-2 rounded-lg border p-2.5 text-left text-[13px] font-medium transition',
                      active
                        ? 'border-brand-500 bg-brand-50 text-brand-800 dark:border-brand-400 dark:bg-brand-500/15 dark:text-brand-200'
                        : 'border-slate-300 bg-white text-slate-800 hover:border-brand-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-200 dark:hover:border-brand-400'
                    )}
                  >
                    <span aria-hidden="true" className="text-base leading-none">
                      {flag}
                    </span>
                    <span className="break-anywhere min-w-0">{t.languages[code]}</span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {step === 'key' && !ready && (
          <>
            <StepHeading
              keepFocus
              title={format(t.setup.keyTitle, { provider: PROVIDERS[provider].displayName })}
            >
              {t.setup.keyText}
            </StepHeading>
            <div className="space-y-5">
              <KeyField
                autoFocus
                provider={provider}
                connection={connection}
                onChange={(value) => connections.setKey(provider, value)}
                onRetry={() => connections.recheck(provider)}
              />
              {connection.keyStatus === 'valid' && (
                <ApiModel provider={provider} connection={connection} connections={connections} />
              )}
            </div>
          </>
        )}

        {ready ? (
          <ReadyStep
            provider={provider}
            targetLang={preferences.defaultTargetLang}
            sample={connection.sample}
            onFinish={onFinish}
          />
        ) : (
          <div className="mt-6">
            <Button variant="ghost" className="-ml-3.5" onClick={back[step]}>
              {t.common.back}
            </Button>
          </div>
        )}
      </Card>
    </>
  );
}
