/**
 * Opening the side panel and knowing in which windows it is open.
 *
 * Each open panel holds a port named SIDE_PANEL_PORT and posts `{ windowId }`
 * right after connecting. The browser drops those ports when it puts the worker
 * to sleep; the panel reconnects, which restores this list.
 */

import { debugWarn, errorMessage } from '@/shared/logger';
import { isExtensionPage } from './sender';

export const SIDE_PANEL_PORT = 'polyglot-sidepanel';

const panels = new Map<chrome.runtime.Port, number>();
const waiters = new Set<() => void>();

/** `onChange` receives the window whose panel just opened or closed. */
export function acceptSidePanel(
  port: chrome.runtime.Port,
  onChange: (windowId: number) => void
): void {
  if (!isExtensionPage(port.sender)) {
    port.disconnect();
    return;
  }

  port.onMessage.addListener((message: { windowId?: unknown }) => {
    if (typeof message?.windowId !== 'number') return;
    panels.set(port, message.windowId);
    waiters.forEach((check) => check());
    onChange(message.windowId);
  });

  port.onDisconnect.addListener(() => {
    void chrome.runtime.lastError;
    const windowId = panels.get(port);
    panels.delete(port);
    if (windowId !== undefined) onChange(windowId);
  });
}

export function isSidePanelOpen(windowId: number | undefined): boolean {
  return windowId !== undefined && [...panels.values()].includes(windowId);
}

/** Resolves once the window's panel is listening, or with false after `timeoutMs`. */
export function waitForSidePanel(windowId: number, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const settle = (open: boolean) => {
      clearTimeout(timer);
      waiters.delete(check);
      resolve(open);
    };
    const check = () => {
      if (isSidePanelOpen(windowId)) settle(true);
    };
    const timer = setTimeout(() => settle(false), timeoutMs);
    waiters.add(check);
    check();
  });
}

interface SidebarHost {
  sidebarAction?: { open?: () => Promise<void> };
}

/**
 * Must be reached synchronously from the click, key press or message that asked
 * for it; the browser refuses otherwise, and this resolves to false.
 */
export async function openSidePanel(windowId: number | undefined): Promise<boolean> {
  try {
    const sidebar = (chrome as unknown as SidebarHost).sidebarAction;
    if (typeof chrome.sidePanel?.open === 'function') {
      if (windowId === undefined) return false;
      await chrome.sidePanel.open({ windowId });
      return true;
    }
    if (typeof sidebar?.open === 'function') {
      // Firefox always opens it in the window the gesture came from.
      await sidebar.open();
      return true;
    }
    return false;
  } catch (error) {
    debugWarn('side panel refused to open', errorMessage(error));
    return false;
  }
}
