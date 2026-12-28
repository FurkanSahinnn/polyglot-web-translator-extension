/**
 * What the page opens with: first-run setup or the settings, and where in them.
 *
 * Allowing the bridge makes Chrome reload the whole extension. The page is closed
 * and the worker opens a new one at `#local`, so the place has to be remembered
 * outside of React. `localStorage` is enough, survives the reload, and can be
 * written without an `await` between the click and the browser's question.
 */

import { isLocalProvider } from '@/shared/constants';
import type { ApiKeys, LocalStatusSnapshot, UserPreferences } from '@/shared/types';

export type EntryView = 'setup' | 'setup-local' | 'settings' | 'settings-local';

export const LOCAL_HASH = '#local';
export const PREFERENCES_HASH = '#preferences';

const PLACE_KEY = 'polyglot:localSetupIn';

/** Call when the connection to this computer is about to be allowed. */
export function rememberPlace(place: 'setup' | 'settings'): void {
  localStorage.setItem(PLACE_KEY, place);
}

export function forgetPlace(): void {
  localStorage.removeItem(PLACE_KEY);
}

/** Nothing usable is set up and nobody ever set anything up. */
function isFirstRun(
  preferences: UserPreferences,
  apiKeys: ApiKeys,
  localStatus: LocalStatusSnapshot | undefined
): boolean {
  const toolReady =
    localStatus?.bridge === 'ready' &&
    Object.values(localStatus.engines).some((engine) => engine?.state === 'ready');
  return (
    !Object.values(apiKeys).some(Boolean) &&
    !isLocalProvider(preferences.defaultProvider) &&
    !toolReady
  );
}

export function chooseEntryView(input: {
  hash: string;
  preferences: UserPreferences;
  apiKeys: ApiKeys;
  localStatus?: LocalStatusSnapshot;
}): EntryView {
  const place = localStorage.getItem(PLACE_KEY);
  // Setup was interrupted. It goes on even if a tool turns out to be ready by now.
  if (place === 'setup') return 'setup-local';

  const local = input.hash === LOCAL_HASH;
  if (place === 'settings' && local) return 'settings-local';
  if (isFirstRun(input.preferences, input.apiKeys, input.localStatus)) {
    return local ? 'setup-local' : 'setup';
  }
  return local ? 'settings-local' : 'settings';
}
