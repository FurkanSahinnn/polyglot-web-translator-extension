/**
 * Page-side helpers for the local bridge: the optional browser permission and
 * the command the user runs once in a terminal.
 */

import { BRIDGE_PACKAGE } from './constants';
import { supportsSidebarAction } from './browser-api';

const NATIVE_MESSAGING: chrome.permissions.Permissions = { permissions: ['nativeMessaging'] };

export function hasBridgePermission(): Promise<boolean> {
  return new Promise((resolve) => {
    chrome.permissions.contains(NATIVE_MESSAGING, (granted) => {
      void chrome.runtime.lastError;
      resolve(Boolean(granted));
    });
  });
}

/**
 * Ask the browser for `nativeMessaging`. Must be the first thing a click handler
 * does; any `await` before it loses the user gesture and the prompt is refused.
 */
export function requestBridgePermission(): Promise<boolean> {
  return new Promise((resolve) => {
    chrome.permissions.request(NATIVE_MESSAGING, (granted) => {
      void chrome.runtime.lastError;
      resolve(Boolean(granted));
    });
  });
}

/**
 * The install command, with this copy's extension ID filled in. The browser
 * only lets listed IDs talk to the bridge, and unpacked, Chrome Web Store and
 * Edge builds all have different ones.
 */
export function bridgeInstallCommand(): string {
  const flag = supportsSidebarAction() ? '--firefox-id' : '--extension-id';
  return `npx ${BRIDGE_PACKAGE}@latest install ${flag} ${chrome.runtime.id}`;
}
