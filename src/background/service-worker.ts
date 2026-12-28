/**
 * The background worker: everything that must not live in a web page. API keys,
 * calls to the providers, the local bridge, history, and the browser's own UI.
 *
 * This file only connects events to the modules that handle them. The browser
 * starts the worker for an event and expects its listener to exist by the end of
 * the first turn, so nothing here may be registered after an `await`.
 */

import { reportError } from '@/shared/logger';
import { TRANSLATE_PORT } from '@/shared/translate-client';
import { forgetBridge } from './bridge/status';
import { affectsContextMenu, syncContextMenu } from './context-menu';
import { finishPermissionGrant, resumeLocalSetup } from './local-setup';
import { handleMessage } from './messages';
import { watchPreferences } from './preferences';
import { pushPublicSettings } from './public-settings';
import { SIDE_PANEL_PORT, acceptSidePanel } from './side-panel';
import { serveTranslatePort } from './translate-port';
import { handleCommand, handleMenuClick } from './triggers';

const report = (context: string) => (error: unknown) => reportError(context, error);

// Storage holds API keys and history, and content scripts may read it by default.
// Firefox versions without this method offer no way to prevent that.
chrome.storage.local
  .setAccessLevel?.({ accessLevel: 'TRUSTED_CONTEXTS' })
  .catch(report('restrict storage access'));

chrome.runtime.onInstalled.addListener(({ reason }) => {
  void syncContextMenu();
  if (reason === 'install') chrome.runtime.openOptionsPage();
});

chrome.runtime.onStartup.addListener(() => void syncContextMenu());

watchPreferences((next, previous) => {
  void pushPublicSettings();
  if (affectsContextMenu(next, previous)) void syncContextMenu();
});

chrome.runtime.onMessage.addListener(handleMessage);

chrome.runtime.onConnect.addListener((port) => {
  if (port.name === TRANSLATE_PORT) serveTranslatePort(port);
  if (port.name === SIDE_PANEL_PORT) {
    acceptSidePanel(port, (windowId) => void pushPublicSettings(windowId));
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  handleMenuClick(info, tab).catch(report('context menu'));
});

chrome.commands.onCommand.addListener((command, tab) => {
  handleCommand(command, tab).catch(report('keyboard shortcut'));
});

chrome.permissions.onAdded.addListener(({ permissions }) => {
  if (permissions?.includes('nativeMessaging')) finishPermissionGrant().catch(report('set up bridge'));
});

chrome.permissions.onRemoved.addListener(({ permissions }) => {
  if (permissions?.includes('nativeMessaging')) forgetBridge().catch(report('forget bridge'));
});

resumeLocalSetup().catch(report('resume local setup'));
