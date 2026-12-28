/** The settings a translation form needs, kept in step with every other page. */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { runtime } from '../browser-api';
import {
  DEFAULT_PREFERENCES,
  LOCAL_PROVIDER_IDS,
  PROVIDER_IDS,
  STORAGE_KEYS,
  isLocalProvider
} from '../constants';
import { getTranslations, type LanguageCode, type TranslationKeys } from '../i18n';
import { reportError } from '../logger';
import { getProviderReadiness, type Readiness } from '../readiness';
import {
  normalizePreferences,
  onStoreChange,
  patchPreferences,
  readApiKeys,
  readLocalStatus,
  readPreferences,
  type PreferencesPatch
} from '../store';
import type {
  ApiKeys,
  ExtensionMessage,
  LocalStatusSnapshot,
  ProviderType,
  UserPreferences
} from '../types';
import { useDocumentLanguage } from '../useLanguage';

interface StoredSettings {
  preferences: UserPreferences;
  apiKeys: ApiKeys;
  localStatus?: LocalStatusSnapshot;
}

export interface TranslationSettings {
  loading: boolean;
  preferences: UserPreferences;
  language: LanguageCode;
  t: TranslationKeys;
  readiness: Record<ProviderType, Readiness>;
  anyReady: boolean;
  /** The local tools are being looked at, so a "not ready" may be about to change. */
  checkingLocal: boolean;
  /** `refresh` skips the worker's cached answer. */
  checkLocal: (refresh: boolean) => Promise<void>;
  save: (patch: PreferencesPatch) => void;
}

export function useTranslationSettings(): TranslationSettings {
  const [loading, setLoading] = useState(true);
  const [stored, setStored] = useState<StoredSettings>({
    preferences: DEFAULT_PREFERENCES,
    apiKeys: {}
  });
  const [checkingLocal, setCheckingLocal] = useState(false);

  const load = useCallback(async () => {
    try {
      const [preferences, apiKeys, localStatus] = await Promise.all([
        readPreferences(),
        readApiKeys(),
        readLocalStatus()
      ]);
      setStored({ preferences, apiKeys, localStatus });
    } catch (error) {
      reportError('load settings', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return onStoreChange(
      [STORAGE_KEYS.PREFERENCES, STORAGE_KEYS.API_KEYS, STORAGE_KEYS.LOCAL_STATUS],
      (changes) =>
        setStored((current) => {
          const next = { ...current };
          if (STORAGE_KEYS.PREFERENCES in changes) {
            next.preferences = normalizePreferences(changes[STORAGE_KEYS.PREFERENCES].newValue);
          }
          if (STORAGE_KEYS.API_KEYS in changes) {
            next.apiKeys = (changes[STORAGE_KEYS.API_KEYS].newValue as ApiKeys) ?? {};
          }
          if (STORAGE_KEYS.LOCAL_STATUS in changes) {
            next.localStatus = changes[STORAGE_KEYS.LOCAL_STATUS].newValue as LocalStatusSnapshot;
          }
          return next;
        })
    );
  }, [load]);

  const readiness = useMemo(
    () =>
      Object.fromEntries(
        PROVIDER_IDS.map((id) => [id, getProviderReadiness(id, stored)])
      ) as Record<ProviderType, Readiness>,
    [stored]
  );
  const anyReady = PROVIDER_IDS.some((id) => readiness[id].ready);

  const checkLocal = useCallback(async (refresh: boolean) => {
    setCheckingLocal(true);
    try {
      // The answer also lands in storage, but only when it differs from before.
      const status = await runtime.sendMessage<LocalStatusSnapshot | undefined>({
        type: 'GET_LOCAL_STATUS',
        payload: { refresh }
      } satisfies ExtensionMessage);
      if (status?.bridge) setStored((current) => ({ ...current, localStatus: status }));
    } catch (error) {
      reportError('check local tools', error);
    } finally {
      setCheckingLocal(false);
    }
  }, []);

  // Asking may start the bridge, so only when the answer matters here: a tool is
  // in use, or someone who connected this computer may have fixed one since.
  const { localStatus } = stored;
  const connected = localStatus !== undefined && localStatus.bridge !== 'permission-needed';
  const needsLocalStatus =
    !loading &&
    (!anyReady ||
      isLocalProvider(stored.preferences.defaultProvider) ||
      (connected && LOCAL_PROVIDER_IDS.some((id) => !readiness[id].ready)));
  useEffect(() => {
    if (needsLocalStatus) void checkLocal(false);
  }, [needsLocalStatus, checkLocal]);

  const save = useCallback(
    (patch: PreferencesPatch) => {
      setStored((current) => ({ ...current, preferences: { ...current.preferences, ...patch } }));
      patchPreferences(patch).catch((error: unknown) => {
        reportError('save preference', error);
        void load();
      });
    },
    [load]
  );

  const { language } = stored.preferences;
  useDocumentLanguage(language);

  return {
    loading,
    preferences: stored.preferences,
    language,
    t: getTranslations(language),
    readiness,
    anyReady,
    checkingLocal,
    checkLocal,
    save
  };
}
