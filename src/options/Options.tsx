import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { storage, supportsSidePanel, supportsSidebarAction } from '@/shared/browser-api';
import {
  COMMON_LANGUAGES,
  DEFAULT_PREFERENCES,
  PROVIDERS,
  PROVIDER_IDS,
  STORAGE_KEYS
} from '@/shared/constants';
import { useTheme } from '@/shared/useTheme';
import { useLanguage } from '@/shared/useLanguage';
import { languageNames, type LanguageCode, type TranslationKeys } from '@/shared/i18n';
import { reportError } from '@/shared/logger';
import { cn } from '@/shared/cn';
import {
  AlertIcon,
  CheckCircleIcon,
  CoffeeIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  GitHubIcon,
  KeyIcon,
  ProviderLogo,
  RefreshIcon,
  SearchIcon,
  ShieldIcon,
  SlidersIcon,
  SparkleIcon,
  SpinnerIcon
} from '@/shared/icons';
import {
  Badge,
  Button,
  Callout,
  Card,
  CardHeader,
  Field,
  IconButton,
  Modal,
  Select,
  TextInput,
  Toggle
} from '@/shared/ui';
import { isProviderReady, useProviderSetup, type ProviderState } from './useProviderSetup';
import type { ModelSelectionMode, ProviderType, UserPreferences } from '@/shared/types';

type Tab = 'providers' | 'preferences';

type FormatMessage = (template: string, params?: Record<string, string | number>) => string;

/** Above this many models a plain <select> becomes unusable. */
const MODEL_FILTER_THRESHOLD = 12;

/**
 * Where the browser lets the user rebind extension shortcuts. Each engine uses
 * its own scheme, and Edge refuses to open the `chrome://` spelling.
 */
function shortcutsUrl(): string {
  const agent = navigator.userAgent;
  if (agent.includes('Edg/')) return 'edge://extensions/shortcuts';
  if (agent.includes('Firefox/')) return 'about:addons';
  return 'chrome://extensions/shortcuts';
}

const SHORTCUTS_URL = shortcutsUrl();

export default function Options() {
  const [tab, setTab] = useState<Tab>('providers');
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  /**
   * Decided once, when settings first load. It must not track `anyConfigured`,
   * or typing the very first character of a key would close the wizard the user
   * is standing in. `null` means "not decided yet".
   */
  const [wizardActive, setWizardActive] = useState<boolean | null>(null);

  const { isDark, setTheme } = useTheme();
  const { t, setLanguage, formatMessage } = useLanguage();

  const preferencesRef = useRef(preferences);
  useEffect(() => {
    preferencesRef.current = preferences;
  }, [preferences]);

  /** Every change persists immediately — there is no Save button to forget. */
  const updatePreference = useCallback(
    <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => {
      setPreferences((current) => {
        const next = { ...current, [key]: value };
        void storage
          .get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES])
          .then((data) =>
            storage.set({
              [STORAGE_KEYS.PREFERENCES]: {
                ...DEFAULT_PREFERENCES,
                ...(data.preferences ?? {}),
                ...next
              }
            })
          )
          .catch((error: unknown) => reportError('save preference', error));
        return next;
      });
    },
    []
  );

  /**
   * The first provider that proves itself becomes the default, and so does a
   * later one if the current default never got working. Otherwise a user who
   * connects a provider but never visits Preferences ends up with a default
   * that cannot translate.
   */
  const handleProviderReady = useCallback(
    (provider: ProviderType) => {
      const current = preferencesRef.current.defaultProvider;
      if (current === provider) return;
      if (!setupRef.current) return;
      const currentState = setupRef.current.states[current];
      if (currentState && isProviderReady(currentState)) return;
      updatePreference('defaultProvider', provider);
    },
    [updatePreference]
  );

  const setup = useProviderSetup(preferences.defaultTargetLang, handleProviderReady);
  const setupRef = useRef(setup);
  useEffect(() => {
    setupRef.current = setup;
  }, [setup]);

  useEffect(() => {
    let cancelled = false;
    void storage
      .get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES])
      .then((data) => {
        if (cancelled) return;
        setPreferences({ ...DEFAULT_PREFERENCES, ...(data.preferences ?? {}) });
      })
      .catch((error: unknown) => reportError('load preferences', error))
      .finally(() => {
        if (!cancelled) setPrefsLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (wizardActive === null && prefsLoaded && setup.loaded) {
      setWizardActive(!setup.anyConfigured);
    }
  }, [wizardActive, prefsLoaded, setup.loaded, setup.anyConfigured]);

  const hasPanelSurface = supportsSidePanel() || supportsSidebarAction();

  if (!prefsLoaded || !setup.loaded || wizardActive === null) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <span className="h-9 w-9 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600 dark:border-slate-700 dark:border-t-brand-400" />
      </div>
    );
  }

  if (wizardActive) {
    return (
      <SetupWizard
        t={t}
        formatMessage={formatMessage}
        setup={setup}
        targetLang={preferences.defaultTargetLang}
        onTargetLang={(code) => updatePreference('defaultTargetLang', code)}
        onFinish={() => setWizardActive(false)}
        onSkip={() => setWizardActive(false)}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-900/85">
        <div className="mx-auto w-full max-w-4xl px-5">
          <div className="flex items-center gap-3.5 py-4">
            <img
              src={
                isDark
                  ? '/icons/polyglot_web_translator_logo_dark_theme.png'
                  : '/icons/polyglot_web_translator_logo_white_theme.png'
              }
              alt=""
              className="h-10 w-10 shrink-0 rounded-xl"
            />
            <div className="min-w-0 flex-1">
              <h1 className="text-lg font-semibold text-slate-900 dark:text-slate-50">
                Polyglot · {t.options.title}
              </h1>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                {t.options.subtitle}
              </p>
            </div>
            <span className="hidden shrink-0 items-center gap-1.5 text-xs text-slate-400 sm:flex dark:text-slate-500">
              <CheckCircleIcon className="h-4 w-4 text-emerald-500" />
              {t.options.savedAutomatically}
            </span>
          </div>

          <nav className="-mb-px flex gap-6" aria-label={t.options.title}>
            <TabLink active={tab === 'providers'} onClick={() => setTab('providers')}>
              <KeyIcon className="h-4 w-4" />
              {t.options.tabProviders}
            </TabLink>
            <TabLink active={tab === 'preferences'} onClick={() => setTab('preferences')}>
              <SlidersIcon className="h-4 w-4" />
              {t.options.tabPreferences}
            </TabLink>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-5 px-5 py-6">
        {tab === 'providers' ? (
          <>
            <Callout tone="info" icon={<ShieldIcon className="h-5 w-5" />}>
              {t.options.apiKeyInfo}
            </Callout>

            {PROVIDER_IDS.map((provider) => (
              <ProviderCard
                key={provider}
                provider={provider}
                state={setup.states[provider]}
                isDefault={preferences.defaultProvider === provider}
                t={t}
                formatMessage={formatMessage}
                onKeyChange={(value) => setup.setKey(provider, value)}
                onModelChange={(value) => setup.setModel(provider, value)}
                onModeChange={(mode) => setup.setMode(provider, mode)}
                onRefresh={() => setup.refresh(provider)}
                onRetryModel={() => setup.retryModel(provider)}
                onMakeDefault={() => updatePreference('defaultProvider', provider)}
              />
            ))}
          </>
        ) : (
          <>
            <Card>
              <CardHeader
                title={t.options.translationSettings}
                description={t.options.translationSettingsDesc}
                icon={<SparkleIcon className="h-5 w-5 text-brand-500" />}
              />
              <div className="space-y-5 p-5">
                <Field label={t.options.defaultProvider} hint={t.options.defaultExplainer}>
                  <Select
                    value={preferences.defaultProvider}
                    onChange={(event) =>
                      updatePreference('defaultProvider', event.target.value as ProviderType)
                    }
                  >
                    {PROVIDER_IDS.map((provider) => (
                      <option key={provider} value={provider}>
                        {t.providers[provider]}
                        {isProviderReady(setup.states[provider]) ? '' : ` — ${t.options.statusProblem}`}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field label={t.options.defaultTargetLang}>
                  <Select
                    value={preferences.defaultTargetLang}
                    onChange={(event) => updatePreference('defaultTargetLang', event.target.value)}
                  >
                    {COMMON_LANGUAGES.map((language) => (
                      <option key={language.code} value={language.code}>
                        {t.languages[language.code] ?? language.name}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Toggle
                  checked={preferences.autoDetectLanguage}
                  onChange={(value) => updatePreference('autoDetectLanguage', value)}
                  label={t.options.autoDetectLang}
                  description={t.options.autoDetectLangDesc}
                />
              </div>
            </Card>

            <Card>
              <CardHeader
                title={t.options.interfaceSettings}
                description={t.options.interfaceSettingsDesc}
                icon={<SlidersIcon className="h-5 w-5 text-brand-500" />}
              />
              <div className="space-y-5 p-5">
                <Field label={t.options.theme} hint={t.options.themeHint}>
                  <SegmentedControl
                    value={preferences.theme}
                    onChange={(value) => {
                      const theme = value as UserPreferences['theme'];
                      updatePreference('theme', theme);
                      void setTheme(theme);
                    }}
                    options={[
                      { value: 'auto', label: t.options.themeAuto },
                      { value: 'light', label: t.options.themeLight },
                      { value: 'dark', label: t.options.themeDark }
                    ]}
                  />
                </Field>

                <Field label={t.options.language} hint={t.options.languageHint}>
                  <Select
                    value={preferences.language}
                    onChange={(event) => {
                      const next = event.target.value as LanguageCode;
                      updatePreference('language', next);
                      void setLanguage(next);
                    }}
                  >
                    {Object.entries(languageNames).map(([code, name]) => (
                      <option key={code} value={code}>
                        {name}
                      </option>
                    ))}
                  </Select>
                </Field>

                <Field
                  label={t.options.displayMode}
                  hint={hasPanelSurface ? t.options.displayModeHint : t.options.displayModeUnsupported}
                >
                  <Select
                    value={preferences.displayMode}
                    disabled={!hasPanelSurface}
                    onChange={(event) =>
                      updatePreference(
                        'displayMode',
                        event.target.value as UserPreferences['displayMode']
                      )
                    }
                  >
                    <option value="popup">{t.options.displayPopup}</option>
                    <option value="sidepanel">{t.options.displaySidepanel}</option>
                    <option value="both">{t.options.displayBoth}</option>
                  </Select>
                </Field>
              </div>
            </Card>

            <Card>
              <CardHeader
                title={t.options.triggers}
                description={t.options.triggersDesc}
                icon={<KeyIcon className="h-5 w-5 text-brand-500" />}
              />
              <div className="space-y-5 p-5">
                <Toggle
                  checked={preferences.enableFloatingButton}
                  onChange={(value) => updatePreference('enableFloatingButton', value)}
                  label={t.options.floatingButton}
                  description={t.options.floatingButtonDesc}
                />
                <Toggle
                  checked={preferences.enableContextMenu}
                  onChange={(value) => updatePreference('enableContextMenu', value)}
                  label={t.options.contextMenu}
                  description={t.options.contextMenuDesc}
                />

                <div className="flex items-start justify-between gap-4 rounded-lg bg-slate-50 p-3.5 dark:bg-slate-800/50">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      {t.options.keyboardShortcut}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {t.options.keyboardShortcutDesc.replace('{url}', SHORTCUTS_URL)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    className="shrink-0"
                    onClick={() => void chrome.tabs.create({ url: SHORTCUTS_URL })}
                  >
                    <ExternalLinkIcon className="h-3.5 w-3.5" />
                    {t.options.changeShortcut}
                  </Button>
                </div>
              </div>
            </Card>
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex w-full max-w-4xl flex-col items-center justify-between gap-3 px-5 py-4 sm:flex-row">
          <span className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <ShieldIcon className="h-4 w-4 text-emerald-500" />
            {t.footer.localSecure}
          </span>

          <div className="flex items-center gap-1">
            <FooterLink href="https://github.com/FurkanSahinnn/polyglot-web-translator-extension">
              <GitHubIcon className="h-4 w-4" />
              {t.footer.github}
            </FooterLink>
            <FooterLink href="https://buymeacoffee.com/furkansahinnn">
              <CoffeeIcon className="h-4 w-4 text-amber-500" />
              {t.footer.coffee}
            </FooterLink>
            <button
              type="button"
              onClick={() => setShowPrivacy(true)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <ShieldIcon className="h-4 w-4" />
              {t.footer.privacyTerms}
            </button>
          </div>
        </div>
      </footer>

      <PrivacyModal open={showPrivacy} onClose={() => setShowPrivacy(false)} t={t} />
    </div>
  );
}

/* ========================================================================== */
/* Provider card                                                              */
/* ========================================================================== */

/**
 * The provider's own mark on its own colour.
 *
 * Monochrome-on-brand rather than the full-colour logos: OpenAI's mark is
 * black and would vanish against a dark card, and four differently-treated
 * logos in one list read as clip art rather than a set.
 */
function ProviderAvatar({ provider, className }: { provider: ProviderType; className?: string }) {
  return (
    <span
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white',
        className
      )}
      style={{ backgroundColor: PROVIDERS[provider].accent }}
      aria-hidden="true"
    >
      <ProviderLogo provider={provider} className="h-[18px] w-[18px]" />
    </span>
  );
}

function statusBadge(state: ProviderState, t: TranslationKeys) {
  if (state.keyStatus === 'empty') {
    return <Badge tone="neutral">{t.options.statusNeedsKey}</Badge>;
  }
  if (state.keyStatus === 'checking' || state.modelStatus === 'checking' || state.modelsLoading) {
    return (
      <Badge tone="neutral">
        <SpinnerIcon className="h-3 w-3" />
        {t.options.statusChecking}
      </Badge>
    );
  }
  if (isProviderReady(state)) {
    return (
      <Badge tone="success">
        <CheckCircleIcon className="h-3 w-3" />
        {t.options.statusConnected}
      </Badge>
    );
  }
  return (
    <Badge tone="danger">
      <AlertIcon className="h-3 w-3" />
      {t.options.statusProblem}
    </Badge>
  );
}

function ProviderCard({
  provider,
  state,
  isDefault,
  t,
  formatMessage,
  onKeyChange,
  onModelChange,
  onModeChange,
  onRefresh,
  onRetryModel,
  onMakeDefault
}: {
  provider: ProviderType;
  state: ProviderState;
  isDefault: boolean;
  t: TranslationKeys;
  formatMessage: FormatMessage;
  onKeyChange: (value: string) => void;
  onModelChange: (value: string) => void;
  onModeChange: (mode: ModelSelectionMode) => void;
  onRefresh: () => void;
  onRetryModel: () => void;
  onMakeDefault: () => void;
}) {
  const config = PROVIDERS[provider];
  const [revealed, setRevealed] = useState(false);

  const ready = isProviderReady(state);

  return (
    <Card>
      <CardHeader
        title={config.displayName}
        icon={<ProviderAvatar provider={provider} className="mt-0.5" />}
        action={
          <div className="flex items-center gap-2">
            {isDefault ? (
              <Badge tone="brand">{t.options.defaultBadge}</Badge>
            ) : (
              ready && (
                <Button size="sm" variant="ghost" onClick={onMakeDefault}>
                  {t.options.useAsDefault}
                </Button>
              )
            )}
            {statusBadge(state, t)}
          </div>
        }
      />

      <div className="space-y-5 p-5">
        <Field
          label={t.options.apiKey}
          error={state.keyStatus === 'invalid' ? state.keyError : undefined}
          hint={
            state.keyStatus === 'checking'
              ? t.options.keyChecking
              : state.keyStatus === 'valid'
                ? t.options.keyWorks
                : t.options.apiKeyValidation
          }
          action={
            <a
              href={config.consoleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
            >
              {t.options.getApiKey}
              <ExternalLinkIcon className="h-3 w-3" />
            </a>
          }
        >
          <div className="relative">
            <TextInput
              type={revealed ? 'text' : 'password'}
              value={state.key}
              invalid={state.keyStatus === 'invalid'}
              spellCheck={false}
              autoComplete="off"
              placeholder={`${t.options.apiKeyPlaceholder.replace('{provider}', config.displayName)} (${config.keyHint})`}
              onChange={(event) => onKeyChange(event.target.value)}
              className="pr-20 font-mono text-xs"
            />
            <span className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {state.keyStatus === 'checking' && (
                <SpinnerIcon className="h-4 w-4 text-slate-400" />
              )}
              {state.keyStatus === 'valid' && (
                <CheckCircleIcon className="h-4 w-4 text-emerald-500" />
              )}
              {state.keyStatus === 'invalid' && <AlertIcon className="h-4 w-4 text-red-500" />}
              {state.key && (
                <IconButton
                  label={revealed ? t.options.hideKey : t.options.showKey}
                  onClick={() => setRevealed((value) => !value)}
                  className="h-7 w-7"
                >
                  {revealed ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                </IconButton>
              )}
            </span>
          </div>
        </Field>

        {state.keyStatus === 'valid' && (
          <Field
            label={t.options.modelLabel}
            error={state.modelsError}
            hint={
              state.model && state.model === state.recommended && state.modelStatus === 'valid'
                ? t.options.recommendedPicked
                : undefined
            }
            action={
              <Button
                size="sm"
                variant="ghost"
                onClick={onRefresh}
                loading={state.modelsLoading}
                disabled={state.modelsLoading}
              >
                {!state.modelsLoading && <RefreshIcon className="h-3.5 w-3.5" />}
                {state.modelsLoading ? t.options.refreshingModels : t.options.refreshModels}
              </Button>
            }
          >
            <ModelPicker
              state={state}
              t={t}
              formatMessage={formatMessage}
              onModelChange={onModelChange}
              onModeChange={onModeChange}
              onRetry={onRetryModel}
            />
          </Field>
        )}
      </div>
    </Card>
  );
}

/**
 * Model dropdown plus the live verdict on whatever is selected.
 *
 * Shared with the first-run wizard: the auto-pick can fail there just as easily
 * as here, and a wizard with no way to choose another model is a dead end.
 */
function ModelPicker({
  state,
  t,
  formatMessage,
  onModelChange,
  onModeChange,
  onRetry
}: {
  state: ProviderState;
  t: TranslationKeys;
  formatMessage: FormatMessage;
  onModelChange: (value: string) => void;
  onModeChange: (mode: ModelSelectionMode) => void;
  onRetry: () => void;
}) {
  const [filter, setFilter] = useState('');

  const visibleModels = useMemo(() => {
    const query = filter.trim().toLowerCase();
    if (!query) return state.models;
    return state.models.filter(
      (model) =>
        model.label.toLowerCase().includes(query) || model.value.toLowerCase().includes(query)
    );
  }, [state.models, filter]);

  // A filtered-out selection must stay in the list, otherwise the <select>
  // silently jumps to another model.
  const optionList = useMemo(() => {
    if (!state.model || visibleModels.some((model) => model.value === state.model)) {
      return visibleModels;
    }
    const selected = state.models.find((model) => model.value === state.model);
    return selected ? [selected, ...visibleModels] : visibleModels;
  }, [visibleModels, state.models, state.model]);

  return (
    <div className="space-y-2">
      <SegmentedControl
        value={state.mode}
        onChange={(value) => onModeChange(value as ModelSelectionMode)}
        size="sm"
        options={[
          { value: 'auto', label: t.options.modeAuto },
          { value: 'manual', label: t.options.modeManual }
        ]}
      />
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {state.mode === 'auto' ? t.options.modeAutoHint : t.options.modeManualHint}
      </p>

      {state.switchedFrom && (
        <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
          <AlertIcon className="mt-px h-3.5 w-3.5 shrink-0" />
          <span className="break-anywhere">
            {formatMessage(t.options.modelSwitched, { from: state.switchedFrom })}
          </span>
        </p>
      )}

      {state.models.length > MODEL_FILTER_THRESHOLD && (
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <TextInput
            type="search"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={t.options.modelSearchPlaceholder}
            className="h-9 py-0 pl-9 text-xs"
          />
        </div>
      )}

      <Select
        value={state.model}
        disabled={state.modelsLoading || state.models.length === 0}
        invalid={state.modelStatus === 'invalid'}
        onChange={(event) => onModelChange(event.target.value)}
      >
        {state.models.length === 0 ? (
          <option value="">{t.options.noModelsAvailable}</option>
        ) : (
          <>
            {!state.model && <option value="">{t.options.selectModel}</option>}
            {optionList.map((model) => (
              <option key={model.value} value={model.value}>
                {model.label}
                {model.value === state.recommended ? ` — ${t.options.recommendedTag}` : ''}
              </option>
            ))}
          </>
        )}
      </Select>

      <ModelStatus state={state} t={t} formatMessage={formatMessage} onRetry={onRetry} />
    </div>
  );
}

/** Live verdict on the selected model: spinner, green tick, or the reason why not. */
function ModelStatus({
  state,
  t,
  formatMessage,
  onRetry
}: {
  state: ProviderState;
  t: TranslationKeys;
  formatMessage: FormatMessage;
  onRetry: () => void;
}) {
  if (state.modelStatus === 'checking') {
    return (
      <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <SpinnerIcon className="h-3.5 w-3.5" />
        {state.trying
          ? formatMessage(t.options.modelTrying, { model: state.trying })
          : t.options.modelChecking}
      </p>
    );
  }

  if (state.modelStatus === 'valid') {
    return (
      <div className="flex items-start gap-2 rounded-lg bg-emerald-50 px-3 py-2 dark:bg-emerald-500/10">
        <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
        <div className="min-w-0 text-xs">
          <p className="font-medium text-emerald-800 dark:text-emerald-300">
            {t.options.modelWorks}
          </p>
          {state.sample && (
            <p className="break-anywhere mt-0.5 text-emerald-700/80 dark:text-emerald-400/80">
              {t.options.sampleLabel}: “{state.sample}”
            </p>
          )}
        </div>
      </div>
    );
  }

  if (state.modelStatus === 'invalid') {
    return (
      <div className="flex items-start gap-2 rounded-lg bg-red-50 px-3 py-2 dark:bg-red-500/10">
        <AlertIcon className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
        <div className="min-w-0 flex-1 text-xs">
          <p className="font-medium text-red-800 dark:text-red-300">{t.options.modelFailed}</p>
          {state.modelError && (
            <p className="break-anywhere mt-0.5 text-red-700/80 dark:text-red-400/80">
              {state.modelError}
            </p>
          )}
          {state.autoTried ? (
            <p className="mt-0.5 text-red-700/80 dark:text-red-400/80">
              {formatMessage(t.options.autoTried, { count: state.autoTried })}
            </p>
          ) : null}
          <p className="mt-1 text-red-700/80 dark:text-red-400/80">{t.options.chooseAnotherModel}</p>
        </div>
        <Button size="sm" variant="ghost" className="shrink-0" onClick={onRetry}>
          {t.options.retryCheck}
        </Button>
      </div>
    );
  }

  return null;
}

/* ========================================================================== */
/* First-run wizard                                                           */
/* ========================================================================== */

function SetupWizard({
  t,
  formatMessage,
  setup,
  targetLang,
  onTargetLang,
  onFinish,
  onSkip
}: {
  t: TranslationKeys;
  formatMessage: FormatMessage;
  setup: ReturnType<typeof useProviderSetup>;
  targetLang: string;
  onTargetLang: (code: string) => void;
  onFinish: () => void;
  onSkip: () => void;
}) {
  const [chosen, setChosen] = useState<ProviderType | null>(null);
  /**
   * The language has a stored value from the very first render, so wanting it
   * confirmed has to be tracked separately from wanting it changed.
   *
   * It is asked before the key on purpose: the model check translates a real
   * sentence, and running that after the answer is known means the proof shown
   * at the end is in the language the user actually reads.
   */
  const [langPicked, setLangPicked] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const state = chosen ? setup.states[chosen] : null;
  const done = Boolean(state && isProviderReady(state));
  const step = done ? 4 : !chosen ? 1 : !langPicked ? 2 : 3;

  const restart = () => {
    setChosen(null);
    setLangPicked(false);
  };

  const targetLanguage = COMMON_LANGUAGES.find((language) => language.code === targetLang);
  const targetLanguageLabel = targetLanguage
    ? (t.languages[targetLanguage.code] ?? targetLanguage.name)
    : targetLang;

  const steps = [t.setup.stepProvider, t.setup.stepLanguage, t.setup.stepKey, t.setup.stepReady];

  return (
    <div className="flex min-h-screen flex-col items-center bg-slate-50 px-5 py-10 dark:bg-slate-950">
      <div className="w-full max-w-xl">
        <div className="mb-7 text-center">
          <div className="brand-gradient mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-white">
            <SparkleIcon className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-50">
            {t.setup.title}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{t.setup.subtitle}</p>
        </div>

        <ol className="mb-6 flex flex-wrap items-center justify-center gap-y-2 text-xs">
          {steps.map((label, index) => (
            <li key={label} className="flex items-center gap-2">
              <span
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold',
                  step > index + 1
                    ? 'bg-emerald-500 text-white'
                    : step === index + 1
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-200 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                )}
              >
                {step > index + 1 ? '✓' : index + 1}
              </span>
              <span
                className={cn(
                  step === index + 1
                    ? 'font-medium text-slate-800 dark:text-slate-200'
                    : 'text-slate-400 dark:text-slate-500'
                )}
              >
                {label}
              </span>
              {index < steps.length - 1 && (
                <span className="mx-1.5 h-px w-4 bg-slate-200 dark:bg-slate-700" />
              )}
            </li>
          ))}
        </ol>

        <Card>
          {step === 1 && (
            <div className="p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.setup.providerQuestion}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t.setup.providerHint}
              </p>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {PROVIDER_IDS.map((provider) => {
                  const config = PROVIDERS[provider];
                  return (
                    <button
                      key={provider}
                      type="button"
                      onClick={() => setChosen(provider)}
                      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-brand-400 hover:shadow-card-hover dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-brand-500"
                    >
                      <ProviderAvatar provider={provider} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {config.displayName}
                        </span>
                        {config.freeTier && (
                          <span className="text-[11px] text-emerald-600 dark:text-emerald-400">
                            {t.setup.providerFree}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.setup.languageQuestion}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t.setup.languageHint}
              </p>

              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {COMMON_LANGUAGES.map((language) => {
                  const active = language.code === targetLang;
                  return (
                    <button
                      key={language.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        onTargetLang(language.code);
                        setLangPicked(true);
                      }}
                      className={cn(
                        'flex items-center gap-2 rounded-lg border p-2.5 text-left transition',
                        active
                          ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10'
                          : 'border-slate-200 bg-white hover:border-brand-400 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-brand-500'
                      )}
                    >
                      <span aria-hidden="true" className="text-base leading-none">
                        {language.flag}
                      </span>
                      <span
                        className={cn(
                          'min-w-0 truncate text-xs font-medium',
                          active
                            ? 'text-brand-700 dark:text-brand-300'
                            : 'text-slate-800 dark:text-slate-200'
                        )}
                      >
                        {t.languages[language.code] ?? language.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex justify-end">
                <Button size="sm" variant="ghost" onClick={restart}>
                  {t.setup.changeProvider}
                </Button>
              </div>
            </div>
          )}

          {step === 3 && chosen && state && (
            <div className="p-5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {formatMessage(t.setup.keyQuestion, { provider: PROVIDERS[chosen].displayName })}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {t.setup.keyHint}
              </p>

              <div className="relative mt-4">
                <TextInput
                  autoFocus
                  type={revealed ? 'text' : 'password'}
                  value={state.key}
                  invalid={state.keyStatus === 'invalid'}
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={PROVIDERS[chosen].keyHint}
                  onChange={(event) => setup.setKey(chosen, event.target.value)}
                  className="pr-16 font-mono text-xs"
                />
                <span className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
                  {state.keyStatus === 'checking' && <SpinnerIcon className="h-4 w-4 text-slate-400" />}
                  {state.keyStatus === 'valid' && (
                    <CheckCircleIcon className="h-4 w-4 text-emerald-500" />
                  )}
                  {state.keyStatus === 'invalid' && <AlertIcon className="h-4 w-4 text-red-500" />}
                  {state.key && (
                    <IconButton
                      label={revealed ? t.options.hideKey : t.options.showKey}
                      onClick={() => setRevealed((value) => !value)}
                      className="h-7 w-7"
                    >
                      {revealed ? (
                        <EyeOffIcon className="h-4 w-4" />
                      ) : (
                        <EyeIcon className="h-4 w-4" />
                      )}
                    </IconButton>
                  )}
                </span>
              </div>

              <div className="mt-3 space-y-2 text-xs">
                {state.keyStatus === 'checking' && (
                  <p className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <SpinnerIcon className="h-3.5 w-3.5" />
                    {t.setup.keyChecking}
                  </p>
                )}
                {state.keyStatus === 'invalid' && (
                  <Callout tone="danger" icon={<AlertIcon className="h-4 w-4" />} title={t.setup.keyBad}>
                    {state.keyError}
                  </Callout>
                )}
                {state.keyStatus === 'valid' && state.modelsLoading && (
                  <p className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                    <SpinnerIcon className="h-3.5 w-3.5" />
                    {t.setup.modelPicking}
                  </p>
                )}
                {state.keyStatus === 'valid' && state.modelsError && (
                  <Callout tone="danger" icon={<AlertIcon className="h-4 w-4" />}>
                    {state.modelsError}
                  </Callout>
                )}
              </div>

              {/* The auto-pick can be refused — retired model, no quota on this
                  plan — so the list has to be reachable without leaving setup. */}
              {state.keyStatus === 'valid' && !state.modelsLoading && state.models.length > 0 && (
                <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-700">
                  <p className="mb-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                    {t.options.modelLabel}
                  </p>
                  <ModelPicker
                    state={state}
                    t={t}
                    formatMessage={formatMessage}
                    onModelChange={(value) => setup.setModel(chosen, value)}
                    onModeChange={(mode) => setup.setMode(chosen, mode)}
                    onRetry={() => setup.retryModel(chosen)}
                  />
                </div>
              )}

              <div className="mt-5 flex items-center justify-between">
                <a
                  href={PROVIDERS[chosen].consoleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                >
                  {t.setup.keyGet}
                  <ExternalLinkIcon className="h-3 w-3" />
                </a>
                <Button size="sm" variant="ghost" onClick={restart}>
                  {t.setup.startOver}
                </Button>
              </div>
            </div>
          )}

          {step === 4 && chosen && state && (
            <div className="p-5 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-500 dark:bg-emerald-500/10">
                <CheckCircleIcon className="h-7 w-7" />
              </div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.setup.readyTitle}
              </h2>
              <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {formatMessage(t.setup.readyDesc, {
                  provider: PROVIDERS[chosen].displayName,
                  model: state.model,
                  language: targetLanguageLabel
                })}
              </p>

              {state.sample && (
                <div className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-left dark:bg-slate-800/60">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {t.setup.readySample}
                  </p>
                  <p className="break-anywhere mt-1 text-sm text-slate-700 dark:text-slate-200">
                    “{state.sample}”
                  </p>
                </div>
              )}

              <Button variant="primary" size="lg" fullWidth className="mt-5" onClick={onFinish}>
                {t.setup.finish}
              </Button>
            </div>
          )}
        </Card>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={onSkip}
            className="text-xs text-slate-400 hover:text-slate-600 hover:underline dark:hover:text-slate-300"
          >
            {t.setup.skip}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ========================================================================== */
/* Small pieces                                                               */
/* ========================================================================== */

function TabLink({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex items-center gap-2 border-b-2 pb-3 pt-1 text-sm font-medium transition-colors',
        active
          ? 'border-brand-600 text-brand-700 dark:border-brand-400 dark:text-brand-300'
          : 'border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
      )}
    >
      {children}
    </button>
  );
}

function SegmentedControl({
  value,
  onChange,
  options,
  size = 'md'
}: {
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  /** `sm` shrinks to its content, for use inside a field rather than as one. */
  size?: 'sm' | 'md';
}) {
  const small = size === 'sm';

  return (
    <div
      role="radiogroup"
      className={cn(
        'inline-flex rounded-lg border border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800',
        small ? 'p-0.5' : 'w-full p-1'
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-md font-medium transition',
            small ? 'px-2.5 py-1 text-xs' : 'flex-1 px-3 py-1.5 text-sm',
            value === option.value
              ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
              : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
    >
      {children}
    </a>
  );
}

function PrivacyModal({
  open,
  onClose,
  t
}: {
  open: boolean;
  onClose: () => void;
  t: TranslationKeys;
}) {
  const sections: Array<{ tone: string; title: string; body: string }> = [
    { tone: 'success', title: t.footer.zeroDataTitle, body: t.footer.zeroDataDesc },
    { tone: 'info', title: t.footer.localStorageTitle, body: t.footer.localStorageDesc },
    { tone: 'brand', title: t.footer.directCommTitle, body: t.footer.directCommDesc },
    { tone: 'warning', title: t.footer.byokTitle, body: t.footer.byokDesc },
    { tone: 'danger', title: t.footer.noLiabilityTitle, body: t.footer.noLiabilityDesc },
    { tone: 'neutral', title: t.footer.licenseTitle, body: t.footer.licenseDesc }
  ];

  const toneClasses: Record<string, string> = {
    success: 'border-emerald-200 bg-emerald-50 dark:border-emerald-500/25 dark:bg-emerald-500/10',
    info: 'border-sky-200 bg-sky-50 dark:border-sky-500/25 dark:bg-sky-500/10',
    brand: 'border-brand-200 bg-brand-50 dark:border-brand-500/25 dark:bg-brand-500/10',
    warning: 'border-amber-200 bg-amber-50 dark:border-amber-500/25 dark:bg-amber-500/10',
    danger: 'border-red-200 bg-red-50 dark:border-red-500/25 dark:bg-red-500/10',
    neutral: 'border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50'
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t.footer.privacyTitle}
      icon={<ShieldIcon className="h-4 w-4" />}
      size="lg"
      footer={<Button onClick={onClose}>{t.footer.closeModal}</Button>}
    >
      <p className="mb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {t.footer.privacyIntro}
      </p>

      <div className="space-y-3">
        {sections.map((section) => (
          <div key={section.title} className={cn('rounded-xl border p-4', toneClasses[section.tone])}>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {section.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {section.body}
            </p>
          </div>
        ))}
      </div>
    </Modal>
  );
}
