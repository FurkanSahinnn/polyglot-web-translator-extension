/**
 * What we know about the bridge and the CLIs behind it.
 *
 * The snapshot in storage is what every page renders from. It is refreshed on
 * request, and corrected in between by how real translations turn out.
 */

import { hasBridgePermission } from '@/shared/bridge-access';
import { LOCAL_PROVIDER_IDS } from '@/shared/constants';
import { reportError } from '@/shared/logger';
import { readLocalStatus, setDynamicModels, writeLocalStatus } from '@/shared/store';
import type {
  BridgeState,
  LocalEngineState,
  LocalEngineStatus,
  LocalModelsResponse,
  LocalProviderType,
  LocalStatusSnapshot,
  TranslationErrorCode
} from '@/shared/types';
import { TranslationFailure, toFailure } from '../failure';
import {
  bridgeVersion,
  disconnectBridge,
  queryEngineModels,
  queryEngineStatus,
  restartIdleBridge
} from './client';

const FRESH_MS = 5 * 60_000;
/** A problem is trusted only briefly: the user is probably fixing it right now. */
const PROBLEM_FRESH_MS = 10_000;

const BRIDGE_STATE: Partial<Record<TranslationErrorCode, BridgeState>> = {
  'bridge-permission': 'permission-needed',
  'bridge-missing': 'missing',
  'bridge-outdated': 'outdated',
  'bridge-error': 'error'
};

const ENGINE_STATE: Partial<Record<TranslationErrorCode, LocalEngineState>> = {
  'cli-missing': 'not-installed',
  'cli-signed-out': 'signed-out',
  'cli-outdated': 'outdated',
  // Refused because its tools could not be switched off; an update is the way out.
  'cli-unsafe': 'outdated'
};

let running: { refresh: boolean; result: Promise<LocalStatusSnapshot> } | undefined;

/** Callers that arrive while a check is running share its result. */
export function getLocalStatus(refresh: boolean): Promise<LocalStatusSnapshot> {
  if (running && (running.refresh || !refresh)) return running.result;

  const started = {
    refresh,
    result: loadStatus(refresh).finally(() => {
      if (running === started) running = undefined;
    })
  };
  running = started;
  return started.result;
}

async function loadStatus(refresh: boolean): Promise<LocalStatusSnapshot> {
  const cached = await readLocalStatus();
  if (!(await hasBridgePermission())) {
    return cached?.bridge === 'permission-needed' ? cached : forgetBridge();
  }
  // "Permission needed" is wrong by now, however recently it was written.
  const usable = cached && cached.bridge !== 'permission-needed';
  const allReady = usable && LOCAL_PROVIDER_IDS.every((id) => cached.engines[id]?.state === 'ready');
  const freshFor = allReady ? FRESH_MS : PROBLEM_FRESH_MS;
  if (!refresh && usable && Date.now() - cached.checkedAt < freshFor) return cached;

  // Someone pressing "Check again" may just have updated the bridge.
  if (refresh) restartIdleBridge();
  // The host has a cache of its own, which must not repeat the problem either.
  return writeLocalStatus(await queryStatus(refresh || !allReady));
}

async function queryStatus(refresh: boolean): Promise<LocalStatusSnapshot> {
  try {
    const version = await bridgeVersion();
    const statuses = await Promise.all(
      LOCAL_PROVIDER_IDS.map(async (engine) => [engine, await engineStatus(engine, refresh)] as const)
    );
    return {
      bridge: 'ready',
      bridgeVersion: version,
      engines: Object.fromEntries(statuses),
      checkedAt: Date.now()
    };
  } catch (error) {
    const failure = toFailure(error);
    return {
      bridge: BRIDGE_STATE[failure.code] ?? 'error',
      detail: failure.message,
      engines: {},
      checkedAt: Date.now()
    };
  }
}

/** One CLI failing to answer must not hide the others; losing the bridge concerns them all. */
async function engineStatus(
  engine: LocalProviderType,
  refresh: boolean
): Promise<LocalEngineStatus> {
  try {
    return await queryEngineStatus(engine, refresh);
  } catch (error) {
    const failure = toFailure(error);
    if (BRIDGE_STATE[failure.code]) throw failure;
    return { state: ENGINE_STATE[failure.code] ?? 'error', detail: failure.message };
  }
}

/** The permission is gone: drop the port and say so. */
export async function forgetBridge(): Promise<LocalStatusSnapshot> {
  disconnectBridge(
    new TranslationFailure('bridge-permission', 'The native messaging permission was removed.')
  );
  return writeLocalStatus({ bridge: 'permission-needed', engines: {}, checkedAt: Date.now() });
}

export async function getLocalModels(engine: LocalProviderType): Promise<LocalModelsResponse> {
  try {
    const { models, defaultModel } = await queryEngineModels(engine);
    await setDynamicModels(engine, models);
    return { models, defaultModel };
  } catch (error) {
    const failure = toFailure(error);
    await noteLocalOutcome(engine, failure);
    return { models: [], error: failure.message, errorCode: failure.code };
  }
}

/**
 * Correct the snapshot with what a real request just showed.
 *
 * A problem is stored with `checkedAt: 0`, so the next page that asks gets a new
 * check instead of a verdict the user may have fixed in the meantime.
 */
export async function noteLocalOutcome(
  engine: LocalProviderType,
  failure?: TranslationFailure
): Promise<void> {
  try {
    const known = await readLocalStatus();
    const next = correct(known, engine, failure);
    if (next) await writeLocalStatus(next);
  } catch (error) {
    reportError('update local status', error);
  }
}

function correct(
  known: LocalStatusSnapshot | undefined,
  engine: LocalProviderType,
  failure: TranslationFailure | undefined
): LocalStatusSnapshot | undefined {
  const engines = known?.engines ?? {};

  if (!failure) {
    if (known?.bridge === 'ready' && engines[engine]?.state === 'ready') return undefined;
    return {
      ...known,
      bridge: 'ready',
      detail: undefined,
      engines: { ...engines, [engine]: { ...engines[engine], state: 'ready', detail: undefined } },
      checkedAt: 0
    };
  }

  const bridge = BRIDGE_STATE[failure.code];
  if (bridge) return { ...known, bridge, detail: failure.message, engines, checkedAt: 0 };

  const state = ENGINE_STATE[failure.code];
  if (!state) return undefined;
  return {
    ...known,
    // Only a working bridge can report on a CLI.
    bridge: 'ready',
    detail: undefined,
    engines: { ...engines, [engine]: { ...engines[engine], state, detail: failure.message } },
    checkedAt: 0
  };
}
