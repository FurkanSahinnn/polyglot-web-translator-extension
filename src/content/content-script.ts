/**
 * Content Script
 *
 * Watches for text selections, offers the floating trigger, and renders the
 * translation card. Everything privileged (API keys, network calls, history)
 * stays in the background worker — this file only ever sees preferences.
 */

import { runtime } from '@/shared/browser-api';
import { MAX_SELECTION_LENGTH, STORAGE_KEYS, DEFAULT_PREFERENCES } from '@/shared/constants';
import { debug, errorMessage, reportError } from '@/shared/logger';
import type {
  ExtensionMessage,
  ShowTranslationUiPayload,
  TranslateMessagePayload,
  TranslationResponsePayload,
  UserPreferences
} from '@/shared/types';
import { showTranslationPopup, hideTranslationPopup, isPopupShown } from './popup-renderer';
import {
  showFloatingButton,
  hideFloatingButton,
  isFloatingButtonShown,
  repositionFloatingButton
} from './floating-button-renderer';

interface SettingsResponse {
  preferences?: UserPreferences;
  sidePanelOpen?: boolean;
}

const SELECTION_DEBOUNCE_MS = 180;

/**
 * Cap on the settings round-trip. Preferences are already mirrored locally and
 * kept fresh by `storage.onChanged`, so this call only asks whether a side
 * panel is open. Showing the card must never wait on the worker.
 */
const SETTINGS_PROBE_TIMEOUT_MS = 2500;

let preferences: UserPreferences = DEFAULT_PREFERENCES;
let selectedText = '';
/** Live range for the current selection, used to keep the trigger anchored. */
let selectionRange: Range | null = null;
let floatingButtonTimeout: number | null = null;
let repositionFrame: number | null = null;
/** Suppresses the click-outside handler while a request is in flight. */
let isTranslating = false;

debug('content script loaded');

// ---------------------------------------------------------------------------
// Preferences
// ---------------------------------------------------------------------------

void loadPreferences();

async function loadPreferences(): Promise<void> {
  await refreshSettings();
}

/**
 * Refresh the cached preferences and report whether a side panel is listening.
 * Never rejects: a worker that is asleep, starting, or broken must not stop a
 * translation from being shown.
 */
async function refreshSettings(): Promise<boolean> {
  try {
    const settings = await runtime.sendMessage<SettingsResponse>(
      { type: 'GET_SETTINGS', payload: {} },
      SETTINGS_PROBE_TIMEOUT_MS
    );
    if (settings?.preferences) {
      preferences = { ...DEFAULT_PREFERENCES, ...settings.preferences };
    }
    return Boolean(settings?.sidePanelOpen);
  } catch (error) {
    debug('settings unavailable, using cached copy', errorMessage(error));
    return false;
  }
}

// Settings changes take effect without reloading the page.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes[STORAGE_KEYS.PREFERENCES]) return;

  const next = changes[STORAGE_KEYS.PREFERENCES].newValue as UserPreferences | undefined;
  if (!next) return;

  preferences = { ...DEFAULT_PREFERENCES, ...next };
  if (!preferences.enableFloatingButton) hideFloatingButton();
});

// ---------------------------------------------------------------------------
// Selection tracking
// ---------------------------------------------------------------------------

document.addEventListener('mouseup', scheduleSelectionCheck);
document.addEventListener('keyup', (event) => {
  // Shift+arrows and Ctrl/Cmd+A are the keyboard ways to change a selection.
  // A bare "a" is just typing, so it must not re-run selection handling.
  const isSelectAll = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a';
  if (event.shiftKey || isSelectAll) {
    scheduleSelectionCheck();
  }
});

function scheduleSelectionCheck(): void {
  if (floatingButtonTimeout !== null) {
    clearTimeout(floatingButtonTimeout);
    floatingButtonTimeout = null;
  }
  floatingButtonTimeout = window.setTimeout(handleTextSelection, SELECTION_DEBOUNCE_MS);
}

function readSelection(): { text: string; range: Range | null } {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return { text: '', range: null };
  }
  return { text: selection.toString().trim(), range: selection.getRangeAt(0).cloneRange() };
}

function handleTextSelection(): void {
  const { text, range } = readSelection();

  if (!text || text.length > MAX_SELECTION_LENGTH) {
    selectedText = '';
    selectionRange = null;
    hideFloatingButton();
    return;
  }

  selectedText = text;
  selectionRange = range;

  if (preferences.enableFloatingButton && !isPopupShown() && range) {
    showFloatingButton(range.getBoundingClientRect(), triggerTranslation);
  }
}

// ---------------------------------------------------------------------------
// Triggering a translation
// ---------------------------------------------------------------------------

async function triggerTranslation(): Promise<void> {
  // Prefer whatever is selected right now; fall back to the last capture,
  // because clicking the trigger can collapse the selection on some pages.
  const live = readSelection();
  const text = live.text || selectedText;
  const range = live.range ?? selectionRange;

  if (!text) return;

  hideFloatingButton();

  const sidePanelOpen = await refreshSettings();
  const provider = preferences.defaultProvider;
  await requestTranslation({
    text,
    provider,
    targetLang: preferences.defaultTargetLang,
    model: preferences.selectedModels?.[provider] ?? '',
    anchor: range?.getBoundingClientRect() ?? null,
    sidePanelOpen
  });
}

/**
 * The inline card is skipped only when the user asked for side-panel-only
 * delivery *and* a side panel is actually open — otherwise a translation would
 * complete with nothing visible.
 */
function shouldShowInlineCard(sidePanelOpen: boolean): boolean {
  return preferences.displayMode !== 'sidepanel' || !sidePanelOpen;
}

function popupAnchor(anchor: DOMRect | null): { x: number; y: number } {
  if (anchor && (anchor.width > 0 || anchor.height > 0)) {
    return { x: anchor.left, y: anchor.bottom + 10 };
  }
  return { x: window.innerWidth / 2 - 210, y: Math.max(24, window.innerHeight / 2 - 180) };
}

async function requestTranslation(options: {
  text: string;
  provider: UserPreferences['defaultProvider'];
  targetLang: string;
  model: string;
  anchor: DOMRect | null;
  sidePanelOpen: boolean;
}): Promise<void> {
  const { text, provider, targetLang, model, anchor, sidePanelOpen } = options;
  const position = popupAnchor(anchor);
  const inline = shouldShowInlineCard(sidePanelOpen);

  const base = {
    originalText: text,
    provider,
    targetLang,
    position,
    theme: preferences.theme,
    language: preferences.language,
    onRetry: () => {
      void requestTranslation(options);
    }
  };

  isTranslating = true;

  if (inline) {
    showTranslationPopup({ ...base, isLoading: true });
  }

  try {
    const response = await runtime.sendMessage<TranslationResponsePayload>({
      type: 'TRANSLATE',
      payload: {
        text,
        provider,
        targetLang,
        model,
        origin: 'content'
      } satisfies TranslateMessagePayload
    });

    if (!inline) return;

    if (response?.success && response.result) {
      showTranslationPopup({
        ...base,
        isLoading: false,
        translation: response.result.translation,
        dictionary: response.result.dictionary,
        truncated: response.result.truncated,
        model: response.result.model
      });
    } else {
      showTranslationPopup({
        ...base,
        isLoading: false,
        error: response?.error ?? 'Translation failed',
        errorCode: response?.errorCode
      });
    }
  } catch (error) {
    reportError('translation request', error);
    if (inline) {
      showTranslationPopup({
        ...base,
        isLoading: false,
        error:
          'Could not reach the translation service. Reload the page or restart the extension.',
        errorCode: 'unknown'
      });
    }
  } finally {
    isTranslating = false;
  }
}

// ---------------------------------------------------------------------------
// Messages from the background worker
// ---------------------------------------------------------------------------

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  if (message.type === 'SHOW_TRANSLATION_UI') {
    const payload = message.payload as ShowTranslationUiPayload;
    const range = readSelection().range ?? selectionRange;

    void refreshSettings().then((sidePanelOpen) =>
      requestTranslation({
        text: payload.text,
        provider: payload.provider,
        targetLang: payload.targetLang,
        model: payload.model,
        anchor: range?.getBoundingClientRect() ?? null,
        sidePanelOpen
      })
    );

    sendResponse({ received: true });
    return false;
  }

  if (message.type === 'TRANSLATE_SELECTION_COMMAND') {
    void triggerTranslation();
    sendResponse({ received: true });
    return false;
  }

  return false;
});

// ---------------------------------------------------------------------------
// Dismissal
// ---------------------------------------------------------------------------

document.addEventListener(
  'mousedown',
  (event) => {
    const target = event.target as Node | null;

    if (isPopupShown() && !isTranslating) {
      const popupRoot = document.getElementById('polyglot-popup-root');
      if (popupRoot && target && !popupRoot.contains(target)) {
        hideTranslationPopup();
      }
    }

    if (isFloatingButtonShown()) {
      const buttonRoot = document.getElementById('polyglot-trigger-root');
      if (buttonRoot && target && !buttonRoot.contains(target)) {
        hideFloatingButton();
      }
    }
  },
  true
);

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (isPopupShown()) hideTranslationPopup();
  if (isFloatingButtonShown()) hideFloatingButton();
});

// ---------------------------------------------------------------------------
// Keep the trigger anchored while the page moves
// ---------------------------------------------------------------------------

function syncFloatingButtonPosition(): void {
  if (!isFloatingButtonShown()) return;

  if (!selectionRange) {
    hideFloatingButton();
    return;
  }

  const rect = selectionRange.getBoundingClientRect();
  const offScreen =
    rect.bottom < 0 ||
    rect.top > window.innerHeight ||
    rect.right < 0 ||
    rect.left > window.innerWidth ||
    (rect.width === 0 && rect.height === 0);

  if (offScreen) {
    hideFloatingButton();
    return;
  }

  repositionFloatingButton(rect);
}

function onViewportChange(): void {
  if (repositionFrame !== null) return;
  repositionFrame = window.requestAnimationFrame(() => {
    repositionFrame = null;
    syncFloatingButtonPosition();
  });
}

// `capture` catches scrolling inside nested containers too, not just the page.
document.addEventListener('scroll', onViewportChange, { passive: true, capture: true });
window.addEventListener('resize', onViewportChange, { passive: true });

export { handleTextSelection, triggerTranslation };
