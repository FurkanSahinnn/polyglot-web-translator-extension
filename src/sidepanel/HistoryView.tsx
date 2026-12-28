import { useEffect, useMemo, useRef, useState } from 'react';
import { interpolate } from '@/shared/i18n';
import { DownloadIcon, HistoryIcon, SearchIcon, TrashIcon } from '@/shared/icons';
import { Notice } from '@/shared/translate-ui/Notice';
import { PageLoading } from '@/shared/translate-ui/PageHeader';
import { TranslationCard } from '@/shared/translate-ui/TranslationCard';
import { PencilIcon } from '@/shared/translate-ui/icons';
import { openSettings } from '@/shared/translate-ui/open-settings';
import type { TranslationSettings } from '@/shared/translate-ui/useTranslationSettings';
import type { HistoryEntry } from '@/shared/types';
import { Button, EmptyState, IconButton, Modal } from '@/shared/ui';
import { exportHistory } from './export-history';
import { searchHistory } from './search';
import type { History } from './useHistory';

interface HistoryViewProps {
  history: History;
  settings: TranslationSettings;
  /** Nothing made in a private window is saved. */
  incognito: boolean;
  onEdit: (entry: HistoryEntry) => void;
  onRemove: (id: string) => void;
  onClear: () => void;
}

export function HistoryView({
  history,
  settings,
  incognito,
  onEdit,
  onRemove,
  onClear
}: HistoryViewProps) {
  const { t, language, preferences } = settings;
  const text = t.sidePanel;
  const { entries } = history;
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(false);
  const found = useMemo(() => searchHistory(entries, query), [entries, query]);
  const searching = query.trim() !== '';

  const area = useRef<HTMLDivElement>(null);
  /** Place of an entry being deleted, whose button takes the focus with it. */
  const deletedIndex = useRef<number | null>(null);
  useEffect(() => {
    if (deletedIndex.current === null) return;
    const buttons = area.current?.querySelectorAll<HTMLElement>('[data-delete]') ?? [];
    (buttons[Math.min(deletedIndex.current, buttons.length - 1)] ?? area.current)?.focus();
    deletedIndex.current = null;
  }, [found]);

  const remove = (id: string, index: number) => {
    deletedIndex.current = index;
    onRemove(id);
  };

  const clear = () => {
    setConfirming(false);
    deletedIndex.current = 0;
    onClear();
  };

  if (history.loading) return <PageLoading />;

  const count = (one: string, many: string) =>
    entries.length === 1 ? one : interpolate(many, { count: entries.length });

  const unsaved = incognito
    ? { title: text.privateTitle, hint: text.privateHint }
    : preferences.saveHistory
      ? undefined
      : { title: text.historyOffTitle, hint: text.historyOffHint };
  const settingsButton = !incognito && (
    <Button size="sm" onClick={() => openSettings()}>
      {t.translator.openSettings}
    </Button>
  );

  return (
    <div ref={area} tabIndex={-1} className="space-y-3 outline-none focus-visible:ring-0">
      {entries.length > 0 && (
        <div>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={text.searchPlaceholder}
              aria-label={text.searchPlaceholder}
              className="field-control h-9 py-0 pl-9"
            />
          </div>
          <div className="-mb-1 mt-1 flex items-center justify-between gap-2 pl-1">
            <p role="status" className="text-xs text-slate-600 dark:text-slate-400">
              {searching
                ? interpolate(text.matchCount, { count: found.length, total: entries.length })
                : count(text.countOne, text.countMany)}
            </p>
            <div className="flex">
              <IconButton label={text.exportHistory} onClick={() => exportHistory(entries)}>
                <DownloadIcon className="h-4 w-4" />
              </IconButton>
              <IconButton
                label={text.clearHistory}
                tone="danger"
                onClick={() => setConfirming(true)}
              >
                <TrashIcon className="h-4 w-4" />
              </IconButton>
            </div>
          </div>
        </div>
      )}

      {history.updateFailed && (
        <Notice tone="danger" title={text.updateFailedTitle} hint={text.updateFailedHint} t={t} />
      )}
      {unsaved && entries.length > 0 && (
        <Notice tone="info" {...unsaved} action={settingsButton || undefined} t={t} />
      )}

      {entries.length === 0 ? (
        <EmptyState
          icon={<HistoryIcon className="h-6 w-6" />}
          title={unsaved?.title ?? text.noHistory}
          description={unsaved?.hint ?? text.noHistoryHint}
          action={(unsaved && settingsButton) || undefined}
        />
      ) : found.length === 0 ? (
        <EmptyState
          icon={<SearchIcon className="h-6 w-6" />}
          title={interpolate(text.noSearchResults, { query: query.trim() })}
          description={text.noSearchResultsHint}
          action={
            <Button size="sm" onClick={() => setQuery('')}>
              {text.clearSearch}
            </Button>
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {found.map((entry, index) => (
            <li key={entry.id}>
              <TranslationCard
                result={entry}
                originalText={entry.originalText}
                targetLang={entry.targetLang}
                clamp
                showTime
                language={language}
                t={t}
                actions={
                  <>
                    <IconButton label={text.editEntry} onClick={() => onEdit(entry)}>
                      <PencilIcon />
                    </IconButton>
                    <IconButton
                      label={text.deleteEntry}
                      tone="danger"
                      data-delete=""
                      onClick={() => remove(entry.id, index)}
                    >
                      <TrashIcon className="h-4 w-4" />
                    </IconButton>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title={text.clearConfirmTitle}
        size="sm"
        footer={
          <>
            <Button onClick={() => setConfirming(false)}>{t.common.cancel}</Button>
            <Button variant="danger" onClick={clear}>
              {text.clearConfirmAction}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {count(text.clearConfirmOne, text.clearConfirmMany)}
        </p>
      </Modal>
    </div>
  );
}
