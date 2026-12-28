import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { STORAGE_KEYS } from '@/shared/constants';
import { reportError } from '@/shared/logger';
import {
  normalizePreferences,
  onStoreChange,
  patchPreferences,
  type PreferencesPatch
} from '@/shared/store';
import type { UserPreferences } from '@/shared/types';
import { ApiConnections, type ApiConnectionsState } from './api-connections';
import { adoptAsFirstDefault } from './default-provider';
import { LocalTools, type LocalToolsState } from './local-tools';
import type { Observable } from './observable';

export type UpdatePreferences = (patch: PreferencesPatch) => void;

/** The saved preferences, live, and a way to change single fields. */
export function usePreferences(initial: UserPreferences): [UserPreferences, UpdatePreferences] {
  const [preferences, setPreferences] = useState(initial);

  useEffect(
    () =>
      onStoreChange([STORAGE_KEYS.PREFERENCES], (changes) =>
        setPreferences(normalizePreferences(changes[STORAGE_KEYS.PREFERENCES].newValue))
      ),
    []
  );

  const update = useCallback((patch: PreferencesPatch) => {
    // Shown at once; the change event that follows brings what was really saved.
    setPreferences((current) => ({
      ...current,
      ...patch,
      selectedModels: { ...current.selectedModels, ...patch.selectedModels },
      modelSelection: { ...current.modelSelection, ...patch.modelSelection }
    }));
    patchPreferences(patch).catch((error: unknown) => reportError('save preferences', error));
  }, []);

  return [preferences, update];
}

const adopt = (provider: Parameters<typeof adoptAsFirstDefault>[0]) => {
  adoptAsFirstDefault(provider).catch((error: unknown) => reportError('set default', error));
};

/** One long-lived instance, running for as long as the component is mounted. */
function useService<S extends Observable<T> & { start: () => () => void }, T>(
  create: () => S
): [T, S] {
  const [service] = useState(create);
  useEffect(() => service.start(), [service]);
  return [useSyncExternalStore(service.subscribe, service.getSnapshot), service];
}

export function useApiConnections(): [ApiConnectionsState, ApiConnections] {
  return useService<ApiConnections, ApiConnectionsState>(() => new ApiConnections(adopt));
}

export function useLocalTools(): [LocalToolsState, LocalTools] {
  return useService<LocalTools, LocalToolsState>(() => new LocalTools(adopt));
}

/** Run `task` every `intervalMs`, but only while the user can see the page. */
export function usePolling(task: () => void, intervalMs: number, enabled: boolean): void {
  const latest = useLatest(task);
  useEffect(() => {
    if (!enabled) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') latest.current();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [enabled, intervalMs, latest]);
}

/** Run `task` when the user comes back to this window, say from a terminal. */
export function useOnReturn(task: () => void, enabled = true): void {
  const latest = useLatest(task);
  useEffect(() => {
    if (!enabled) return;
    const onFocus = () => latest.current();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [enabled, latest]);
}

function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
