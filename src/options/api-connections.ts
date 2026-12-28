/**
 * The four API-key providers: what is saved, what has been proven to work, and the
 * steps that get a pasted key to a working translation.
 *
 * Paste a key and it is checked, the model list is loaded, a model is picked, tried
 * on a real sentence, and everything is saved. There is no Save button to forget.
 *
 * Not a React module on purpose. The checks run for seconds and overlap, and must
 * always see the current state, not the one from the render that started them.
 */

import { runtime } from '@/shared/browser-api';
import { API_PROVIDER_IDS, STORAGE_KEYS } from '@/shared/constants';
import { errorMessage, reportError } from '@/shared/logger';
import {
  onStoreChange,
  patchPreferences,
  readApiKeys,
  readDynamicModels,
  readPreferences,
  readProviderChecks,
  setApiKey,
  setDynamicModels,
  updateProviderCheck
} from '@/shared/store';
import type {
  ApiKeys,
  ApiProviderType,
  DynamicModelItem,
  DynamicModels,
  ModelSelectionMode,
  ProviderChecks,
  TranslationErrorCode,
  UserPreferences,
  ValidationResult
} from '@/shared/types';
import { fetchModelsFor } from './model-catalog';
import { checkModel, isFresh, type ModelVerdict } from './model-check';
import { autoCandidates, recommendModel } from './model-ranking';
import { Observable } from './observable';
import { toProblem, type Problem } from './problem';

/** Time to stop typing before a key is saved and checked. */
export const KEY_DEBOUNCE_MS = 700;

/** `unknown`: the check itself failed, which says nothing about the key. */
export type KeyStatus = 'empty' | 'checking' | 'valid' | 'rejected' | 'unknown';
export type ModelStatus = 'empty' | 'checking' | 'valid' | 'failed';

export interface ApiConnection {
  key: string;
  keyStatus: KeyStatus;
  keyProblem?: Problem;

  models: DynamicModelItem[];
  modelsLoading: boolean;
  modelsProblem?: Problem;

  model: string;
  /** Who chooses the model. */
  mode: ModelSelectionMode;
  /** What we would pick; marks the suggestion in the list. */
  recommended: string;
  modelStatus: ModelStatus;
  modelProblem?: Problem;
  /** The test sentence, translated. */
  sample?: string;
  /** The model being tried while automatic mode works through its shortlist. */
  trying?: string;
  /** How many further models automatic mode tried in vain. */
  alsoTried?: number;
  /** The model automatic mode moved away from. */
  switchedFrom?: string;
}

export interface ApiConnectionsState {
  loaded: boolean;
  providers: Record<ApiProviderType, ApiConnection>;
}

const BLANK: ApiConnection = {
  key: '',
  keyStatus: 'empty',
  models: [],
  modelsLoading: false,
  model: '',
  mode: 'auto',
  recommended: '',
  modelStatus: 'empty'
};

const NO_VERDICT: Partial<ApiConnection> = {
  modelProblem: undefined,
  sample: undefined,
  trying: undefined,
  alsoTried: undefined
};

/**
 * Failures that are about this model, so that another one may do better. Being
 * offline or having the key refused would only repeat itself with every model.
 */
const TRY_ANOTHER_MODEL: ReadonlySet<TranslationErrorCode> = new Set([
  'model-unavailable',
  'rate-limited',
  'provider-error',
  'refused'
]);

/** Enough of the key to notice that it changed, without storing it twice. */
function fingerprint(key: string): string {
  return key.slice(-6);
}

export function isConnected(connection: ApiConnection): boolean {
  return connection.keyStatus === 'valid' && connection.modelStatus === 'valid';
}

export function isChecking(connection: ApiConnection): boolean {
  return (
    connection.keyStatus === 'checking' ||
    connection.modelsLoading ||
    connection.modelStatus === 'checking'
  );
}

export class ApiConnections extends Observable<ApiConnectionsState> {
  /** Counts the runs per provider; only the latest may report anything. */
  private readonly runs: Partial<Record<ApiProviderType, number>> = {};
  private readonly unsavedKeys = new Map<ApiProviderType, ReturnType<typeof setTimeout>>();

  /** `onReady` is called each time a provider passes its test. */
  constructor(private readonly onReady: (provider: ApiProviderType) => void) {
    super({
      loaded: false,
      providers: Object.fromEntries(
        API_PROVIDER_IDS.map((id) => [id, BLANK])
      ) as ApiConnectionsState['providers']
    });
  }

  /** Load what is saved and check what is out of date. Returns the clean-up. */
  start(): () => void {
    void this.load().catch((error: unknown) => {
      reportError('load providers', error);
      this.publish({ ...this.getSnapshot(), loaded: true });
    });
    const stopListening = onStoreChange([STORAGE_KEYS.PROVIDER_CHECKS], (changes) =>
      this.recheckDisproven(changes[STORAGE_KEYS.PROVIDER_CHECKS].newValue as ProviderChecks)
    );
    window.addEventListener('pagehide', this.saveNow);

    return () => {
      stopListening();
      window.removeEventListener('pagehide', this.saveNow);
      this.saveNow();
      // Whatever is still running belongs to a page that is gone.
      API_PROVIDER_IDS.forEach((provider) => this.begin(provider));
    };
  }

  /* ------------------------------------------------------------ user actions */

  setKey(provider: ApiProviderType, value: string): void {
    const key = value.trim();
    // From this moment on, results for the previous key are of no interest.
    const run = this.begin(provider);
    this.patch(provider, {
      key,
      keyStatus: key ? 'checking' : 'empty',
      keyProblem: undefined,
      models: [],
      modelsLoading: false,
      modelsProblem: undefined,
      modelStatus: 'empty',
      switchedFrom: undefined,
      ...NO_VERDICT
    });

    clearTimeout(this.unsavedKeys.get(provider));
    this.unsavedKeys.set(
      provider,
      setTimeout(() => {
        this.saveKey(provider);
        if (key) void this.connect(provider, run);
      }, KEY_DEBOUNCE_MS)
    );
  }

  /** Naming a model is a decision, so it also turns automatic mode off. */
  setModel(provider: ApiProviderType, model: string): void {
    this.patch(provider, { model, mode: 'manual', modelStatus: 'empty', switchedFrom: undefined });
    this.savePreferences({
      selectedModels: { [provider]: model },
      modelSelection: { [provider]: 'manual' }
    });
    this.testAgain(provider);
  }

  setMode(provider: ApiProviderType, mode: ModelSelectionMode): void {
    this.patch(provider, { mode, switchedFrom: undefined });
    this.savePreferences({ modelSelection: { [provider]: mode } });
    const connection = this.of(provider);
    if (mode === 'manual') {
      // Stop a pick that is under way; it would replace the model just pinned.
      if (isChecking(connection)) this.testAgain(provider);
    } else if (connection.keyStatus === 'valid' && connection.models.length > 0) {
      // Asking for automatic is asking for our pick, not for the model of before.
      void this.pickModel(provider, this.begin(provider), undefined);
    } else {
      this.recheck(provider);
    }
  }

  /** Test the chosen model, along with whatever has not been settled before it. */
  private testAgain(provider: ApiProviderType): void {
    const { keyStatus, modelsLoading } = this.of(provider);
    if (keyStatus !== 'valid' || modelsLoading) this.recheck(provider);
    else void this.testModel(provider, this.begin(provider));
  }

  /** Check the key again, reload the list and test the model. */
  recheck(provider: ApiProviderType): void {
    void this.connect(provider, this.begin(provider));
  }

  /* ------------------------------------------------------------------- steps */

  private async connect(provider: ApiProviderType, run: number): Promise<void> {
    const { key } = this.of(provider);
    if (!key) return;
    this.patch(provider, { keyStatus: 'checking', keyProblem: undefined, ...NO_VERDICT });

    const keyProblem = await this.checkKey(provider, key);
    if (!this.isLatest(provider, run)) return;

    if (keyProblem) {
      const rejected = keyProblem.code === 'auth';
      this.patch(provider, {
        keyStatus: rejected ? 'rejected' : 'unknown',
        keyProblem,
        modelStatus: 'empty'
      });
      // Only a rejection is a verdict; anything else leaves the last one standing.
      if (rejected) void this.forgetCheck(provider);
      return;
    }

    this.patch(provider, { keyStatus: 'valid', modelsLoading: true, modelsProblem: undefined });
    const { model: current, mode } = this.of(provider);

    let models: DynamicModelItem[];
    try {
      models = await fetchModelsFor(provider, key);
    } catch (error) {
      if (!this.isLatest(provider, run)) return;
      this.patch(provider, { modelsLoading: false, modelsProblem: toProblem(error) });
      // The list is a convenience. A model that is already chosen can do without it.
      if (current) await this.testModel(provider, run);
      return;
    }
    if (!this.isLatest(provider, run)) return;

    this.showModels(provider, models);
    setDynamicModels(provider, models).catch((error: unknown) => reportError('save models', error));

    // A model the user pinned is tested as it is, even when the provider no longer
    // lists it. Replacing it would defeat the point of pinning it.
    if (mode === 'manual') await this.testModel(provider, run);
    else await this.pickModel(provider, run, current || undefined);
  }

  /** Why the key cannot be used, or undefined when it can. */
  private async checkKey(provider: ApiProviderType, key: string): Promise<Problem | undefined> {
    try {
      const verdict = await runtime.sendMessage<ValidationResult | undefined>({
        type: 'VALIDATE_API_KEY',
        payload: { provider, apiKey: key }
      });
      if (verdict?.valid) return undefined;
      return { code: verdict?.errorCode ?? 'unknown', detail: verdict?.error };
    } catch (error) {
      return { code: 'unknown', detail: errorMessage(error) };
    }
  }

  /** Test exactly the chosen model. */
  private async testModel(provider: ApiProviderType, run: number): Promise<void> {
    const { key, model } = this.of(provider);
    if (!model) {
      this.patch(provider, { modelStatus: 'empty', ...NO_VERDICT });
      return;
    }
    this.patch(provider, { modelStatus: 'checking', ...NO_VERDICT });

    const verdict = await checkModel(provider, model, key);
    if (this.isLatest(provider, run)) this.showVerdict(provider, model, verdict);
  }

  /** Work down the shortlist until a model answers. */
  private async pickModel(
    provider: ApiProviderType,
    run: number,
    current: string | undefined
  ): Promise<void> {
    const { key, models } = this.of(provider);
    const candidates = autoCandidates(provider, models, current);
    let firstFailure: ModelVerdict | undefined;
    let tried = 0;

    for (const candidate of candidates) {
      this.patch(provider, { modelStatus: 'checking', ...NO_VERDICT, trying: candidate.label });

      const verdict = await checkModel(provider, candidate.value, key);
      if (!this.isLatest(provider, run)) return;
      tried += 1;

      if (verdict.ok) {
        this.savePreferences({ selectedModels: { [provider]: candidate.value } });
        // Moving off a model someone was using is not something to do quietly.
        const moved = current !== undefined && current !== candidate.value;
        const label = models.find((model) => model.value === current)?.label ?? current;
        this.patch(provider, { switchedFrom: moved ? label : undefined });
        this.showVerdict(provider, candidate.value, verdict);
        return;
      }

      firstFailure ??= verdict;
      const { code } = verdict.problem;
      // A model already in use is given up only when it is gone. A limit or a hiccup
      // passes, and its replacement may cost more.
      if (candidate.value === current && code !== 'model-unavailable') break;
      if (!TRY_ANOTHER_MODEL.has(code)) break;
    }

    if (!firstFailure) {
      this.patch(provider, { modelStatus: 'empty', ...NO_VERDICT });
      return;
    }

    // Nothing answered. Stay on what was there, or on the best guess: if it was a
    // quota that ran out, translations start working again by themselves.
    const { model: previous } = this.of(provider);
    const model = previous || candidates[0].value;
    if (!previous) this.savePreferences({ selectedModels: { [provider]: model } });
    this.showVerdict(provider, model, firstFailure, tried - 1);
  }

  private showVerdict(
    provider: ApiProviderType,
    model: string,
    verdict: ModelVerdict,
    alsoTried = 0
  ): void {
    const problem = verdict.ok ? undefined : verdict.problem;
    const sample = verdict.ok ? verdict.sample : undefined;
    this.patch(provider, {
      ...NO_VERDICT,
      model,
      modelStatus: verdict.ok ? 'valid' : 'failed',
      modelProblem: problem,
      sample,
      alsoTried: alsoTried || undefined
    });

    updateProviderCheck(provider, {
      keyFingerprint: fingerprint(this.of(provider).key),
      keyValid: true,
      model,
      modelValid: verdict.ok,
      modelError: problem?.detail,
      sample,
      checkedAt: Date.now()
    }).catch((error: unknown) => reportError('save provider check', error));

    if (verdict.ok) this.onReady(provider);
  }

  private showModels(provider: ApiProviderType, models: DynamicModelItem[]): void {
    this.patch(provider, {
      models,
      modelsLoading: false,
      modelsProblem: undefined,
      recommended: recommendModel(provider, models)
    });
  }

  /* ----------------------------------------------------------------- loading */

  private async load(): Promise<void> {
    const [keys, preferences, catalogues, checks] = await Promise.all([
      readApiKeys(),
      readPreferences(),
      readDynamicModels(),
      readProviderChecks()
    ]);

    const providers = { ...this.getSnapshot().providers };
    for (const provider of API_PROVIDER_IDS) {
      providers[provider] = restore(provider, keys, preferences, catalogues, checks);
    }
    this.publish({ loaded: true, providers });

    for (const provider of API_PROVIDER_IDS) {
      const connection = providers[provider];
      if (!connection.key) continue;
      // Proven recently, so there is nothing to test; only the list may be missing.
      if (!isConnected(connection)) this.recheck(provider);
      else if (connection.models.length === 0) void this.loadModelsOnly(provider);
    }
  }

  private async loadModelsOnly(provider: ApiProviderType): Promise<void> {
    const run = this.begin(provider);
    this.patch(provider, { modelsLoading: true });
    try {
      const models = await fetchModelsFor(provider, this.of(provider).key);
      if (!this.isLatest(provider, run)) return;
      this.showModels(provider, models);
      await setDynamicModels(provider, models);
    } catch (error) {
      if (!this.isLatest(provider, run)) return;
      this.patch(provider, { modelsLoading: false, modelsProblem: toProblem(error) });
    }
  }

  /**
   * A real translation failed in a way that disproves our tick mark, and the worker
   * took the verdict back. Its mark is a verdict without a date.
   */
  private recheckDisproven(checks: ProviderChecks | undefined): void {
    for (const provider of API_PROVIDER_IDS) {
      const check = checks?.[provider];
      const connection = this.of(provider);
      const disproven = check && !check.modelValid && check.checkedAt === undefined;
      if (disproven && isConnected(connection) && check.model === connection.model) {
        this.recheck(provider);
      }
    }
  }

  /* ------------------------------------------------------------------ saving */

  private saveNow = (): void => {
    [...this.unsavedKeys.keys()].forEach((provider) => this.saveKey(provider));
  };

  private saveKey(provider: ApiProviderType): void {
    clearTimeout(this.unsavedKeys.get(provider));
    this.unsavedKeys.delete(provider);
    const { key } = this.of(provider);
    setApiKey(provider, key).catch((error: unknown) => reportError('save API key', error));
    if (!key) void this.forgetCheck(provider);
  }

  private savePreferences(patch: Partial<UserPreferences>): void {
    patchPreferences(patch).catch((error: unknown) => reportError('save preferences', error));
  }

  private async forgetCheck(provider: ApiProviderType): Promise<void> {
    try {
      await updateProviderCheck(provider, null);
    } catch (error) {
      reportError('forget provider check', error);
    }
  }

  /* ------------------------------------------------------------------- state */

  private begin(provider: ApiProviderType): number {
    const run = (this.runs[provider] ?? 0) + 1;
    this.runs[provider] = run;
    return run;
  }

  private isLatest(provider: ApiProviderType, run: number): boolean {
    return this.runs[provider] === run;
  }

  private of(provider: ApiProviderType): ApiConnection {
    return this.getSnapshot().providers[provider];
  }

  private patch(provider: ApiProviderType, changes: Partial<ApiConnection>): void {
    const state = this.getSnapshot();
    this.publish({
      ...state,
      providers: { ...state.providers, [provider]: { ...state.providers[provider], ...changes } }
    });
  }
}

/** What to show before anything has been checked in this visit. */
function restore(
  provider: ApiProviderType,
  keys: ApiKeys,
  preferences: UserPreferences,
  catalogues: DynamicModels,
  checks: ProviderChecks
): ApiConnection {
  const key = keys[provider]?.trim() ?? '';
  const models = catalogues[provider] ?? [];
  const model = preferences.selectedModels[provider] ?? '';
  const check = checks[provider];
  const proven =
    Boolean(key && model) &&
    isFresh(check) &&
    check?.keyFingerprint === fingerprint(key) &&
    check.model === model &&
    check.keyValid &&
    check.modelValid;

  return {
    ...BLANK,
    key,
    model,
    models,
    mode: preferences.modelSelection[provider] ?? 'auto',
    recommended: recommendModel(provider, models),
    keyStatus: proven ? 'valid' : key ? 'checking' : 'empty',
    modelStatus: proven ? 'valid' : 'empty',
    sample: proven ? check?.sample : undefined
  };
}
