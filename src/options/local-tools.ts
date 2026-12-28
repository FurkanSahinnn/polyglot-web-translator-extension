/**
 * The command-line tools on this computer: the browser permission, the bridge, each
 * tool's state, its models and its test translation.
 *
 * The worker owns the status and keeps it in storage; this follows it and asks for
 * a new one. Like `api-connections.ts` it is no React module, for the same reasons.
 */

import { requestBridgePermission } from '@/shared/bridge-access';
import { runtime } from '@/shared/browser-api';
import { LOCAL_PROVIDER_IDS, STORAGE_KEYS } from '@/shared/constants';
import { errorMessage, reportError } from '@/shared/logger';
import {
  onStoreChange,
  patchPreferences,
  readDynamicModels,
  readLocalStatus,
  readPreferences,
  readProviderChecks,
  updateProviderCheck
} from '@/shared/store';
import type {
  BridgeState,
  DynamicModelItem,
  LocalModelsResponse,
  LocalProviderType,
  LocalStatusSnapshot
} from '@/shared/types';
import { checkModel, isFresh } from './model-check';
import { Observable } from './observable';
import type { Problem } from './problem';

const RESTART_GRACE_MS = 8_000;

export type PermissionStep =
  | 'idle'
  /** The browser is showing its question. */
  | 'asking'
  | 'denied'
  /** Allowed. In Chrome the extension is about to reload and take this page with it. */
  | 'starting';

export interface LocalTest {
  status: 'idle' | 'running' | 'passed' | 'failed';
  sample?: string;
  problem?: Problem;
}

export interface LocalModels {
  items: DynamicModelItem[];
  /** What the tool uses when nothing is chosen. */
  defaultModel?: string;
  loading: boolean;
  problem?: Problem;
}

export interface LocalToolsState {
  loaded: boolean;
  status?: LocalStatusSnapshot;
  /** A check the user asked for. Background checks do not show. */
  checking: boolean;
  permission: PermissionStep;
  tests: Record<LocalProviderType, LocalTest>;
  models: Record<LocalProviderType, LocalModels>;
}

function forEachTool<T>(value: (tool: LocalProviderType) => T): Record<LocalProviderType, T> {
  return Object.fromEntries(LOCAL_PROVIDER_IDS.map((tool) => [tool, value(tool)])) as Record<
    LocalProviderType,
    T
  >;
}

export function bridgeState(state: Pick<LocalToolsState, 'status'>): BridgeState {
  return state.status?.bridge ?? 'permission-needed';
}

export function isToolReady(
  state: Pick<LocalToolsState, 'status'>,
  tool: LocalProviderType
): boolean {
  return bridgeState(state) === 'ready' && state.status?.engines[tool]?.state === 'ready';
}

export class LocalTools extends Observable<LocalToolsState> {
  private readonly testRuns: Partial<Record<LocalProviderType, number>> = {};

  /** `onReady` is called each time a tool passes its test. */
  constructor(private readonly onReady: (tool: LocalProviderType) => void) {
    super({
      loaded: false,
      checking: false,
      permission: 'idle',
      tests: forEachTool(() => ({ status: 'idle' })),
      models: forEachTool(() => ({ items: [], loading: false }))
    });
  }

  /** Show what is stored and have the worker bring it up to date. Returns the clean-up. */
  start(): () => void {
    const stop = onStoreChange([STORAGE_KEYS.LOCAL_STATUS], (changes) =>
      this.show(changes[STORAGE_KEYS.LOCAL_STATUS].newValue as LocalStatusSnapshot | undefined)
    );
    void this.load()
      .catch((error: unknown) => {
        reportError('load local tools', error);
        this.patch({ loaded: true });
      })
      .then(() => this.ask(false));
    return stop;
  }

  /**
   * Ask the browser for access. Call it first thing in a click handler: the browser
   * refuses the question when anything was awaited since the click.
   */
  async allow(): Promise<void> {
    const answer = requestBridgePermission();
    this.patch({ permission: 'asking' });
    if (!(await answer)) {
      this.patch({ permission: 'denied' });
      return;
    }
    this.patch({ permission: 'starting' });
    // Firefox carries on from here. Chrome reloads us first, and none of this runs.
    await this.ask(true);
    // Should neither happen, offer the button again instead of a spinner without end.
    setTimeout(() => {
      if (this.getSnapshot().permission === 'starting') this.patch({ permission: 'idle' });
    }, RESTART_GRACE_MS);
  }

  /** Give the permission back. The worker then forgets the bridge. */
  disconnect(): void {
    chrome.permissions.remove({ permissions: ['nativeMessaging'] }, () => {
      const problem = chrome.runtime.lastError;
      if (problem) reportError('remove bridge permission', problem.message);
      this.patch({ permission: 'idle' });
      void this.ask(false);
    });
  }

  /** "Check again". */
  async refresh(): Promise<void> {
    this.patch({ checking: true });
    await this.ask(true);
    this.patch({ checking: false });
  }

  /** The same without anything moving on screen, for checks nobody asked for. */
  refreshQuietly(): Promise<void> {
    return this.ask(true);
  }

  async loadModels(tool: LocalProviderType): Promise<void> {
    if (this.getSnapshot().models[tool].loading) return;
    this.patchModels(tool, { loading: true, problem: undefined });
    try {
      const reply = await runtime.sendMessage<LocalModelsResponse | undefined>({
        type: 'GET_LOCAL_MODELS',
        payload: { provider: tool }
      });
      if (!reply || reply.errorCode) {
        const problem: Problem = { code: reply?.errorCode ?? 'unknown', detail: reply?.error };
        this.patchModels(tool, { loading: false, problem });
        return;
      }
      this.patchModels(tool, {
        items: reply.models,
        defaultModel: reply.defaultModel,
        loading: false
      });
    } catch (error) {
      this.patchModels(tool, {
        loading: false,
        problem: { code: 'unknown', detail: errorMessage(error) }
      });
    }
  }

  /** An empty model means the tool's own default. */
  async setModel(tool: LocalProviderType, model: string): Promise<void> {
    this.testRuns[tool] = (this.testRuns[tool] ?? 0) + 1;
    this.patchTest(tool, { status: 'idle' });
    try {
      await patchPreferences({ selectedModels: { [tool]: model } });
    } catch (error) {
      reportError('save model', error);
    }
  }

  /** Translate the test sentence with the saved model. Resolves to whether it worked. */
  async test(tool: LocalProviderType): Promise<boolean> {
    const run = (this.testRuns[tool] ?? 0) + 1;
    this.testRuns[tool] = run;
    this.patchTest(tool, { status: 'running' });

    const model = (await readPreferences()).selectedModels[tool] ?? '';
    const verdict = await checkModel(tool, model);
    if (this.testRuns[tool] !== run) return false;

    this.patchTest(
      tool,
      verdict.ok
        ? { status: 'passed', sample: verdict.sample }
        : { status: 'failed', problem: verdict.problem }
    );
    updateProviderCheck(tool, {
      keyFingerprint: '',
      keyValid: true,
      model,
      modelValid: verdict.ok,
      modelError: verdict.ok ? undefined : verdict.problem.detail,
      sample: verdict.ok ? verdict.sample : undefined,
      checkedAt: Date.now()
    }).catch((error: unknown) => reportError('save tool check', error));

    if (verdict.ok) this.onReady(tool);
    return verdict.ok;
  }

  /* ---------------------------------------------------------------- internals */

  private async load(): Promise<void> {
    const [status, catalogues, checks, preferences] = await Promise.all([
      readLocalStatus(),
      readDynamicModels(),
      readProviderChecks(),
      readPreferences()
    ]);
    this.patch({
      loaded: true,
      status,
      models: forEachTool((tool) => ({ items: catalogues[tool] ?? [], loading: false })),
      tests: forEachTool((tool): LocalTest => {
        const check = checks[tool];
        const holds =
          check?.modelValid &&
          isFresh(check) &&
          check.model === (preferences.selectedModels[tool] ?? '');
        return holds ? { status: 'passed', sample: check.sample } : { status: 'idle' };
      })
    });
  }

  private async ask(refresh: boolean): Promise<void> {
    try {
      const status = await runtime.sendMessage<LocalStatusSnapshot | undefined>({
        type: 'GET_LOCAL_STATUS',
        payload: { refresh }
      });
      // Chrome reports no change when the same value is stored again.
      if (status?.engines) this.show(status);
    } catch (error) {
      reportError('check local tools', error);
    }
  }

  private show(status: LocalStatusSnapshot | undefined): void {
    this.patch({ status });
    if (!status || status.bridge === 'permission-needed') return;
    if (this.getSnapshot().permission !== 'idle') this.patch({ permission: 'idle' });
  }

  private patch(changes: Partial<LocalToolsState>): void {
    this.publish({ ...this.getSnapshot(), ...changes });
  }

  private patchTest(tool: LocalProviderType, test: LocalTest): void {
    this.patch({ tests: { ...this.getSnapshot().tests, [tool]: test } });
  }

  private patchModels(tool: LocalProviderType, changes: Partial<LocalModels>): void {
    const { models } = this.getSnapshot();
    this.patch({ models: { ...models, [tool]: { ...models[tool], ...changes } } });
  }
}

