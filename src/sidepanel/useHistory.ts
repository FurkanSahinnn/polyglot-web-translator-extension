/** Saved history plus what was translated while this panel has been open. */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { STORAGE_KEYS } from '@/shared/constants';
import { reportError } from '@/shared/logger';
import { clearHistory, deleteHistoryEntry, onStoreChange, readHistory } from '@/shared/store';
import type { ExtensionMessage, HistoryEntry, TranslationBroadcastPayload } from '@/shared/types';

const listOf = (value: unknown) => (Array.isArray(value) ? (value as HistoryEntry[]) : []);

export function useHistory(windowId: number | undefined) {
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState<HistoryEntry[]>([]);
  /** Broadcast to this window. Most are saved too; with history off, only here. */
  const [live, setLive] = useState<HistoryEntry[]>([]);
  const [latestId, setLatestId] = useState<string>();
  const [updateFailed, setUpdateFailed] = useState(false);

  useEffect(() => {
    let active = true;
    readHistory()
      .then((stored) => {
        if (!active) return;
        setSaved(stored);
        setLatestId((current) => current ?? stored[0]?.id);
      })
      .catch((error: unknown) => reportError('load history', error))
      .finally(() => active && setLoading(false));

    const stop = onStoreChange([STORAGE_KEYS.HISTORY], (changes) => {
      const { oldValue, newValue } = changes[STORAGE_KEYS.HISTORY];
      const kept = new Set(listOf(newValue).map(({ id }) => id));
      const removed = new Set(
        listOf(oldValue)
          .map(({ id }) => id)
          .filter((id) => !kept.has(id))
      );
      setSaved(listOf(newValue));
      // Deleted elsewhere, so it must not come back as an unsaved entry here.
      setLive((current) => current.filter(({ id }) => !removed.has(id)));
    });
    return () => {
      active = false;
      stop();
    };
  }, []);

  useEffect(() => {
    const onMessage = (message: ExtensionMessage) => {
      if (message?.type !== 'TRANSLATION_BROADCAST') return;
      const { entry, windowId: origin } = message.payload as TranslationBroadcastPayload;
      // Every window hears every broadcast, private ones included.
      if (windowId === undefined || origin !== windowId) return;
      setLive((current) => [entry, ...current.filter(({ id }) => id !== entry.id)]);
      setLatestId(entry.id);
    };
    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, [windowId]);

  const entries = useMemo(() => {
    const savedIds = new Set(saved.map(({ id }) => id));
    return [...live.filter(({ id }) => !savedIds.has(id)), ...saved].sort(
      (a, b) => b.timestamp - a.timestamp
    );
  }, [live, saved]);

  const attempt = useCallback(async (update: () => Promise<unknown>) => {
    setUpdateFailed(false);
    try {
      await update();
      return true;
    } catch (error) {
      reportError('update history', error);
      setUpdateFailed(true);
      return false;
    }
  }, []);

  const remove = useCallback(
    async (id: string) => {
      if (await attempt(() => deleteHistoryEntry(id))) {
        setSaved((current) => current.filter((entry) => entry.id !== id));
        setLive((current) => current.filter((entry) => entry.id !== id));
      }
    },
    [attempt]
  );

  const clear = useCallback(async () => {
    if (await attempt(clearHistory)) {
      setSaved([]);
      setLive([]);
    }
  }, [attempt]);

  return {
    loading,
    entries,
    /** The newest translation of this window; undefined once it is deleted. */
    latest: entries.find(({ id }) => id === latestId),
    /** Whether `latest` came in while the panel was open. */
    latestIsNew: live.some(({ id }) => id === latestId),
    updateFailed,
    remove,
    clear
  };
}

export type History = ReturnType<typeof useHistory>;
