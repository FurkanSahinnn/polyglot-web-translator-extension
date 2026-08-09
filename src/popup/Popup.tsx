import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  browserAPI,
  runtime,
  storage,
  supportsSidePanel,
  supportsSidebarAction
} from '@/shared/browser-api';
import {
  COMMON_LANGUAGES,
  DEFAULT_PREFERENCES,
  MAX_SELECTION_LENGTH,
  PROVIDERS,
  PROVIDER_IDS,
  STORAGE_KEYS
} from '@/shared/constants';
import { useTheme } from '@/shared/useTheme';
import { useLanguage } from '@/shared/useLanguage';
import { errorMessage, reportError } from '@/shared/logger';
import {
  AlertIcon,
  CheckCircleIcon,
  GitHubIcon,
  CoffeeIcon,
  HistoryIcon,
  SettingsIcon,
  ShieldIcon,
  SparkleIcon
} from '@/shared/icons';
import {
  Badge,
  Button,
  Callout,
  CopyButton,
  DictionaryDetails,
  IconButton,
  Select,
  TextArea
} from '@/shared/ui';
import type {
  ApiKeys,
  DictionaryEntry,
  ProviderType,
  TranslationResponsePayload,
  UserPreferences
} from '@/shared/types';

const SHORTCUT = navigator.platform.toLowerCase().includes('mac')
  ? '⌘⇧T'
  : 'Ctrl+Shift+T';

export default function Popup() {
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [apiKeys, setApiKeys] = useState<ApiKeys>({});
  const [isLoading, setIsLoading] = useState(true);

  const [draft, setDraft] = useState('');
  const [translation, setTranslation] = useState('');
  const [dictionary, setDictionary] = useState<DictionaryEntry | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [translationError, setTranslationError] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [copied, setCopied] = useState(false);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Applies the dark class to <html>; the popup itself has no light/dark switch.
  useTheme();
  const { t, formatMessage } = useLanguage();

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const data = await storage.get<{ preferences: UserPreferences; apiKeys: ApiKeys }>([
          STORAGE_KEYS.PREFERENCES,
          STORAGE_KEYS.API_KEYS
        ]);
        if (cancelled) return;
        setPreferences({ ...DEFAULT_PREFERENCES, ...(data.preferences ?? {}) });
        setApiKeys(data.apiKeys ?? {});
      } catch (error) {
        reportError('load popup settings', error);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const connectedProviders = useMemo(
    () => PROVIDER_IDS.filter((id) => Boolean(apiKeys[id]?.trim())),
    [apiKeys]
  );

  const activeProvider = preferences.defaultProvider;
  const activeModel = preferences.selectedModels?.[activeProvider]?.trim() ?? '';
  const activeProviderHasKey = Boolean(apiKeys[activeProvider]?.trim());
  const needsSetup = connectedProviders.length === 0;
  const canTranslate =
    draft.trim().length > 0 && activeProviderHasKey && activeModel.length > 0 && !isTranslating;

  /** Persist immediately so the on-page trigger uses the same choice. */
  const persistPreference = useCallback(
    async <K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) => {
      setPreferences((current) => {
        const next = { ...current, [key]: value };
        void storage.set({ [STORAGE_KEYS.PREFERENCES]: next }).catch((error: unknown) => {
          reportError('save preference', error);
        });
        return next;
      });
    },
    []
  );

  const openOptions = () => chrome.runtime.openOptionsPage();

  // Chrome/Edge use the side panel; Firefox exposes the same page as a sidebar.
  const canOpenHistory = supportsSidePanel() || supportsSidebarAction();

  const openHistory = async () => {
    try {
      if (supportsSidePanel()) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        // Must run inside this click handler — the browser only opens a panel
        // during a user gesture, and a round trip through the worker loses it.
        if (typeof tab?.windowId === 'number') {
          await chrome.sidePanel.open({ windowId: tab.windowId });
        }
      } else {
        const host = browserAPI as unknown as { sidebarAction?: { open: () => Promise<void> } };
        await host.sidebarAction?.open();
      }
      window.close();
    } catch (error) {
      reportError('open history panel', error);
    }
  };

  const translate = async () => {
    const text = draft.trim();
    if (!text || isTranslating) return;

    setIsTranslating(true);
    setTranslation('');
    setDictionary(null);
    setTruncated(false);
    setTranslationError('');
    setCopied(false);

    try {
      const response = await runtime.sendMessage<TranslationResponsePayload>({
        type: 'TRANSLATE',
        payload: {
          text,
          provider: activeProvider,
          targetLang: preferences.defaultTargetLang,
          model: activeModel,
          origin: 'extension-page'
        }
      });

      if (response?.success && response.result) {
        setTranslation(response.result.translation);
        setDictionary(response.result.dictionary ?? null);
        setTruncated(Boolean(response.result.truncated));
      } else {
        setTranslationError(response?.error ?? t.translationPopup.translationError);
      }
    } catch (error) {
      setTranslationError(errorMessage(error, t.translationPopup.connectionError));
    } finally {
      setIsTranslating(false);
    }
  };

  const copyResult = async () => {
    if (!translation) return;
    try {
      await navigator.clipboard.writeText(translation);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault();
      void translate();
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-56 w-[380px] items-center justify-center bg-white dark:bg-slate-950">
        <span className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600 dark:border-slate-700 dark:border-t-brand-400" />
      </div>
    );
  }

  return (
    <div className="flex w-[380px] flex-col bg-slate-50 dark:bg-slate-950">
      <Header
        title={t.popup.title}
        subtitle={t.popup.subtitle}
        onOpenSettings={openOptions}
        settingsLabel={t.common.settings}
      />

      {needsSetup ? (
        <div className="p-4">
          <div className="surface-card px-5 py-7 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
              <SparkleIcon className="h-6 w-6" />
            </div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.popup.noApiKeys}
            </h2>
            <p className="mx-auto mt-1.5 max-w-[16rem] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t.popup.noApiKeysDesc}
            </p>
            <Button variant="primary" className="mt-5" onClick={openOptions}>
              {t.popup.openSettings}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 p-4">
          {/* Quick translate ------------------------------------------------ */}
          <section className="surface-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-700/70">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {t.popup.quickTranslate}
              </span>
              <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                {draft.length}/{MAX_SELECTION_LENGTH}
              </span>
            </div>

            <TextArea
              ref={inputRef}
              rows={3}
              value={draft}
              maxLength={MAX_SELECTION_LENGTH}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={onInputKeyDown}
              placeholder={t.popup.quickTranslatePlaceholder}
              className="rounded-none border-0 bg-transparent focus:ring-0 dark:bg-transparent"
            />

            <div className="flex items-center gap-2 border-t border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700/70 dark:bg-slate-800/40">
              <Select
                aria-label={t.popup.provider}
                value={activeProvider}
                onChange={(event) =>
                  void persistPreference('defaultProvider', event.target.value as ProviderType)
                }
                className="h-8 min-w-0 flex-1 py-0 text-xs"
              >
                {PROVIDER_IDS.map((id) => (
                  <option key={id} value={id}>
                    {PROVIDERS[id].shortName}
                    {apiKeys[id]?.trim() ? '' : ' •'}
                  </option>
                ))}
              </Select>

              <Select
                aria-label={t.popup.targetLanguage}
                value={preferences.defaultTargetLang}
                onChange={(event) => void persistPreference('defaultTargetLang', event.target.value)}
                className="h-8 w-[7.5rem] shrink-0 py-0 text-xs"
              >
                {COMMON_LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code}>
                    {t.languages[language.code] ?? language.name}
                  </option>
                ))}
              </Select>

              <Button
                variant="primary"
                size="sm"
                onClick={translate}
                disabled={!canTranslate}
                loading={isTranslating}
                className="shrink-0"
              >
                {isTranslating ? t.popup.translating : t.popup.translateAction}
              </Button>
            </div>
          </section>

          {!activeProviderHasKey && (
            <Callout tone="warning" icon={<AlertIcon className="h-4 w-4" />}>
              {t.popup.missingKeyHint}
            </Callout>
          )}

          {activeProviderHasKey && !activeModel && (
            <Callout
              tone="warning"
              icon={<AlertIcon className="h-4 w-4" />}
              action={
                <Button size="sm" variant="secondary" onClick={openOptions}>
                  {t.popup.openSettings}
                </Button>
              }
            >
              {t.popup.noModelHint}
            </Callout>
          )}

          {translationError && (
            <Callout
              tone="danger"
              icon={<AlertIcon className="h-4 w-4" />}
              title={t.translationPopup.translationError}
            >
              {translationError}
            </Callout>
          )}

          {translation && (
            <section className="surface-card overflow-hidden">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-700/70">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  {t.popup.resultLabel}
                </span>
                <CopyButton
                  compact
                  copied={copied}
                  onCopy={copyResult}
                  labelCopy={t.common.copy}
                  labelCopied={t.common.copied}
                />
              </div>
              <div className="scrollbar-thin max-h-52 overflow-y-auto px-3 py-2.5">
                {dictionary ? (
                  <DictionaryDetails entry={dictionary} labels={t.dictionary} />
                ) : (
                  <p className="break-anywhere whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                    {translation}
                  </p>
                )}
                {truncated && (
                  <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-amber-600 dark:text-amber-400">
                    <AlertIcon className="mt-px h-3.5 w-3.5 shrink-0" />
                    {t.dictionary.truncated}
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Status --------------------------------------------------------- */}
          <section className="surface-card px-3 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
                  {t.providers[activeProvider]}
                </p>
                <p className="truncate text-[11px] text-slate-400 dark:text-slate-500" title={activeModel}>
                  {activeModel || t.popup.noModelSelected}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap justify-end gap-1">
                {connectedProviders.map((id) => (
                  <Badge key={id} tone="success">
                    <CheckCircleIcon className="h-3 w-3" />
                    {PROVIDERS[id].shortName}
                  </Badge>
                ))}
              </div>
            </div>
          </section>

          {/* Actions -------------------------------------------------------- */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={openHistory}
              disabled={!canOpenHistory}
              title={canOpenHistory ? undefined : t.popup.historyUnavailable}
            >
              <HistoryIcon className="h-4 w-4" />
              {t.popup.openHistory}
            </Button>
            <Button variant="secondary" onClick={openOptions}>
              <SettingsIcon className="h-4 w-4" />
              {t.common.settings}
            </Button>
          </div>

          <p className="px-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-slate-600 dark:text-slate-300">{t.popup.tip}:</span>{' '}
            {formatMessage(t.popup.tipText, { shortcut: SHORTCUT })}
          </p>
        </div>
      )}

      <Footer localSecureLabel={t.footer.localSecure} coffeeLabel={t.footer.coffee} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function Header({
  title,
  subtitle,
  onOpenSettings,
  settingsLabel
}: {
  title: string;
  subtitle: string;
  onOpenSettings: () => void;
  settingsLabel: string;
}) {
  return (
    <header className="brand-gradient flex items-center gap-3 px-4 py-3.5 text-white">
      {/* The header is always the brand gradient, so the light-on-dark mark is
          correct regardless of the user's theme. */}
      <img
        src="/icons/polyglot_web_translator_logo_dark_theme.png"
        alt=""
        className="h-9 w-9 shrink-0 rounded-lg bg-white/15 p-1"
      />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[15px] font-semibold leading-tight">{title}</h1>
        <p className="truncate text-[11px] leading-tight text-white/75">{subtitle}</p>
      </div>
      <IconButton label={settingsLabel} tone="onBrand" onClick={onOpenSettings}>
        <SettingsIcon className="h-[18px] w-[18px]" />
      </IconButton>
    </header>
  );
}

function Footer({
  localSecureLabel,
  coffeeLabel
}: {
  localSecureLabel: string;
  coffeeLabel: string;
}) {
  return (
    <footer className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-2 dark:border-slate-800 dark:bg-slate-900">
      <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
        <ShieldIcon className="h-3.5 w-3.5 text-emerald-500" />
        {localSecureLabel}
      </span>
      <span className="flex items-center gap-1">
        <a
          href="https://buymeacoffee.com/furkansahinnn"
          target="_blank"
          rel="noopener noreferrer"
          title={coffeeLabel}
          aria-label={coffeeLabel}
          className="rounded-md p-1.5 text-amber-500 transition-colors hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-500/10"
        >
          <CoffeeIcon className="h-4 w-4" />
        </a>
        <a
          href="https://github.com/FurkanSahinnn/polyglot-web-translator-extension"
          target="_blank"
          rel="noopener noreferrer"
          title="GitHub"
          aria-label="GitHub"
          className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <GitHubIcon className="h-4 w-4" />
        </a>
      </span>
    </footer>
  );
}
