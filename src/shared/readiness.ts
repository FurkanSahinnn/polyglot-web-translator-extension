/**
 * One answer to "can this provider translate right now?", for every surface.
 *
 * Having an API key used to be the whole question; local CLIs have none, and
 * depend on the bridge, the installation and the sign-in instead.
 */

import { isLocalProvider } from './constants';
import type {
  ApiKeys,
  LocalProviderType,
  LocalStatusSnapshot,
  ProviderType,
  TranslationErrorCode,
  UserPreferences
} from './types';

export interface ReadinessInput {
  preferences: Pick<UserPreferences, 'selectedModels'>;
  apiKeys: ApiKeys;
  localStatus?: LocalStatusSnapshot;
}

export interface Readiness {
  ready: boolean;
  /** Why not, when `ready` is false. Same vocabulary as translation errors. */
  reason?: TranslationErrorCode;
}

const READY: Readiness = { ready: true };

function localReadiness(provider: LocalProviderType, status?: LocalStatusSnapshot): Readiness {
  if (!status) return { ready: false, reason: 'bridge-permission' };

  switch (status.bridge) {
    case 'permission-needed':
      return { ready: false, reason: 'bridge-permission' };
    case 'missing':
      return { ready: false, reason: 'bridge-missing' };
    case 'outdated':
      return { ready: false, reason: 'bridge-outdated' };
    case 'error':
      return { ready: false, reason: 'bridge-error' };
  }

  switch (status.engines[provider]?.state) {
    case 'ready':
      return READY;
    case 'signed-out':
      return { ready: false, reason: 'cli-signed-out' };
    case 'outdated':
      return { ready: false, reason: 'cli-outdated' };
    case 'error':
      return { ready: false, reason: 'provider-error' };
    default:
      return { ready: false, reason: 'cli-missing' };
  }
}

export function getProviderReadiness(provider: ProviderType, input: ReadinessInput): Readiness {
  // A CLI without a chosen model is fine: the bridge falls back to its default.
  if (isLocalProvider(provider)) return localReadiness(provider, input.localStatus);
  if (!input.apiKeys[provider]?.trim()) return { ready: false, reason: 'no-api-key' };
  if (!input.preferences.selectedModels[provider]) return { ready: false, reason: 'no-model' };
  return READY;
}
