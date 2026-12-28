/**
 * The content script's link to the background worker, and the settings it
 * mirrors. Storage is off limits here: the worker decides what a page's
 * process gets to see.
 */

import { DEFAULT_PREFERENCES } from '@/shared/constants';
import { debug } from '@/shared/logger';
import type { ExtensionMessage, PublicSettings } from '@/shared/types';

/** Showing the card must never wait long for a worker that is still starting. */
const SETTINGS_TIMEOUT_MS = 1000;

let settings: PublicSettings = { preferences: DEFAULT_PREFERENCES, sidePanelOpen: false };

export function currentSettings(): PublicSettings {
  return settings;
}

export function applySettings(next: Partial<PublicSettings> | null | undefined): void {
  if (!next?.preferences) return;
  settings = {
    preferences: { ...DEFAULT_PREFERENCES, ...next.preferences },
    sidePanelOpen: Boolean(next.sidePanelOpen)
  };
}

/** Never rejects; without an answer in time the cached copy stays in place. */
export async function refreshSettings(): Promise<PublicSettings> {
  applySettings(await ask<PublicSettings>({ type: 'GET_PUBLIC_SETTINGS', payload: {} }));
  return settings;
}

/** False once the extension was updated, reloaded or removed under this page. */
export function isExtensionAlive(): boolean {
  try {
    return Boolean(chrome.runtime?.id);
  } catch {
    return false;
  }
}

export function tell(message: ExtensionMessage): void {
  void ask(message);
}

function ask<T>(message: ExtensionMessage): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), SETTINGS_TIMEOUT_MS);
    const answer = (response: T | null) => {
      clearTimeout(timer);
      resolve(response);
    };
    try {
      chrome.runtime.sendMessage(message, (response: T | undefined) => {
        // Must be read, or the browser logs it as an unchecked error.
        if (chrome.runtime.lastError) debug('no answer', chrome.runtime.lastError.message);
        answer(response ?? null);
      });
    } catch {
      answer(null);
    }
  });
}
