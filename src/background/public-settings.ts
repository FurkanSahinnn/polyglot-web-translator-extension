/**
 * What content scripts know about the settings. They cannot read storage (it
 * holds API keys and history), so they ask for this subset and are told when it
 * changes.
 */

import { tabs } from '@/shared/browser-api';
import { reportError } from '@/shared/logger';
import { readPreferences } from '@/shared/store';
import type { ExtensionMessage, PublicSettings } from '@/shared/types';
import { isSidePanelOpen } from './side-panel';

export async function publicSettingsFor(windowId: number | undefined): Promise<PublicSettings> {
  return { preferences: await readPreferences(), sidePanelOpen: isSidePanelOpen(windowId) };
}

/** Tell the content scripts, in one window or in all of them. */
export async function pushPublicSettings(windowId?: number): Promise<void> {
  try {
    const preferences = await readPreferences();
    const targets = await tabs.query(windowId === undefined ? {} : { windowId });

    for (const tab of targets) {
      if (tab.id === undefined) continue;
      const message: ExtensionMessage<PublicSettings> = {
        type: 'PUBLIC_SETTINGS_CHANGED',
        payload: { preferences, sidePanelOpen: isSidePanelOpen(tab.windowId) }
      };
      // Most tabs may have no content script; there is nobody to tell then.
      tabs.sendMessage(tab.id, message).catch(() => undefined);
    }
  } catch (error) {
    reportError('push settings to tabs', error);
  }
}
