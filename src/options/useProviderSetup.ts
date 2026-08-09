/**
 * Connection state for every provider.
 *
 * The design goal is that a provider becomes usable without the user
 * understanding anything about it: paste a key and the extension verifies it,
 * loads the catalogue, picks a sensible model, proves that model actually
 * translates, and saves the lot. Nothing waits on a Save button, because a
 * first-time user has no reason to know one is required.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { runtime, storage } from '@/shared/browser-api';
import { DEFAULT_PREFERENCES, PROVIDERS, PROVIDER_IDS, STORAGE_KEYS } from '@/shared/constants';
import { errorMessage, reportError } from '@/shared/logger';
import { autoCandidates, fetchModelsFor, recommendModel } from './model-catalog';
import type {
  ApiKeys,
  ConnectionStatus,
  DynamicModelItem,
  DynamicModels,
  ModelCheckResult,
  ModelSelectionMode,
  ProviderChecks,
  ProviderType,
  UserPreferences,
  ValidationResult
} from '@/shared/types';

/** Time to stop typing before a key is saved and checked. */
const KEY_DEBOUNCE_MS = 700;

const KEY_CHECK_TIMEOUT_MS = 25_000;
const MODEL_CHECK_TIMEOUT_MS = 40_000;

/**
 * How long a passing probe is trusted.
 *
 * Without an expiry a provider retired months ago still shows a green tick,
 * because the cache was written back when it worked. A week keeps the cost at
 * roughly one probe per provider per week while still catching a retirement.
 */
const CHECK_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export interface ProviderState {
  key: string;
  keyStatus: ConnectionStatus;
  keyError?: string;

  models: DynamicModelItem[];
  modelsLoading: boolean;
  modelsError?: string;

  model: string;
  /** What the extension would pick on its own; used to mark the suggestion. */
  recommended: string;
  modelStatus: ConnectionStatus;
  modelError?: string;
  /** The probe sentence translated, shown as proof the pair works. */
  sample?: string;
  /** Label of the model being probed while the auto-pick walks its shortlist. */
  trying?: string;
  /** How many further models the auto-pick tried before giving up. */
  autoTried?: number;
  /** Who chooses the model for this provider. */
  mode: ModelSelectionMode;
  /** Model the auto-pick moved away from, so the change can be announced. */
  switchedFrom?: string;
}

export type ProviderStates = Record<ProviderType, ProviderState>;

function blankState(): ProviderState {
  return {
    key: '',
    keyStatus: 'empty',
    models: [],
    modelsLoading: false,
    model: '',
    recommended: '',
    modelStatus: 'empty',
    mode: 'auto'
  };
}

function initialStates(): ProviderStates {
  return Object.fromEntries(PROVIDER_IDS.map((id) => [id, blankState()])) as ProviderStates;
}

/** Enough of the key to notice it changed, without storing the key twice. */
function fingerprint(key: string): string {
  return key.trim().slice(-6);
}

/**
 * Providers answer a rejected request with several hundred words of quota
 * tables and documentation links. The first sentence carries the reason; the
 * rest buries it and pushes the rest of the card off screen.
 */
function condense(message: string | undefined, fallback: string): string {
  const text = (message ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return fallback;

  const sentenceEnd = text.search(/\.\s/);
  const head = sentenceEnd > 20 ? text.slice(0, sentenceEnd + 1) : text;
  return head.length > 200 ? `${head.slice(0, 199)}…` : head;
}

/** A provider is usable only when both the key and the model have been proven. */
export function isProviderReady(state: ProviderState): boolean {
  return state.keyStatus === 'valid' && state.modelStatus === 'valid';
}

/**
 * Merge into stored preferences instead of overwriting them, so a write from
 * this page cannot clobber a field the popup or side panel just changed.
 */
async function patchPreferences(patch: Partial<UserPreferences>): Promise<void> {
  const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
  const current = { ...DEFAULT_PREFERENCES, ...(data.preferences ?? {}) };
  await storage.set({ [STORAGE_KEYS.PREFERENCES]: { ...current, ...patch } });
}

async function patchSelectedModel(
  provider: ProviderType,
  model: string,
  mode?: ModelSelectionMode
): Promise<void> {
  const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
  const current = { ...DEFAULT_PREFERENCES, ...(data.preferences ?? {}) };
  await storage.set({
    [STORAGE_KEYS.PREFERENCES]: {
      ...current,
      selectedModels: { ...current.selectedModels, [provider]: model },
      modelSelection: mode
        ? { ...current.modelSelection, [provider]: mode }
        : current.modelSelection
    }
  });
}

export function useProviderSetup(targetLang: string, onProviderReady?: (p: ProviderType) => void) {
  const [states, setStates] = useState<ProviderStates>(initialStates);
  const [loaded, setLoaded] = useState(false);

  const debounceTimers = useRef<Partial<Record<ProviderType, number>>>({});
  /** Guards against a slow check overwriting the result of a newer one. */
  const runToken = useRef<Partial<Record<ProviderType, number>>>({});
  const targetLangRef = useRef(targetLang);
  const readyCallback = useRef(onProviderReady);

  useEffect(() => {
    targetLangRef.current = targetLang;
  }, [targetLang]);

  useEffect(() => {
    readyCallback.current = onProviderReady;
  }, [onProviderReady]);

  const patch = useCallback((provider: ProviderType, changes: Partial<ProviderState>) => {
    setStates((current) => ({ ...current, [provider]: { ...current[provider], ...changes } }));
  }, []);

  const rememberCheck = useCallback(async (provider: ProviderType, next: Partial<ProviderChecks[ProviderType]>) => {
    try {
      const data = await storage.get<{ providerChecks: ProviderChecks }>([
        STORAGE_KEYS.PROVIDER_CHECKS
      ]);
      const checks = data.providerChecks ?? {};
      const previous = checks[provider] ?? {
        keyFingerprint: '',
        keyValid: false,
        model: '',
        modelValid: false
      };
      await storage.set({
        [STORAGE_KEYS.PROVIDER_CHECKS]: { ...checks, [provider]: { ...previous, ...next } }
      });
    } catch (error) {
      reportError('cache provider check', error);
    }
  }, []);

  /* ------------------------------------------------------------------ probe */

  /** One real translation through the provider. Never throws. */
  const probe = useCallback(
    async (provider: ProviderType, key: string, model: string): Promise<ModelCheckResult> => {
      try {
        return await runtime.sendMessage<ModelCheckResult>(
          {
            type: 'VALIDATE_MODEL',
            payload: { provider, apiKey: key, model, targetLang: targetLangRef.current }
          },
          MODEL_CHECK_TIMEOUT_MS
        );
      } catch (error) {
        return { ok: false, error: errorMessage(error, 'The check did not complete.') };
      }
    },
    []
  );

  /** Record a verdict on screen and in the cache. */
  const applyVerdict = useCallback(
    (
      provider: ProviderType,
      key: string,
      model: string,
      result: ModelCheckResult,
      autoTried?: number
    ) => {
      const ok = Boolean(result?.ok);
      const reason = ok ? undefined : condense(result?.error, 'This model did not respond.');

      patch(provider, {
        model,
        trying: undefined,
        autoTried: ok ? undefined : autoTried,
        modelStatus: ok ? 'valid' : 'invalid',
        modelError: reason,
        sample: ok ? result.sample : undefined
      });

      void rememberCheck(provider, {
        keyFingerprint: fingerprint(key),
        keyValid: true,
        model,
        modelValid: ok,
        modelError: reason,
        sample: ok ? result.sample : undefined,
        checkedAt: Date.now()
      });

      if (ok) readyCallback.current?.(provider);
    },
    [patch, rememberCheck]
  );

  /** Check one specific model. Used when the user names it, so no substitutions. */
  const verifyModel = useCallback(
    async (provider: ProviderType, key: string, model: string, token: number) => {
      if (!model) {
        patch(provider, {
          modelStatus: 'empty',
          modelError: undefined,
          sample: undefined,
          trying: undefined,
          autoTried: undefined
        });
        return;
      }

      patch(provider, {
        modelStatus: 'checking',
        modelError: undefined,
        sample: undefined,
        trying: undefined,
        autoTried: undefined,
        switchedFrom: undefined
      });

      const result = await probe(provider, key, model);
      if (runToken.current[provider] !== token) return;

      applyVerdict(provider, key, model, result);
    },
    [applyVerdict, patch, probe]
  );

  /**
   * Pick a model on the user's behalf and keep going until one answers.
   *
   * The first choice is a guess made from the model's name, and a name cannot
   * tell us that a model was retired, is missing from this account's plan, or
   * is capped at zero free requests. Stopping at the first refusal would leave
   * a first-time user staring at a quota table with nothing to do about it.
   */
  const autoSelectModel = useCallback(
    async (
      provider: ProviderType,
      key: string,
      models: DynamicModelItem[],
      preferred: string | undefined,
      token: number
    ) => {
      const candidates = autoCandidates(provider, models, preferred);

      if (candidates.length === 0) {
        patch(provider, {
          modelStatus: 'empty',
          modelError: undefined,
          sample: undefined,
          trying: undefined,
          switchedFrom: undefined
        });
        return;
      }

      let firstResult: ModelCheckResult | undefined;

      for (const candidate of candidates) {
        patch(provider, {
          model: candidate.value,
          trying: candidate.label,
          modelStatus: 'checking',
          modelError: undefined,
          sample: undefined,
          autoTried: undefined,
          switchedFrom: undefined
        });

        const result = await probe(provider, key, candidate.value);
        if (runToken.current[provider] !== token) return;

        firstResult ??= result;

        if (result?.ok) {
          applyVerdict(provider, key, candidate.value, result);
          void patchSelectedModel(provider, candidate.value);

          // Moving off a model the user was already on is not something to do
          // quietly — they need to know which model is running now, and why.
          if (preferred && preferred !== candidate.value) {
            const previous = models.find((model) => model.value === preferred);
            patch(provider, { switchedFrom: previous?.label ?? preferred });
          }
          return;
        }
      }

      // Nothing answered. Restore the best guess so the selection in the
      // dropdown matches the error shown beneath it, and report the rest.
      const best = candidates[0];
      applyVerdict(provider, key, best.value, firstResult ?? { ok: false }, candidates.length - 1);
      void patchSelectedModel(provider, best.value);
    },
    [applyVerdict, patch, probe]
  );

  /**
   * Refresh only the catalogue, leaving the verified key and model alone.
   *
   * Needed when the cached checks vouch for a provider but the stored model
   * list is empty — otherwise the dropdown renders with no options and the user
   * cannot switch models even though everything else works.
   */
  const loadCatalogueOnly = useCallback(
    async (provider: ProviderType, key: string) => {
      patch(provider, { modelsLoading: true });
      try {
        const models = await fetchModelsFor(provider, key);
        patch(provider, {
          models,
          modelsLoading: false,
          modelsError: undefined,
          recommended: recommendModel(provider, models)
        });

        const stored = await storage.get<{ dynamicModels: DynamicModels }>([
          STORAGE_KEYS.DYNAMIC_MODELS
        ]);
        await storage.set({
          [STORAGE_KEYS.DYNAMIC_MODELS]: { ...(stored.dynamicModels ?? {}), [provider]: models }
        });
      } catch (error) {
        patch(provider, {
          modelsLoading: false,
          modelsError: errorMessage(error, 'Could not load the model list.')
        });
      }
    },
    [patch]
  );

  /**
   * Full pipeline for one provider: check the key, load its catalogue, pick a
   * model if none is chosen, then prove that model works.
   */
  const connect = useCallback(
    async (provider: ProviderType, rawKey: string) => {
      const key = rawKey.trim();
      const token = (runToken.current[provider] ?? 0) + 1;
      runToken.current[provider] = token;

      if (!key) {
        patch(provider, {
          keyStatus: 'empty',
          keyError: undefined,
          modelStatus: 'empty',
          modelError: undefined,
          sample: undefined,
          trying: undefined,
          autoTried: undefined
        });
        void rememberCheck(provider, { keyFingerprint: '', keyValid: false, modelValid: false });
        return;
      }

      patch(provider, { keyStatus: 'checking', keyError: undefined });

      let verdict: ValidationResult;
      try {
        verdict = await runtime.sendMessage<ValidationResult>(
          { type: 'VALIDATE_API_KEY', payload: { provider, apiKey: key } },
          KEY_CHECK_TIMEOUT_MS
        );
      } catch (error) {
        verdict = { valid: false, error: errorMessage(error, 'The check did not complete.') };
      }

      if (runToken.current[provider] !== token) return;

      if (!verdict?.valid) {
        const reason = condense(verdict?.error, 'This key was rejected.');
        patch(provider, {
          keyStatus: 'invalid',
          keyError: reason,
          modelStatus: 'empty',
          modelError: undefined,
          sample: undefined,
          trying: undefined,
          autoTried: undefined
        });
        void rememberCheck(provider, {
          keyFingerprint: fingerprint(key),
          keyValid: false,
          keyError: reason,
          modelValid: false
        });
        return;
      }

      patch(provider, { keyStatus: 'valid', keyError: undefined, modelsLoading: true });

      let models: DynamicModelItem[] = [];
      try {
        models = await fetchModelsFor(provider, key);
      } catch (error) {
        if (runToken.current[provider] !== token) return;
        patch(provider, {
          modelsLoading: false,
          modelsError: errorMessage(error, 'Could not load the model list.')
        });
        return;
      }

      if (runToken.current[provider] !== token) return;

      const recommended = recommendModel(provider, models);
      const existing = states[provider]?.model ?? '';
      const stillListed = Boolean(existing) && models.some((m) => m.value === existing);
      const manual = (states[provider]?.mode ?? 'auto') === 'manual';

      patch(provider, { models, modelsLoading: false, modelsError: undefined, recommended });

      void storage
        .get<{ dynamicModels: DynamicModels }>([STORAGE_KEYS.DYNAMIC_MODELS])
        .then((data) =>
          storage.set({
            [STORAGE_KEYS.DYNAMIC_MODELS]: { ...(data.dynamicModels ?? {}), [provider]: models }
          })
        )
        .catch((error: unknown) => reportError('cache models', error));

      // A pinned model is checked and reported as-is. Substituting something
      // else would defeat the point of pinning it. The exception is a model
      // the provider has dropped from its catalogue entirely: there is nothing
      // left to pin, so fall through and let the auto-pick announce the move.
      if (manual && stillListed) {
        await verifyModel(provider, key, existing, token);
        return;
      }

      await autoSelectModel(provider, key, models, existing || undefined, token);
    },
    [autoSelectModel, patch, rememberCheck, states, verifyModel]
  );

  /* ------------------------------------------------------------------ input */

  const setKey = useCallback(
    (provider: ProviderType, value: string) => {
      const key = value.trim();
      patch(provider, {
        key,
        keyStatus: key ? 'checking' : 'empty',
        keyError: undefined,
        modelError: undefined,
        sample: undefined,
        trying: undefined,
        autoTried: undefined
      });

      const pending = debounceTimers.current[provider];
      if (pending) clearTimeout(pending);

      debounceTimers.current[provider] = window.setTimeout(() => {
        void storage
          .get<{ apiKeys: ApiKeys }>([STORAGE_KEYS.API_KEYS])
          .then((data) => {
            const keys = { ...(data.apiKeys ?? {}) };
            if (key) keys[provider] = key;
            else delete keys[provider];
            return storage.set({ [STORAGE_KEYS.API_KEYS]: keys });
          })
          .then(() => connect(provider, key))
          .catch((error: unknown) => reportError('save api key', error));
      }, KEY_DEBOUNCE_MS);
    },
    [connect, patch]
  );

  /**
   * Naming a model is itself a decision, so it pins the provider to manual.
   * Otherwise the next check could quietly replace the model the user just
   * went looking for.
   */
  const setModel = useCallback(
    (provider: ProviderType, model: string) => {
      patch(provider, { model, mode: 'manual', switchedFrom: undefined });
      void patchSelectedModel(provider, model, 'manual');

      const token = (runToken.current[provider] ?? 0) + 1;
      runToken.current[provider] = token;
      void verifyModel(provider, states[provider]?.key ?? '', model, token);
    },
    [patch, states, verifyModel]
  );

  /** Hand the choice back to the extension and re-pick from scratch. */
  const setMode = useCallback(
    (provider: ProviderType, mode: ModelSelectionMode) => {
      const state = states[provider];
      patch(provider, { mode, switchedFrom: undefined });

      void storage
        .get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES])
        .then((data) => {
          const current = { ...DEFAULT_PREFERENCES, ...(data.preferences ?? {}) };
          return storage.set({
            [STORAGE_KEYS.PREFERENCES]: {
              ...current,
              modelSelection: { ...current.modelSelection, [provider]: mode }
            }
          });
        })
        .catch((error: unknown) => reportError('save model mode', error));

      // Switching to automatic is a request to be moved onto whatever works,
      // so re-run the pick rather than leaving the old choice in place.
      if (mode === 'auto' && state?.key && state.models.length > 0) {
        const token = (runToken.current[provider] ?? 0) + 1;
        runToken.current[provider] = token;
        void autoSelectModel(provider, state.key, state.models, undefined, token);
      }
    },
    [autoSelectModel, patch, states]
  );

  /** Reload the catalogue and re-check. A pinned model stays pinned. */
  const refresh = useCallback(
    (provider: ProviderType) => {
      void connect(provider, states[provider]?.key ?? '');
    },
    [connect, states]
  );

  const retryModel = useCallback(
    (provider: ProviderType) => {
      const state = states[provider];
      if (!state) return;
      const token = (runToken.current[provider] ?? 0) + 1;
      runToken.current[provider] = token;
      void verifyModel(provider, state.key, state.model, token);
    },
    [states, verifyModel]
  );

  /* ------------------------------------------------------------------- load */

  useEffect(() => {
    let cancelled = false;
    const timers = debounceTimers.current;

    const load = async () => {
      try {
        const data = await storage.get<{
          apiKeys: ApiKeys;
          preferences: UserPreferences;
          dynamicModels: DynamicModels;
          providerChecks: ProviderChecks;
        }>([
          STORAGE_KEYS.API_KEYS,
          STORAGE_KEYS.PREFERENCES,
          STORAGE_KEYS.DYNAMIC_MODELS,
          STORAGE_KEYS.PROVIDER_CHECKS
        ]);

        if (cancelled) return;

        const keys = data.apiKeys ?? {};
        const preferences = { ...DEFAULT_PREFERENCES, ...(data.preferences ?? {}) };
        const catalogues = data.dynamicModels ?? {};
        const checks = data.providerChecks ?? {};

        const restored = initialStates();
        const needsWork: ProviderType[] = [];
        const catalogueOnly: ProviderType[] = [];

        const now = Date.now();

        for (const provider of PROVIDER_IDS) {
          const key = keys[provider]?.trim() ?? '';
          const models = catalogues[provider] ?? [];
          const model = preferences.selectedModels?.[provider] ?? '';
          const mode = preferences.modelSelection?.[provider] ?? 'auto';
          const cached = checks[provider];
          // A verdict older than the TTL is not evidence any more: the model
          // may have been retired in the meantime. Re-run rather than trust it.
          const fresh = cached?.checkedAt != null && now - cached.checkedAt < CHECK_TTL_MS;
          const cacheFits =
            cached &&
            fresh &&
            key &&
            cached.keyFingerprint === fingerprint(key) &&
            cached.model === model;

          restored[provider] = {
            mode,
            key,
            keyStatus: !key ? 'empty' : cacheFits && cached.keyValid ? 'valid' : 'checking',
            keyError: cacheFits && !cached.keyValid ? cached.keyError : undefined,
            models,
            modelsLoading: false,
            model,
            recommended: recommendModel(provider, models),
            modelStatus: !model
              ? 'empty'
              : cacheFits
                ? cached.modelValid
                  ? 'valid'
                  : 'invalid'
                : 'checking',
            modelError: cacheFits && !cached.modelValid ? cached.modelError : undefined,
            sample: cacheFits && cached.modelValid ? cached.sample : undefined
          };

          // Re-run only what the cache cannot vouch for.
          if (key && !(cacheFits && cached.keyValid && cached.modelValid)) {
            needsWork.push(provider);
          } else if (key && models.length === 0) {
            // Fully verified, but the catalogue was never cached — fetch the
            // list so the dropdown is not empty. No paid probe is repeated.
            catalogueOnly.push(provider);
          }
        }

        setStates(restored);
        setLoaded(true);

        // OpenRouter's catalogue is public, so it can be warmed with no key.
        if (!keys.openrouter && (catalogues.openrouter ?? []).length === 0) {
          void fetchModelsFor('openrouter', '')
            .then((models) => {
              if (!cancelled) {
                patch('openrouter', { models, recommended: recommendModel('openrouter', models) });
              }
            })
            .catch(() => undefined);
        }

        for (const provider of needsWork) {
          void connect(provider, keys[provider] ?? '');
        }

        for (const provider of catalogueOnly) {
          void loadCatalogueOnly(provider, keys[provider] ?? '');
        }
      } catch (error) {
        reportError('load provider setup', error);
        if (!cancelled) setLoaded(true);
      }
    };

    void load();
    return () => {
      cancelled = true;
      for (const timer of Object.values(timers)) {
        if (timer) clearTimeout(timer);
      }
    };
    // Runs once: `connect` closes over `states`, but the load path passes the
    // freshly read values explicitly, so a stale closure cannot affect it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const anyConfigured = PROVIDER_IDS.some((id) => states[id].key.length > 0);
  const readyProviders = PROVIDER_IDS.filter((id) => isProviderReady(states[id]));

  return {
    states,
    loaded,
    anyConfigured,
    readyProviders,
    providerLabel: (id: ProviderType) => PROVIDERS[id].displayName,
    setKey,
    setModel,
    setMode,
    refresh,
    retryModel,
    patchPreferences
  };
}
