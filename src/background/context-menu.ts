/** Keeps the "Translate with Polyglot" menu entry in step with the preferences. */

import { getTranslations } from '@/shared/i18n';
import { debugWarn, reportError } from '@/shared/logger';
import { readPreferences } from '@/shared/store';
import type { UserPreferences } from '@/shared/types';

/**
 * The id itself says whether a click should open the side panel. A click can wake
 * a sleeping worker, and the preferences would then arrive too late for the
 * browser to still allow opening it.
 */
export const MENU_ID = 'translate-selection';
export const MENU_ID_WITH_PANEL = 'translate-selection-in-panel';

let queue: Promise<void> = Promise.resolve();

/** Rebuilds run one after another; overlapping ones would create the entry twice. */
export function syncContextMenu(): Promise<void> {
  queue = queue.then(rebuild).catch((error: unknown) => reportError('update context menu', error));
  return queue;
}

export function affectsContextMenu(next: UserPreferences, previous: UserPreferences): boolean {
  return (
    next.enableContextMenu !== previous.enableContextMenu ||
    next.language !== previous.language ||
    next.displayMode !== previous.displayMode
  );
}

async function rebuild(): Promise<void> {
  const preferences = await readPreferences();

  await new Promise<void>((resolve) => {
    chrome.contextMenus.removeAll(() => {
      void chrome.runtime.lastError;
      resolve();
    });
  });
  if (!preferences.enableContextMenu) return;

  await new Promise<void>((resolve) => {
    chrome.contextMenus.create(
      {
        id: preferences.displayMode === 'popup' ? MENU_ID : MENU_ID_WITH_PANEL,
        title: getTranslations(preferences.language).contextMenu.translateSelection,
        contexts: ['selection']
      },
      () => {
        const error = chrome.runtime.lastError;
        if (error) debugWarn('context menu create failed', error.message);
        resolve();
      }
    );
  });
}
