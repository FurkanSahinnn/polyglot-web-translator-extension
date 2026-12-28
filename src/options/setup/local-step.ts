import type { LocalProviderType } from '@/shared/types';
import { bridgeState, type LocalToolsState } from '../local-tools';

export type LocalStep = 'connect' | 'install' | 'choose' | 'ready';

/**
 * The step follows from what is true on the computer, so the page moves on by itself
 * and a reload in the middle lands on the same step.
 */
export function localStep(
  state: Pick<LocalToolsState, 'status'>,
  proven: LocalProviderType | undefined
): LocalStep {
  if (proven) return 'ready';
  switch (bridgeState(state)) {
    case 'permission-needed':
      return 'connect';
    case 'ready':
      return 'choose';
    default:
      return 'install';
  }
}
