import { useEffect, useRef, type ReactNode } from 'react';
import { API_PROVIDER_IDS, LOCAL_PROVIDERS, LOCAL_PROVIDER_IDS } from '@/shared/constants';
import { ProviderTile } from '@/shared/icons';
import { Card } from '@/shared/ui';
import type { ProviderType, UserPreferences } from '@/shared/types';
import type { ApiConnections, ApiConnectionsState } from './api-connections';
import { ApiModel } from './components/ApiModel';
import { BridgeInfo } from './components/BridgeInfo';
import { BridgePanel } from './components/BridgePanel';
import { DefaultNotice } from './components/DefaultNotice';
import { KeyField } from './components/KeyField';
import { LocalProviderDetail } from './components/LocalProviderDetail';
import { ProviderRow } from './components/ProviderRow';
import type { UpdatePreferences } from './hooks';
import { useTexts } from './i18n';
import { bridgeState, type LocalTools, type LocalToolsState } from './local-tools';
import { providerStatus } from './provider-status';

export function ProvidersTab({
  preferences,
  onChange,
  api,
  connections,
  local,
  tools,
  showLocal
}: {
  preferences: UserPreferences;
  onChange: UpdatePreferences;
  api: ApiConnectionsState;
  connections: ApiConnections;
  local: LocalToolsState;
  tools: LocalTools;
  /** Bring the local tools into view, for someone who was setting them up. */
  showLocal: boolean;
}) {
  const { t, format } = useTexts();
  const { defaultProvider, selectedModels } = preferences;
  const statusOf = (provider: ProviderType) => providerStatus(provider, api, local);
  const makeDefault = (provider: ProviderType) => onChange({ defaultProvider: provider });

  const localRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!showLocal) return;
    localRef.current?.scrollIntoView({ block: 'start' });
    localRef.current?.focus({ preventScroll: true });
  }, [showLocal]);

  return (
    <>
      <DefaultNotice provider={defaultProvider} statusOf={statusOf} onUse={makeDefault} />

      <section aria-labelledby="local-tools">
        <SectionHeading
          id="local-tools"
          headingRef={localRef}
          title={t.options.localTitle}
          description={t.options.localText}
        />
        <Card>
          {bridgeState(local) === 'ready' ? (
            <ul className="divide-y divide-slate-200 dark:divide-slate-700/70">
              {LOCAL_PROVIDER_IDS.map((tool) => {
                const version = local.status?.engines[tool]?.version;
                return (
                  <ProviderRow
                    key={tool}
                    provider={tool}
                    status={statusOf(tool)}
                    detail={version && format(t.options.versionShort, { version })}
                    isDefault={defaultProvider === tool}
                    attention={defaultProvider === tool}
                    onMakeDefault={() => makeDefault(tool)}
                  >
                    <LocalProviderDetail
                      tool={tool}
                      model={selectedModels[tool] ?? ''}
                      state={local}
                      tools={tools}
                    />
                  </ProviderRow>
                );
              })}
            </ul>
          ) : (
            <div className="space-y-4 p-4 sm:p-5">
              <ul className="flex flex-wrap gap-x-5 gap-y-2">
                {LOCAL_PROVIDER_IDS.map((tool) => (
                  <li
                    key={tool}
                    className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100"
                  >
                    <ProviderTile provider={tool} className="h-7 w-7" />
                    {LOCAL_PROVIDERS[tool].displayName}
                  </li>
                ))}
              </ul>
              <BridgePanel state={local} tools={tools} place="settings" />
            </div>
          )}
          <BridgeInfo state={local} tools={tools} />
        </Card>
      </section>

      <section aria-labelledby="api-keys">
        <SectionHeading
          id="api-keys"
          title={t.options.apiTitle}
          description={t.options.apiText}
        />
        <Card>
          <ul className="divide-y divide-slate-200 dark:divide-slate-700/70">
            {API_PROVIDER_IDS.map((provider) => {
              const connection = api.providers[provider];
              const label = connection.models.find((item) => item.value === connection.model)?.label;
              const status = statusOf(provider);
              return (
                <ProviderRow
                  key={provider}
                  provider={provider}
                  status={status}
                  detail={connection.key ? label || connection.model || undefined : undefined}
                  isDefault={defaultProvider === provider}
                  attention={
                    defaultProvider === provider ||
                    status.state === 'problem' ||
                    Boolean(connection.switchedFrom)
                  }
                  onMakeDefault={() => makeDefault(provider)}
                >
                  <KeyField
                    provider={provider}
                    connection={connection}
                    onChange={(value) => connections.setKey(provider, value)}
                    onRetry={() => connections.recheck(provider)}
                  />
                  {connection.keyStatus === 'valid' && (
                    <ApiModel
                      provider={provider}
                      connection={connection}
                      connections={connections}
                    />
                  )}
                </ProviderRow>
              );
            })}
          </ul>
        </Card>
      </section>
    </>
  );
}

function SectionHeading({
  id,
  title,
  description,
  headingRef
}: {
  id: string;
  title: string;
  description: ReactNode;
  headingRef?: React.Ref<HTMLHeadingElement>;
}) {
  return (
    <div className="mb-3">
      <h2
        id={id}
        ref={headingRef}
        tabIndex={-1}
        className="heading-target scroll-mt-32 text-lg font-semibold text-slate-900 dark:text-slate-50"
      >
        {title}
      </h2>
      <p className="mt-0.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}
