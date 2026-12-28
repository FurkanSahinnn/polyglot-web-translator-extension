/**
 * The only module that reads or writes extension storage.
 *
 * Several contexts write at once: the worker, Settings, the popup and the side
 * panel. A bare read-modify-write from two of them silently drops one side's
 * change, which is how saved models and history entries used to disappear. Every
 * update here runs under a named Web Lock shared by all extension contexts, and
 * callers hand over only the fields they mean to change.
 *
 * Content scripts must not import this: storage is limited to trusted contexts.
 */

import { storage } from './browser-api';
import {
  API_PROVIDER_IDS,
  DEFAULT_PREFERENCES,
  MAX_HISTORY_ENTRIES,
  STORAGE_KEYS,
  isProviderType,
  isTargetLanguage
} from './constants';
import type {
  ApiKeys,
  ApiProviderType,
  DynamicModelItem,
  DynamicModels,
  HistoryEntry,
  LocalStatusSnapshot,
  ProviderCheck,
  ProviderChecks,
  ProviderType,
  UserPreferences
} from './types';

/* -------------------------------------------------------------------------- */
/* Locking                                                                     */
/* -------------------------------------------------------------------------- */

const localQueues = new Map<string, Promise<unknown>>();

/** Run `task` while holding an extension-wide lock for one storage key. */
function withLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request(`polyglot:${key}`, task) as Promise<T>;
  }

  // Test environments have no Web Locks; ordering within one context is enough.
  const previous = localQueues.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  localQueues.set(key, next);
  return next;
}

async function readKey<T>(key: string): Promise<T | undefined> {
  const data = await storage.get<Record<string, T>>([key]);
  return data[key];
}

function updateKey<T>(key: string, update: (current: T | undefined) => T): Promise<T> {
  return withLock(key, async () => {
    const next = update(await readKey<T>(key));
    await storage.set({ [key]: next });
    return next;
  });
}

/* -------------------------------------------------------------------------- */
/* Preferences                                                                 */
/* -------------------------------------------------------------------------- */

/** Fields to change. The two per-provider maps are merged, not replaced. */
export type PreferencesPatch = Partial<UserPreferences>;

/** Fill gaps left by older versions and drop values that no longer exist. */
export function normalizePreferences(stored: unknown): UserPreferences {
  const raw = (stored && typeof stored === 'object' ? stored : {}) as Partial<UserPreferences>;
  return {
    defaultProvider: isProviderType(raw.defaultProvider)
      ? raw.defaultProvider
      : DEFAULT_PREFERENCES.defaultProvider,
    defaultTargetLang: isTargetLanguage(raw.defaultTargetLang)
      ? raw.defaultTargetLang
      : DEFAULT_PREFERENCES.defaultTargetLang,
    theme: raw.theme ?? DEFAULT_PREFERENCES.theme,
    language: raw.language === 'tr' ? 'tr' : raw.language === 'en' ? 'en' : DEFAULT_PREFERENCES.language,
    displayMode: raw.displayMode ?? DEFAULT_PREFERENCES.displayMode,
    enableFloatingButton: raw.enableFloatingButton ?? DEFAULT_PREFERENCES.enableFloatingButton,
    enableContextMenu: raw.enableContextMenu ?? DEFAULT_PREFERENCES.enableContextMenu,
    saveHistory: raw.saveHistory ?? DEFAULT_PREFERENCES.saveHistory,
    selectedModels: { ...raw.selectedModels },
    modelSelection: { ...raw.modelSelection }
  };
}

export async function readPreferences(): Promise<UserPreferences> {
  return normalizePreferences(await readKey(STORAGE_KEYS.PREFERENCES));
}

export function patchPreferences(patch: PreferencesPatch): Promise<UserPreferences> {
  return updateKey<UserPreferences>(STORAGE_KEYS.PREFERENCES, (stored) => {
    const current = normalizePreferences(stored);
    return {
      ...current,
      ...patch,
      selectedModels: { ...current.selectedModels, ...patch.selectedModels },
      modelSelection: { ...current.modelSelection, ...patch.modelSelection }
    };
  });
}

/* -------------------------------------------------------------------------- */
/* API keys                                                                    */
/* -------------------------------------------------------------------------- */

export async function readApiKeys(): Promise<ApiKeys> {
  return (await readKey<ApiKeys>(STORAGE_KEYS.API_KEYS)) ?? {};
}

/** Save one key; an empty value removes it. */
export function setApiKey(provider: ApiProviderType, apiKey: string): Promise<ApiKeys> {
  return updateKey<ApiKeys>(STORAGE_KEYS.API_KEYS, (stored) => {
    const next: ApiKeys = {};
    for (const id of API_PROVIDER_IDS) {
      const value = id === provider ? apiKey.trim() : stored?.[id];
      if (value) next[id] = value;
    }
    return next;
  });
}

/* -------------------------------------------------------------------------- */
/* Provider checks and model lists                                             */
/* -------------------------------------------------------------------------- */

export async function readProviderChecks(): Promise<ProviderChecks> {
  return (await readKey<ProviderChecks>(STORAGE_KEYS.PROVIDER_CHECKS)) ?? {};
}

/** `null` forgets the provider's verdict; a function sees the current one. */
export function updateProviderCheck(
  provider: ProviderType,
  update: ProviderCheck | null | ((current: ProviderCheck | undefined) => ProviderCheck | undefined)
): Promise<ProviderChecks> {
  return updateKey<ProviderChecks>(STORAGE_KEYS.PROVIDER_CHECKS, (stored) => {
    const checks = { ...stored };
    const next = typeof update === 'function' ? update(checks[provider]) : (update ?? undefined);
    if (next) checks[provider] = next;
    else delete checks[provider];
    return checks;
  });
}

export async function readDynamicModels(): Promise<DynamicModels> {
  return (await readKey<DynamicModels>(STORAGE_KEYS.DYNAMIC_MODELS)) ?? {};
}

export function setDynamicModels(
  provider: ProviderType,
  models: DynamicModelItem[]
): Promise<DynamicModels> {
  return updateKey<DynamicModels>(STORAGE_KEYS.DYNAMIC_MODELS, (stored) => ({
    ...stored,
    [provider]: models
  }));
}

/* -------------------------------------------------------------------------- */
/* Local CLI status                                                            */
/* -------------------------------------------------------------------------- */

export async function readLocalStatus(): Promise<LocalStatusSnapshot | undefined> {
  return readKey<LocalStatusSnapshot>(STORAGE_KEYS.LOCAL_STATUS);
}

export function writeLocalStatus(snapshot: LocalStatusSnapshot): Promise<LocalStatusSnapshot> {
  return updateKey<LocalStatusSnapshot>(STORAGE_KEYS.LOCAL_STATUS, () => snapshot);
}

/** Remember, across a reload of the extension, that local setup was under way. */
export function markLocalSetupPending(): Promise<boolean> {
  return updateKey<boolean>(STORAGE_KEYS.RESUME_LOCAL_SETUP, () => true);
}

/** Whether it was; asking also clears the mark. */
export async function takeLocalSetupPending(): Promise<boolean> {
  const pending = (await readKey<boolean>(STORAGE_KEYS.RESUME_LOCAL_SETUP)) ?? false;
  if (pending) await updateKey<boolean>(STORAGE_KEYS.RESUME_LOCAL_SETUP, () => false);
  return pending;
}

/* -------------------------------------------------------------------------- */
/* History                                                                     */
/* -------------------------------------------------------------------------- */

export async function readHistory(): Promise<HistoryEntry[]> {
  const history = await readKey<HistoryEntry[]>(STORAGE_KEYS.HISTORY);
  return Array.isArray(history) ? history : [];
}

export function appendHistory(entry: HistoryEntry): Promise<HistoryEntry[]> {
  return updateKey<HistoryEntry[]>(STORAGE_KEYS.HISTORY, (stored) =>
    [entry, ...(Array.isArray(stored) ? stored : [])].slice(0, MAX_HISTORY_ENTRIES)
  );
}

export function deleteHistoryEntry(id: string): Promise<HistoryEntry[]> {
  return updateKey<HistoryEntry[]>(STORAGE_KEYS.HISTORY, (stored) =>
    (Array.isArray(stored) ? stored : []).filter((entry) => entry.id !== id)
  );
}

export function clearHistory(): Promise<HistoryEntry[]> {
  return updateKey<HistoryEntry[]>(STORAGE_KEYS.HISTORY, () => []);
}

/* -------------------------------------------------------------------------- */
/* Subscriptions                                                               */
/* -------------------------------------------------------------------------- */

/** Call `listener` whenever one of `keys` changes, from any context. */
export function onStoreChange(
  keys: Array<(typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS]>,
  listener: (changes: Record<string, chrome.storage.StorageChange>) => void
): () => void {
  const handler = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && keys.some((key) => key in changes)) listener(changes);
  };
  chrome.storage.onChanged.addListener(handler);
  return () => chrome.storage.onChanged.removeListener(handler);
}
