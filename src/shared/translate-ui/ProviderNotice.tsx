import { PROVIDERS, isLocalProvider } from '../constants';
import { describeError, errorAction, interpolate } from '../i18n';
import { Button } from '../ui';
import { Notice } from './Notice';
import { openSettings, settingsSectionFor } from './open-settings';
import type { Translator } from './useTranslator';

/**
 * The one message about the provider: the failure of the last translation, or
 * else what keeps the selected provider from working. Never both.
 */
export function ProviderNotice({ id, translator }: { id: string; translator: Translator }) {
  const { state, settings, provider, readiness } = translator;
  const { t, language } = settings;

  const retry = () => {
    // This button is about to disappear and would take the focus with it.
    translator.inputRef.current?.focus();
    translator.translate();
  };

  if (state.phase === 'failed') {
    const action = errorAction(state.code);
    return (
      <Notice
        id={id}
        tone="danger"
        {...describeError(language, state.code, state.provider)}
        detail={state.detail}
        t={t}
        action={
          action === 'retry' ? (
            <Button size="sm" onClick={retry}>
              {t.translator.retry}
            </Button>
          ) : action === 'settings' ? (
            <Button size="sm" onClick={() => openSettings(settingsSectionFor(state.provider))}>
              {t.translator.openSettings}
            </Button>
          ) : undefined
        }
      />
    );
  }

  if (readiness.ready || !readiness.reason || state.phase === 'running') return null;

  if (settings.checkingLocal && isLocalProvider(provider)) {
    return (
      <p id={id} role="status" className="px-1 text-xs text-slate-600 dark:text-slate-400">
        {interpolate(t.translator.checking, { provider: PROVIDERS[provider].displayName })}
      </p>
    );
  }

  const canRecheck = isLocalProvider(provider) && readiness.reason !== 'bridge-permission';
  return (
    <Notice
      id={id}
      tone="warning"
      {...describeError(language, readiness.reason, provider)}
      t={t}
      action={
        <>
          <Button size="sm" onClick={() => openSettings(settingsSectionFor(provider))}>
            {t.translator.openSettings}
          </Button>
          {canRecheck && (
            <Button size="sm" variant="ghost" onClick={() => void settings.checkLocal(true)}>
              {t.translator.checkAgain}
            </Button>
          )}
        </>
      }
    />
  );
}
