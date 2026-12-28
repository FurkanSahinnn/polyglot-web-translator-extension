/** When Settings may change the default provider without being asked. */

import { isLocalProvider } from '@/shared/constants';
import { patchPreferences, readApiKeys, readPreferences } from '@/shared/store';
import type { ApiKeys, ProviderType, UserPreferences } from '@/shared/types';

/**
 * True while the default is still the one the extension shipped with and was never
 * set up. A default that has a key, or is a local tool, was somebody's choice: it
 * stays, even while it is being checked or is not working.
 */
export function isDefaultUnset(
  preferences: Pick<UserPreferences, 'defaultProvider'>,
  apiKeys: ApiKeys
): boolean {
  const { defaultProvider } = preferences;
  return !isLocalProvider(defaultProvider) && !apiKeys[defaultProvider]?.trim();
}

/** The first provider that proves it works becomes the default; later ones do not. */
export async function adoptAsFirstDefault(provider: ProviderType): Promise<void> {
  const [preferences, apiKeys] = await Promise.all([readPreferences(), readApiKeys()]);
  if (preferences.defaultProvider !== provider && isDefaultUnset(preferences, apiKeys)) {
    await patchPreferences({ defaultProvider: provider });
  }
}
