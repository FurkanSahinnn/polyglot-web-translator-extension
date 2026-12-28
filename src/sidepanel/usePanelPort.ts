import { useEffect } from 'react';
import { debugWarn, errorMessage } from '@/shared/logger';

/** The worker knows the panel by this name; see background/side-panel.ts. */
const SIDE_PANEL_PORT = 'polyglot-sidepanel';
const RETRY_MS = 1000;

/**
 * Tells the worker that this window's panel is open. The browser cuts the port
 * whenever it puts the worker to sleep, and connecting again wakes it up.
 */
export function usePanelPort(windowId: number | undefined): void {
  useEffect(() => {
    if (windowId === undefined) return;
    let port: chrome.runtime.Port | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      const connectedAt = Date.now();
      try {
        port = chrome.runtime.connect({ name: SIDE_PANEL_PORT });
        port.postMessage({ windowId });
      } catch (error) {
        // The extension was reloaded or updated; this page cannot reach it any more.
        debugWarn('side panel lost the extension', errorMessage(error));
        return;
      }
      port.onDisconnect.addListener(() => {
        void chrome.runtime.lastError;
        // Straight away after a normal sleep, but no hammering if the worker keeps failing.
        const wait = Date.now() - connectedAt < RETRY_MS ? RETRY_MS : 0;
        retry = setTimeout(connect, wait);
      });
    };

    connect();
    return () => {
      clearTimeout(retry);
      port?.disconnect();
    };
  }, [windowId]);
}
