/**
 * An in-memory copy of the preferences, for code that cannot wait.
 *
 * Browsers only let a side panel open while the click or key press that asked for
 * it is still being handled, and any storage read outlives that moment. Everything
 * that can wait should read the store instead, which is never a step behind.
 */

import { DEFAULT_PREFERENCES, STORAGE_KEYS } from '@/shared/constants';
import { reportError } from '@/shared/logger';
import { normalizePreferences, onStoreChange, readPreferences } from '@/shared/store';
import type { UserPreferences } from '@/shared/types';

let current: UserPreferences | undefined;

/** The latest known preferences; undefined until the first read after a worker start. */
export function peekPreferences(): UserPreferences | undefined {
  return current;
}

export function watchPreferences(
  onChange: (next: UserPreferences, previous: UserPreferences) => void
): void {
  onStoreChange([STORAGE_KEYS.PREFERENCES], (changes) => {
    const change = changes[STORAGE_KEYS.PREFERENCES];
    current = normalizePreferences(change.newValue);
    onChange(current, normalizePreferences(change.oldValue));
  });

  readPreferences()
    .then((stored) => {
      current ??= stored;
    })
    .catch((error: unknown) => {
      reportError('read preferences', error);
      current ??= DEFAULT_PREFERENCES;
    });
}
