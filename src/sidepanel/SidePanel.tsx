import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { runtime, storage } from '@/shared/browser-api';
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
import { formatHistoryTimestamp } from '@/shared/utils';
import {
  AlertIcon,
  DownloadIcon,
  HistoryIcon,
  SearchIcon,
  SparkleIcon,
  TrashIcon
} from '@/shared/icons';
import {
  Badge,
  Button,
  Callout,
  CopyButton,
  DictionaryDetails,
  EmptyState,
  IconButton,
  Modal,
  Select,
  TextArea
} from '@/shared/ui';
import { cn } from '@/shared/cn';
import type { TranslationKeys } from '@/shared/i18n';
import type {
  ApiKeys,
  ExtensionMessage,
  HistoryEntry,
  ProviderType,
  TranslationBroadcastPayload,
  TranslationResponsePayload,
  UserPreferences
} from '@/shared/types';

type Tab = 'compose' | 'history';

export default function SidePanel() {
  const [tab, setTab] = useState<Tab>('compose');
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [apiKeys, setApiKeys] = useState<ApiKeys>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [draft, setDraft] = useState('');
  const [isTranslating, setIsTranslating] = useState(false);
  const [composeError, setComposeError] = useState('');
  const [latest, setLatest] = useState<HistoryEntry | null>(null);

  useTheme();
  const { t, formatMessage } = useLanguage();
  const copyTimer = useRef<number | null>(null);

  /* ---------------------------------------------------------------- data */

  const loadAll = useCallback(async () => {
    try {
      const [{ history: response }, stored] = await Promise.all([
        runtime.sendMessage<{ history?: HistoryEntry[] }>({ type: 'GET_HISTORY', payload: {} }),
        storage.get<{ preferences: UserPreferences; apiKeys: ApiKeys }>([
          STORAGE_KEYS.PREFERENCES,
          STORAGE_KEYS.API_KEYS
        ])
      ]);

      const entries = response ?? [];
      setHistory(entries);
      setLatest((current) => current ?? entries[0] ?? null);
      setPreferences({ ...DEFAULT_PREFERENCES, ...(stored.preferences ?? {}) });
      setApiKeys(stored.apiKeys ?? {});
    } catch (error) {
      reportError('load side panel', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // A long-lived port is how the worker knows a panel is visible, so it can
  // route results here instead of onto the page.
  useEffect(() => {
    const port = chrome.runtime.connect({ name: 'polyglot-sidepanel' });
    return () => port.disconnect();
  }, []);

  // Translations started elsewhere (page selection, context menu) land here live.
  useEffect(() => {
    const onMessage = (message: ExtensionMessage) => {
      if (message.type !== 'TRANSLATION_BROADCAST') return;
      const { entry } = message.payload as TranslationBroadcastPayload;
      setHistory((current) => [entry, ...current.filter((item) => item.id !== entry.id)]);
      setLatest(entry);
    };

    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, []);

  // Keep provider/language pickers in step with the options page.
  useEffect(() => {
    const onChanged = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area !== 'local') return;
      const next = changes[STORAGE_KEYS.PREFERENCES]?.newValue as UserPreferences | undefined;
      if (next) setPreferences({ ...DEFAULT_PREFERENCES, ...next });
      const keys = changes[STORAGE_KEYS.API_KEYS]?.newValue as ApiKeys | undefined;
      if (keys) setApiKeys(keys);
    };

    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);

  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current);
    },
    []
  );

  /* ------------------------------------------------------------- actions */

  const activeProvider = preferences.defaultProvider;
  const activeModel = preferences.selectedModels?.[activeProvider]?.trim() ?? '';
  const canTranslate =
    draft.trim().length > 0 &&
    Boolean(apiKeys[activeProvider]?.trim()) &&
    activeModel.length > 0 &&
    !isTranslating;

  const persistPreference = useCallback(
    (key: keyof UserPreferences, value: UserPreferences[keyof UserPreferences]) => {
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

  const translate = async () => {
    const text = draft.trim();
    if (!text || isTranslating) return;

    setIsTranslating(true);
    setComposeError('');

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

      if (!response?.success || !response.result) {
        setComposeError(response?.error ?? t.translationPopup.translationError);
      }
      // The result arrives through TRANSLATION_BROADCAST, so there is nothing
      // to set here — one code path keeps `latest` and the list consistent.
    } catch (error) {
      setComposeError(errorMessage(error, t.translationPopup.connectionError));
    } finally {
      setIsTranslating(false);
    }
  };

  const copyEntry = async (entry: HistoryEntry) => {
    try {
      await navigator.clipboard.writeText(entry.translation);
      setCopiedId(entry.id);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const deleteEntry = async (id: string) => {
    setHistory((current) => current.filter((entry) => entry.id !== id));
    setLatest((current) => (current?.id === id ? null : current));
    try {
      await runtime.sendMessage({ type: 'DELETE_HISTORY_ENTRY', payload: { id } });
    } catch (error) {
      reportError('delete history entry', error);
      void loadAll();
    }
  };

  const clearHistory = async () => {
    setShowClearConfirm(false);
    setHistory([]);
    setLatest(null);
    try {
      await runtime.sendMessage({ type: 'CLEAR_HISTORY', payload: {} });
    } catch (error) {
      reportError('clear history', error);
      void loadAll();
    }
  };

  const exportHistory = () => {
    const blob = new Blob([JSON.stringify(history, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `polyglot-history-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Revoking straight away can cancel the download in some builds.
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  /* --------------------------------------------------------------- derived */

  const cardLabels = useMemo(
    () => ({
      original: t.sidePanel.original,
      translation: t.sidePanel.translation,
      copy: t.sidePanel.copyTranslation,
      copied: t.common.copied,
      remove: t.sidePanel.deleteEntry,
      truncatedNotice: t.dictionary.truncated,
      dictionary: t.dictionary
    }),
    [t]
  );

  const filteredHistory = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return history;
    return history.filter(
      (entry) =>
        entry.originalText.toLowerCase().includes(query) ||
        entry.translation.toLowerCase().includes(query)
    );
  }, [history, searchQuery]);

  /* ----------------------------------------------------------------- view */

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 dark:bg-slate-950">
      <header className="brand-gradient shrink-0 px-4 pb-0 pt-3.5 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/icons/polyglot_web_translator_logo_dark_theme.png"
              alt=""
              className="h-7 w-7 shrink-0 rounded-md bg-white/15 p-0.5"
            />
            <h1 className="truncate text-[15px] font-semibold">{t.sidePanel.title}</h1>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            <IconButton
              label={t.sidePanel.exportHistory}
              tone="onBrand"
              onClick={exportHistory}
              disabled={history.length === 0}
            >
              <DownloadIcon className="h-4 w-4" />
            </IconButton>
            <IconButton
              label={t.sidePanel.clearHistory}
              tone="onBrand"
              onClick={() => setShowClearConfirm(true)}
              disabled={history.length === 0}
            >
              <TrashIcon className="h-4 w-4" />
            </IconButton>
          </div>
        </div>

        <nav className="-mb-px mt-3 flex gap-1" aria-label={t.sidePanel.title}>
          <TabButton active={tab === 'compose'} onClick={() => setTab('compose')}>
            <SparkleIcon className="h-3.5 w-3.5" />
            {t.sidePanel.tabCompose}
          </TabButton>
          <TabButton active={tab === 'history'} onClick={() => setTab('history')}>
            <HistoryIcon className="h-3.5 w-3.5" />
            {t.sidePanel.tabHistory}
            {history.length > 0 && (
              <span className="ml-0.5 rounded-full bg-white/20 px-1.5 text-[10px] font-semibold tabular-nums">
                {history.length}
              </span>
            )}
          </TabButton>
        </nav>
      </header>

      {tab === 'compose' ? (
        <div className="scrollbar-thin flex-1 space-y-3 overflow-y-auto p-3.5">
          <section className="surface-card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-700/70">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {t.sidePanel.composeTitle}
              </span>
              <span className="text-[11px] tabular-nums text-slate-400 dark:text-slate-500">
                {draft.length}/{MAX_SELECTION_LENGTH}
              </span>
            </div>

            <TextArea
              rows={5}
              value={draft}
              maxLength={MAX_SELECTION_LENGTH}
              placeholder={t.sidePanel.composePlaceholder}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                  event.preventDefault();
                  void translate();
                }
              }}
              className="rounded-none border-0 bg-transparent focus:ring-0 dark:bg-transparent"
            />

            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-slate-50 px-2.5 py-2 dark:border-slate-700/70 dark:bg-slate-800/40">
              <Select
                aria-label={t.popup.provider}
                value={activeProvider}
                onChange={(event) =>
                  persistPreference('defaultProvider', event.target.value as ProviderType)
                }
                className="h-8 min-w-0 flex-1 py-0 text-xs"
              >
                {PROVIDER_IDS.map((id) => (
                  <option key={id} value={id}>
                    {t.providers[id]}
                  </option>
                ))}
              </Select>

              <Select
                aria-label={t.popup.targetLanguage}
                value={preferences.defaultTargetLang}
                onChange={(event) => persistPreference('defaultTargetLang', event.target.value)}
                className="h-8 w-28 shrink-0 py-0 text-xs"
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
                className="shrink-0"
                onClick={translate}
                disabled={!canTranslate}
                loading={isTranslating}
              >
                {isTranslating ? t.popup.translating : t.sidePanel.composeAction}
              </Button>
            </div>
          </section>

          {composeError && (
            <Callout
              tone="danger"
              icon={<AlertIcon className="h-4 w-4" />}
              title={t.translationPopup.translationError}
            >
              {composeError}
            </Callout>
          )}

          {latest ? (
            <div>
              <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {t.sidePanel.latest}
              </p>
              <HistoryCard
                entry={latest}
                copied={copiedId === latest.id}
                onCopy={() => copyEntry(latest)}
                onDelete={() => deleteEntry(latest.id)}
                labels={{
                  ...cardLabels,
                  language: t.languages[latest.targetLang as keyof typeof t.languages]
                }}
              />
            </div>
          ) : (
            !isTranslating && (
              <p className="px-1 py-4 text-center text-xs text-slate-400 dark:text-slate-500">
                {t.sidePanel.composeEmpty}
              </p>
            )
          )}
        </div>
      ) : (
        <>
          <div className="shrink-0 border-b border-slate-200 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900">
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={t.sidePanel.searchPlaceholder}
                aria-label={t.sidePanel.searchPlaceholder}
                className="field-control h-9 py-0 pl-9"
              />
            </div>
          </div>

          <div className="scrollbar-thin flex-1 overflow-y-auto p-3.5">
            {isLoading ? (
              <div className="flex justify-center py-12">
                <span className="h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600 dark:border-slate-700 dark:border-t-brand-400" />
              </div>
            ) : filteredHistory.length === 0 ? (
              <EmptyState
                icon={<HistoryIcon className="h-6 w-6" />}
                title={searchQuery ? t.sidePanel.noSearchResults : t.sidePanel.noHistory}
                description={searchQuery ? undefined : t.sidePanel.noHistoryHint}
                action={
                  searchQuery ? (
                    <Button size="sm" onClick={() => setSearchQuery('')}>
                      {t.sidePanel.clearSearch}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <ul className="space-y-2.5">
                {filteredHistory.map((entry) => (
                  <li key={entry.id}>
                    <HistoryCard
                      entry={entry}
                      copied={copiedId === entry.id}
                      onCopy={() => copyEntry(entry)}
                      onDelete={() => deleteEntry(entry.id)}
                      labels={{
                        ...cardLabels,
                        language: t.languages[entry.targetLang as keyof typeof t.languages]
                      }}
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>

          {filteredHistory.length > 0 && (
            <footer className="shrink-0 border-t border-slate-200 bg-white px-4 py-2 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                {formatMessage(
                  filteredHistory.length === 1
                    ? t.sidePanel.translationCount
                    : t.sidePanel.translationsCount,
                  { count: filteredHistory.length }
                )}
                {searchQuery &&
                  ` ${formatMessage(t.sidePanel.matchingSearch, { query: searchQuery })}`}
              </p>
            </footer>
          )}
        </>
      )}

      <Modal
        open={showClearConfirm}
        onClose={() => setShowClearConfirm(false)}
        title={t.sidePanel.clearConfirmTitle}
        icon={<TrashIcon className="h-4 w-4" />}
        size="sm"
        footer={
          <>
            <Button onClick={() => setShowClearConfirm(false)}>{t.common.cancel}</Button>
            <Button variant="danger" onClick={clearHistory}>
              {t.sidePanel.clearHistory}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {formatMessage(t.sidePanel.clearConfirm, { count: history.length })}
        </p>
      </Modal>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function TabButton({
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
        'inline-flex items-center gap-1.5 rounded-t-lg border-b-2 px-3 py-2 text-xs font-semibold transition',
        active
          ? 'border-white bg-white/15 text-white'
          : 'border-transparent text-white/65 hover:bg-white/10 hover:text-white'
      )}
    >
      {children}
    </button>
  );
}

function HistoryCard({
  entry,
  copied,
  onCopy,
  onDelete,
  labels
}: {
  entry: HistoryEntry;
  copied: boolean;
  onCopy: () => void;
  onDelete: () => void;
  labels: {
    original: string;
    translation: string;
    copy: string;
    copied: string;
    remove: string;
    language?: string;
    truncatedNotice: string;
    dictionary: TranslationKeys['dictionary'];
  };
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <article className="surface-card overflow-hidden">
      <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700/70 dark:bg-slate-800/40">
        <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          {labels.original}
        </p>
        <p
          className={cn(
            'break-anywhere whitespace-pre-wrap text-xs leading-relaxed text-slate-500 dark:text-slate-400',
            !expanded && 'line-clamp-2'
          )}
        >
          {entry.originalText}
        </p>
      </div>

      {entry.dictionary ? (
        <div className="px-3 py-2.5">
          <DictionaryDetails entry={entry.dictionary} labels={labels.dictionary} />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="block w-full px-3 py-2.5 text-left"
        >
          <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {labels.translation}
          </p>
          <p
            className={cn(
              'break-anywhere whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-100',
              !expanded && 'line-clamp-4'
            )}
          >
            {entry.translation}
          </p>
        </button>
      )}

      {entry.truncated && (
        <p className="flex items-start gap-1.5 px-3 pb-2 text-[11px] leading-relaxed text-amber-600 dark:text-amber-400">
          <AlertIcon className="mt-px h-3.5 w-3.5 shrink-0" />
          {labels.truncatedNotice}
        </p>
      )}

      <div className="flex items-center justify-between gap-2 border-t border-slate-200 px-2.5 py-1.5 dark:border-slate-700/70">
        <div className="flex min-w-0 items-center gap-1.5">
          <Badge tone="neutral">{PROVIDERS[entry.provider]?.shortName ?? entry.provider}</Badge>
          {labels.language && <Badge tone="brand">{labels.language}</Badge>}
          <span className="shrink-0 text-[11px] text-slate-400 dark:text-slate-500">
            {formatHistoryTimestamp(entry.timestamp)}
          </span>
        </div>
        <div className="flex shrink-0 items-center">
          <CopyButton
            compact
            copied={copied}
            onCopy={onCopy}
            labelCopy={labels.copy}
            labelCopied={labels.copied}
          />
          <IconButton label={labels.remove} tone="danger" onClick={onDelete}>
            <TrashIcon className="h-4 w-4" />
          </IconButton>
        </div>
      </div>
    </article>
  );
}
