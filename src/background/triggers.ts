/** Translations started from the browser's own UI: the context menu and the shortcut. */

import { tabs } from '@/shared/browser-api';
import { getTranslations } from '@/shared/i18n';
import { debug, errorMessage } from '@/shared/logger';
import { readPreferences } from '@/shared/store';
import type { ExtensionMessage, ShowTranslationUiPayload } from '@/shared/types';
import { MENU_ID, MENU_ID_WITH_PANEL } from './context-menu';
import { peekPreferences } from './preferences';
import { pushPublicSettings } from './public-settings';
import { openSidePanel, waitForSidePanel } from './side-panel';

export const TRANSLATE_COMMAND = 'translate-selection';

/** How long a panel may take to load before the translation starts without it. */
const PANEL_READY_MS = 1500;
/** Pause before the second try at reaching a script that was only just injected. */
const INJECTED_RETRY_MS = 200;

export async function handleMenuClick(
  info: chrome.contextMenus.OnClickData,
  tab: chrome.tabs.Tab | undefined
): Promise<void> {
  const wantsPanel = info.menuItemId === MENU_ID_WITH_PANEL;
  if (!wantsPanel && info.menuItemId !== MENU_ID) return;
  // Selections inside our own side panel belong to no tab (-1 in Chrome).
  if (!info.selectionText || tab?.id === undefined || tab.id < 0) return;

  if (wantsPanel) await revealSidePanel(tab.windowId);

  await deliver(tab.id, {
    type: 'SHOW_TRANSLATION_UI',
    payload: { text: info.selectionText } satisfies ShowTranslationUiPayload
  });
}

export async function handleCommand(command: string, given?: chrome.tabs.Tab): Promise<void> {
  if (command !== TRANSLATE_COMMAND) return;

  // Nothing may be awaited before this point; see preferences.ts. When the key
  // press also had to wake the worker, the panel stays closed and the content
  // script shows its card instead.
  const mode = peekPreferences()?.displayMode ?? 'popup';
  const revealed = given && mode !== 'popup' ? revealSidePanel(given.windowId) : undefined;

  // Older Firefox versions do not pass the tab.
  const tab = given ?? (await tabs.query({ active: true, currentWindow: true }))[0];
  if (tab?.id === undefined) return;

  await revealed;
  await deliver(tab.id, { type: 'TRANSLATE_SELECTION_COMMAND', payload: {} });
}

/** Waits for the panel to listen, or a fast translation would finish before it could show it. */
async function revealSidePanel(windowId: number): Promise<void> {
  if (!(await openSidePanel(windowId))) return;
  await waitForSidePanel(windowId, PANEL_READY_MS);
  // Before the request itself, so the content script knows a card is not needed.
  await pushPublicSettings(windowId);
}

/**
 * Reach the tab's content script, injecting it when the tab was opened before the
 * extension was installed or updated.
 */
async function deliver(tabId: number, message: ExtensionMessage): Promise<void> {
  if (await send(tabId, message)) return;

  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content-script.js'] });
  } catch (error) {
    debug('page does not accept scripts', errorMessage(error));
    await notifyPageBlocked();
    return;
  }

  if (await send(tabId, message)) return;
  await new Promise((resolve) => setTimeout(resolve, INJECTED_RETRY_MS));
  if (!(await send(tabId, message))) await notifyPageBlocked();
}

async function send(tabId: number, message: ExtensionMessage): Promise<boolean> {
  try {
    await tabs.sendMessage(tabId, message);
    return true;
  } catch (error) {
    // Any other error means a script did receive it and just gave no answer.
    return !/receiving end does not exist/i.test(errorMessage(error));
  }
}

/** Browser pages, store pages and PDF viewers run no extension code, so say so. */
async function notifyPageBlocked(): Promise<void> {
  const { language } = await readPreferences();
  const text = getTranslations(language).notifications;
  chrome.notifications.create({
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icons-dark-theme/icon128.png'),
    title: text.pageBlockedTitle,
    message: text.pageBlockedMessage
  });
}
