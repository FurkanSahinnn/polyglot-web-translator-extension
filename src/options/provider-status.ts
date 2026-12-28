/** One line on where a provider stands, for its row in the list. */

import { PROVIDERS, isLocalProvider } from '@/shared/constants';
import type { LocalProviderType, ProviderType, TranslationErrorCode } from '@/shared/types';
import { isChecking, isConnected, type ApiConnection, type ApiConnectionsState } from './api-connections';
import { bridgeState, isToolReady, type LocalToolsState } from './local-tools';

export type ProviderStatus =
  | { state: 'ready' }
  | { state: 'checking' }
  /** Nothing is wrong; it just has not been set up. */
  | { state: 'not-set-up' }
  | { state: 'problem'; code: TranslationErrorCode };

export function apiStatus(connection: ApiConnection): ProviderStatus {
  if (!connection.key) return { state: 'not-set-up' };
  if (isChecking(connection)) return { state: 'checking' };
  if (isConnected(connection)) return { state: 'ready' };
  const problem = connection.keyProblem ?? connection.modelProblem ?? connection.modelsProblem;
  return { state: 'problem', code: problem?.code ?? 'no-model' };
}

export function toolStatus(state: LocalToolsState, tool: LocalProviderType): ProviderStatus {
  switch (bridgeState(state)) {
    case 'permission-needed':
      return { state: 'problem', code: 'bridge-permission' };
    case 'missing':
      return { state: 'problem', code: 'bridge-missing' };
    case 'outdated':
      return { state: 'problem', code: 'bridge-outdated' };
    case 'error':
      return { state: 'problem', code: 'bridge-error' };
  }
  if (isToolReady(state, tool)) {
    const test = state.tests[tool];
    return test.status === 'failed' && test.problem
      ? { state: 'problem', code: test.problem.code }
      : { state: 'ready' };
  }
  switch (state.status?.engines[tool]?.state) {
    case 'signed-out':
      return { state: 'problem', code: 'cli-signed-out' };
    case 'outdated':
      return { state: 'problem', code: 'cli-outdated' };
    case 'error':
      return { state: 'problem', code: 'provider-error' };
    default:
      return { state: 'not-set-up' };
  }
}

export function providerStatus(
  provider: ProviderType,
  api: ApiConnectionsState,
  local: LocalToolsState
): ProviderStatus {
  return isLocalProvider(provider)
    ? toolStatus(local, provider)
    : apiStatus(api.providers[provider]);
}

/** The command that gets a tool going, for the states that have one. */
export function fixCommand(tool: LocalProviderType, state: LocalToolsState): string | undefined {
  const config = PROVIDERS[tool];
  if (config.kind !== 'local') return undefined;
  switch (state.status?.engines[tool]?.state) {
    case 'ready':
    case 'error':
      return undefined;
    case 'signed-out':
      return config.loginCommand;
    case 'outdated':
      return `${config.installCommand}@latest`;
    default:
      return config.installCommand;
  }
}
