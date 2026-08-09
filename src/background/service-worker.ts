/**
 * Background Service Worker for Polyglot Web Translator
 *
 * Owns everything that must not live in a content script: API keys, network
 * calls to the providers, the context menu, the history store, and routing a
 * finished translation to whichever surface the user asked for.
 */

import { storage } from '@/shared/browser-api';
import {
  DEFAULT_PREFERENCES,
  MAX_HISTORY_ENTRIES,
  MAX_SELECTION_LENGTH,
  MODEL_PROBE_TEXT,
  STORAGE_KEYS
} from '@/shared/constants';
import { getTranslations, type LanguageCode } from '@/shared/i18n';
import { debug, debugWarn, errorMessage, reportError } from '@/shared/logger';
import { generateId } from '@/shared/utils';
import type {
  ApiKeys,
  ExtensionMessage,
  HistoryEntry,
  ModelCheckResult,
  ProviderChecks,
  ProviderType,
  TranslateMessagePayload,
  TranslationErrorCode,
  TranslationResponsePayload,
  UserPreferences,
  ValidationResult
} from '@/shared/types';
import type { TranslationOutput } from './api/shared';
import { translateWithGemini } from './api/gemini';
import { translateWithOpenAI } from './api/openai';
import { translateWithClaude } from './api/claude';
import { translateWithOpenRouter } from './api/openrouter';
import {
  validateGeminiKey,
  validateOpenAIKey,
  validateClaudeKey,
  validateOpenRouterKey
} from './api/validate';

debug('background worker loaded');

const CONTEXT_MENU_ID = 'translate-selection';

/** A translation failure that already carries a UI-actionable reason. */
class TranslationError extends Error {
  constructor(message: string, readonly code: TranslationErrorCode) {
    super(message);
    this.name = 'TranslationError';
  }
}

// ======================
// Preferences
// ======================

async function readPreferences(): Promise<UserPreferences> {
  try {
    const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
    return { ...DEFAULT_PREFERENCES, ...(data.preferences ?? {}) };
  } catch (error) {
    reportError('read preferences', error);
    return DEFAULT_PREFERENCES;
  }
}

// ======================
// Security: Rate Limiting
// ======================

const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute

const RATE_LIMITS: Record<string, number> = {
  translate: 30, // 30 translations per minute
  validate_gemini: 10,
  validate_openai: 10,
  validate_claude: 10,
  validate_openrouter: 10,
  default: 20
};

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  const maxRequests = RATE_LIMITS[key] ?? RATE_LIMITS.default;

  if (!entry || now > entry.resetTime) {
    rateLimitMap.set(key, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }

  if (entry.count >= maxRequests) {
    return false;
  }

  entry.count++;
  return true;
}

// ======================
// Security: Input Validation
// ======================

const API_KEY_PATTERNS: Record<string, RegExp> = {
  gemini: /^[A-Za-z0-9_-]{30,50}$/,
  openai: /^sk-[A-Za-z0-9_-]{20,200}$/,
  claude: /^sk-ant-[A-Za-z0-9_-]{20,200}$/,
  openrouter: /^sk-or-[A-Za-z0-9_-]{20,200}$/
};

function validateApiKeyFormat(provider: string, apiKey: unknown): ValidationResult {
  if (!apiKey || typeof apiKey !== 'string') {
    return { valid: false, error: 'API key is required' };
  }

  const trimmedKey = apiKey.trim();

  if (trimmedKey.length < 20) {
    return { valid: false, error: 'API key is too short' };
  }
  if (trimmedKey.length > 250) {
    return { valid: false, error: 'API key is too long' };
  }
  // Anything outside the printable key alphabet is a paste accident at best.
  if (/[<>"'`;&|\s]/.test(trimmedKey)) {
    return { valid: false, error: 'API key contains invalid characters' };
  }

  const pattern = API_KEY_PATTERNS[provider];
  if (pattern && !pattern.test(trimmedKey)) {
    debugWarn(`${provider} key does not match the expected shape — trying anyway`);
  }

  return { valid: true };
}

// ======================
// Side panel presence
// ======================

/**
 * Side panels announce themselves over a long-lived port, which is the only
 * reliable way to know whether one is currently visible.
 */
const openSidePanels = new Set<chrome.runtime.Port>();

chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'polyglot-sidepanel') return;

  openSidePanels.add(port);
  debug('side panel connected');

  port.onDisconnect.addListener(() => {
    openSidePanels.delete(port);
    void chrome.runtime.lastError;
    debug('side panel disconnected');
  });
});

function isSidePanelOpen(): boolean {
  return openSidePanels.size > 0;
}

/**
 * Best-effort side panel open. Chrome only allows this inside a user gesture,
 * which context menu and command handlers provide but message handlers do not.
 */
async function tryOpenSidePanel(tabId?: number, windowId?: number): Promise<boolean> {
  if (typeof chrome.sidePanel?.open !== 'function') return false;

  try {
    if (typeof windowId === 'number') {
      await chrome.sidePanel.open({ windowId });
    } else if (typeof tabId === 'number') {
      await chrome.sidePanel.open({ tabId });
    } else {
      return false;
    }
    return true;
  } catch (error) {
    debugWarn('side panel open refused', errorMessage(error));
    return false;
  }
}

// ======================
// Lifecycle
// ======================

chrome.runtime.onInstalled.addListener(async (details) => {
  debug('installed/updated', details.reason);

  try {
    const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
    if (!data.preferences) {
      await storage.set({
        [STORAGE_KEYS.PREFERENCES]: DEFAULT_PREFERENCES,
        [STORAGE_KEYS.API_KEYS]: {},
        [STORAGE_KEYS.HISTORY]: []
      });
      debug('default settings written');
    }
  } catch (error) {
    reportError('initialize settings', error);
  }

  await syncContextMenu();
});

chrome.runtime.onStartup.addListener(() => {
  void syncContextMenu();
});

// The worker can be respawned by any event, so the menu is rebuilt on load too.
void syncContextMenu();

/**
 * Create, relabel or remove the context menu so it always matches the
 * `enableContextMenu` preference and the chosen interface language.
 */
async function syncContextMenu(): Promise<void> {
  const preferences = await readPreferences();
  const t = getTranslations((preferences.language ?? 'en') as LanguageCode);

  await new Promise<void>((resolve) => {
    chrome.contextMenus.removeAll(() => {
      void chrome.runtime.lastError;
      resolve();
    });
  });

  if (!preferences.enableContextMenu) {
    debug('context menu disabled by preference');
    return;
  }

  chrome.contextMenus.create(
    {
      id: CONTEXT_MENU_ID,
      title: t.contextMenu.translateSelection,
      contexts: ['selection']
    },
    () => {
      const error = chrome.runtime.lastError;
      if (error) debugWarn('context menu create failed', error.message);
    }
  );
}

// Keep the menu and its label in sync when settings change elsewhere.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes[STORAGE_KEYS.PREFERENCES]) return;

  const previous = changes[STORAGE_KEYS.PREFERENCES].oldValue as UserPreferences | undefined;
  const next = changes[STORAGE_KEYS.PREFERENCES].newValue as UserPreferences | undefined;

  if (
    previous?.enableContextMenu !== next?.enableContextMenu ||
    previous?.language !== next?.language
  ) {
    void syncContextMenu();
  }
});

// ======================
// Translation triggers
// ======================

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_ID || !info.selectionText || !tab?.id) return;

  const preferences = await readPreferences();

  // A context menu click is a user gesture, so this is the one reliable place
  // we are allowed to reveal the side panel on the user's behalf.
  if (preferences.displayMode !== 'popup') {
    await tryOpenSidePanel(tab.id, tab.windowId);
  }

  await dispatchToContentScript(tab.id, {
    text: info.selectionText,
    provider: preferences.defaultProvider,
    targetLang: preferences.defaultTargetLang,
    model: preferences.selectedModels?.[preferences.defaultProvider] ?? ''
  });
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'translate-selection') return;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;

  const preferences = await readPreferences();
  if (preferences.displayMode !== 'popup') {
    await tryOpenSidePanel(tab.id, tab.windowId);
  }

  chrome.tabs.sendMessage(tab.id, { type: 'TRANSLATE_SELECTION_COMMAND', payload: {} }, () => {
    // No content script on this page (chrome://, PDF viewer, store pages…).
    void chrome.runtime.lastError;
  });
});

/**
 * Ask the content script to render a translation, injecting it first if the tab
 * predates the extension being installed or reloaded.
 */
async function dispatchToContentScript(
  tabId: number,
  payload: {
    text: string;
    provider: ProviderType;
    targetLang: string;
    model: string;
  }
): Promise<void> {
  const message = { type: 'SHOW_TRANSLATION_UI', payload };

  const delivered = await new Promise<boolean>((resolve) => {
    chrome.tabs.sendMessage(tabId, message, () => resolve(!chrome.runtime.lastError));
  });

  if (delivered) return;

  debug('content script missing, injecting');

  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content-script.js'] });
    // Give the freshly injected script a tick to register its listener.
    setTimeout(() => {
      chrome.tabs.sendMessage(tabId, message, () => void chrome.runtime.lastError);
    }, 200);
  } catch (error) {
    reportError('inject content script', error);
    chrome.notifications?.create({
      type: 'basic',
      iconUrl: 'icons/icons-dark-theme/icon128.png',
      title: 'Polyglot Web Translator',
      message: 'This page does not allow translation. Try reloading it first.'
    });
  }
}

// ======================
// Messaging
// ======================

/**
 * Extension pages (popup, options, side panel) are trusted with API keys and
 * destructive history operations; content scripts are not.
 *
 * The decision is made on the sender's origin alone. Checking `sender.tab` here
 * would be wrong: `options_page` is hosted in an ordinary tab, so the settings
 * page carries a `tab` exactly like a content script does, and testing a key
 * from Settings would be refused as unauthorised. A content script's `url` is
 * the http(s) page it runs in, so the origin check already excludes it.
 */
function isExtensionPage(sender: chrome.runtime.MessageSender): boolean {
  if (sender.id !== chrome.runtime.id) return false;
  return Boolean(sender.url?.startsWith(chrome.runtime.getURL('')));
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id) {
    debugWarn('rejected message from foreign sender');
    sendResponse({ error: 'Unauthorized sender' });
    return false;
  }

  debug('message', message.type);

  switch (message.type) {
    case 'TRANSLATE': {
      if (!checkRateLimit('translate')) {
        sendResponse({
          success: false,
          error: 'Too many translation requests. Please wait a moment.',
          errorCode: 'rate-limited'
        } satisfies TranslationResponsePayload);
        return true;
      }

      handleTranslation(message.payload as TranslateMessagePayload)
        .then(sendResponse)
        .catch((error: unknown) => {
          reportError('translate', error);
          sendResponse({
            success: false,
            error: errorMessage(error, 'Translation failed'),
            errorCode: error instanceof TranslationError ? error.code : 'unknown'
          } satisfies TranslationResponsePayload);
        });

      return true;
    }

    case 'GET_SETTINGS': {
      const trusted = isExtensionPage(sender);

      readPreferences()
        .then(async (preferences) => {
          if (!trusted) {
            // Content scripts never see API keys.
            sendResponse({
              preferences,
              sidePanelOpen: isSidePanelOpen(),
              sidePanelSupported: typeof chrome.sidePanel?.open === 'function'
            });
            return;
          }

          const keys = await storage.get<{ apiKeys: ApiKeys }>([STORAGE_KEYS.API_KEYS]);
          sendResponse({
            preferences,
            apiKeys: keys.apiKeys ?? {},
            sidePanelOpen: isSidePanelOpen(),
            sidePanelSupported: typeof chrome.sidePanel?.open === 'function'
          });
        })
        .catch((error: unknown) => sendResponse({ error: errorMessage(error) }));

      return true;
    }

    case 'GET_HISTORY': {
      readHistory()
        .then((history) => sendResponse({ history }))
        .catch((error: unknown) => sendResponse({ history: [], error: errorMessage(error) }));
      return true;
    }

    case 'DELETE_HISTORY_ENTRY': {
      if (!isExtensionPage(sender)) {
        sendResponse({ success: false, error: 'Unauthorized' });
        return true;
      }

      const { id } = message.payload as { id: string };
      readHistory()
        .then((history) =>
          storage.set({ [STORAGE_KEYS.HISTORY]: history.filter((entry) => entry.id !== id) })
        )
        .then(() => sendResponse({ success: true }))
        .catch((error: unknown) => sendResponse({ success: false, error: errorMessage(error) }));

      return true;
    }

    case 'CLEAR_HISTORY': {
      if (!isExtensionPage(sender)) {
        sendResponse({ success: false, error: 'Unauthorized' });
        return true;
      }

      storage
        .set({ [STORAGE_KEYS.HISTORY]: [] })
        .then(() => sendResponse({ success: true }))
        .catch((error: unknown) => sendResponse({ success: false, error: errorMessage(error) }));

      return true;
    }

    case 'OPEN_OPTIONS_PAGE': {
      chrome.runtime.openOptionsPage();
      sendResponse({ success: true });
      return false;
    }

    case 'OPEN_SIDE_PANEL': {
      const { windowId, tabId } = (message.payload ?? {}) as { windowId?: number; tabId?: number };
      tryOpenSidePanel(tabId ?? sender.tab?.id, windowId ?? sender.tab?.windowId)
        .then((opened) => sendResponse({ success: opened }))
        .catch(() => sendResponse({ success: false }));
      return true;
    }

    case 'VALIDATE_MODEL': {
      if (!isExtensionPage(sender)) {
        sendResponse({ ok: false, error: 'Model checks can only run from the extension’s own pages.' });
        return true;
      }

      const { provider, apiKey, model, targetLang } = message.payload as {
        provider: ProviderType;
        apiKey: string;
        model: string;
        targetLang: string;
      };

      if (!checkRateLimit(`validate_${provider}`)) {
        sendResponse({ ok: false, error: 'Too many checks. Please wait a minute.' });
        return true;
      }

      probeModel(provider, apiKey, model, targetLang)
        .then(sendResponse)
        .catch((error: unknown) => sendResponse({ ok: false, error: errorMessage(error) }));

      return true;
    }

    case 'VALIDATE_API_KEY': {
      if (!isExtensionPage(sender)) {
        debugWarn('key validation rejected for sender', sender.url);
        sendResponse({
          valid: false,
          error: 'Key checks can only run from the extension’s own pages.'
        });
        return true;
      }

      const { provider, apiKey } = message.payload as { provider: string; apiKey: string };

      if (!checkRateLimit(`validate_${provider}`)) {
        sendResponse({ valid: false, error: 'Too many validation requests. Please wait a minute.' });
        return true;
      }

      const formatCheck = validateApiKeyFormat(provider, apiKey);
      if (!formatCheck.valid) {
        sendResponse(formatCheck);
        return true;
      }

      validateApiKey(provider, apiKey.trim())
        .then(sendResponse)
        .catch((error: unknown) => sendResponse({ valid: false, error: errorMessage(error) }));

      return true;
    }

    default:
      return false;
  }
});

// ======================
// Translation
// ======================

async function handleTranslation(
  payload: TranslateMessagePayload
): Promise<TranslationResponsePayload> {
  const text = (payload?.text ?? '').trim();

  if (!text) {
    throw new TranslationError('Nothing to translate.', 'empty-text');
  }
  if (text.length > MAX_SELECTION_LENGTH) {
    throw new TranslationError(
      `Selection is too long (${text.length} characters, limit ${MAX_SELECTION_LENGTH}).`,
      'empty-text'
    );
  }

  const preferences = await readPreferences();
  const provider = payload.provider ?? preferences.defaultProvider;
  const targetLang = payload.targetLang || preferences.defaultTargetLang;
  const model = payload.model || preferences.selectedModels?.[provider] || '';

  const data = await storage.get<{ apiKeys: ApiKeys }>([STORAGE_KEYS.API_KEYS]);
  const apiKey = data.apiKeys?.[provider]?.trim();

  if (!apiKey) {
    throw new TranslationError(
      `No API key saved for ${provider}. Add one in Settings to start translating.`,
      'no-api-key'
    );
  }

  if (!model) {
    throw new TranslationError(
      `No model selected for ${provider}. Choose one in Settings → API Providers.`,
      'no-model'
    );
  }

  let output: TranslationOutput;
  try {
    output = await callProvider(provider, text, targetLang, apiKey, model);
  } catch (error) {
    // Settings trusts a cached verdict so it does not re-spend tokens on a pair
    // it already proved. A real translation just disproved it — most likely the
    // model was retired — so drop the verdict and let Settings re-check, and in
    // automatic mode move the provider onto something that answers.
    await invalidateProviderCheck(provider);
    throw error;
  }

  const entry: HistoryEntry = {
    id: generateId(),
    originalText: text,
    translation: output.text,
    detectedSourceLang: payload.sourceLang ?? 'auto',
    sourceLang: payload.sourceLang ?? 'auto',
    targetLang,
    provider,
    model,
    timestamp: Date.now(),
    truncated: output.truncated || undefined,
    dictionary: output.dictionary
  };

  await appendHistory(entry);

  // Any open side panel mirrors the result immediately.
  chrome.runtime.sendMessage({ type: 'TRANSLATION_BROADCAST', payload: { entry } }, () => {
    void chrome.runtime.lastError;
  });

  return {
    success: true,
    result: {
      translation: entry.translation,
      detectedSourceLang: entry.detectedSourceLang,
      provider,
      model,
      timestamp: entry.timestamp,
      truncated: entry.truncated,
      dictionary: entry.dictionary
    }
  };
}

/** Forget that a provider was ever proven, so Settings checks it again. */
async function invalidateProviderCheck(provider: ProviderType): Promise<void> {
  try {
    const data = await storage.get<{ providerChecks: ProviderChecks }>([
      STORAGE_KEYS.PROVIDER_CHECKS
    ]);
    const checks = data.providerChecks ?? {};
    const existing = checks[provider];
    if (!existing) return;

    await storage.set({
      [STORAGE_KEYS.PROVIDER_CHECKS]: {
        ...checks,
        [provider]: { ...existing, modelValid: false, checkedAt: undefined }
      }
    });
  } catch (error) {
    reportError('invalidate provider check', error);
  }
}

function callProvider(
  provider: ProviderType,
  text: string,
  targetLang: string,
  apiKey: string,
  model: string
): Promise<TranslationOutput> {
  switch (provider) {
    case 'gemini':
      return translateWithGemini(text, targetLang, apiKey, model);
    case 'openai':
      return translateWithOpenAI(text, targetLang, apiKey, model);
    case 'claude':
      return translateWithClaude(text, targetLang, apiKey, model);
    case 'openrouter':
      return translateWithOpenRouter(text, targetLang, apiKey, model);
    default:
      return Promise.reject(new TranslationError(`Unsupported provider: ${provider}`, 'unknown'));
  }
}

// ======================
// History
// ======================

async function readHistory(): Promise<HistoryEntry[]> {
  const data = await storage.get<{ history: HistoryEntry[] }>([STORAGE_KEYS.HISTORY]);
  return Array.isArray(data.history) ? data.history : [];
}

async function appendHistory(entry: HistoryEntry): Promise<void> {
  try {
    const history = await readHistory();
    history.unshift(entry);
    await storage.set({ [STORAGE_KEYS.HISTORY]: history.slice(0, MAX_HISTORY_ENTRIES) });
  } catch (error) {
    reportError('save history', error);
  }
}

// ======================
// Key validation
// ======================

/**
 * Try the chosen model on a real translation.
 *
 * A model can be listed in the catalogue and still fail in use — retired,
 * not enabled for the account, or rejecting the request shape. Running the
 * exact path a translation takes is the only check that proves the pair works,
 * and its output doubles as a sample to show the user.
 */
async function probeModel(
  provider: ProviderType,
  apiKey: string,
  model: string,
  targetLang: string
): Promise<ModelCheckResult> {
  if (!apiKey?.trim()) return { ok: false, error: 'Add an API key first.' };
  if (!model?.trim()) return { ok: false, error: 'No model selected.' };

  try {
    const output = await callProvider(
      provider,
      MODEL_PROBE_TEXT,
      targetLang || DEFAULT_PREFERENCES.defaultTargetLang,
      apiKey.trim(),
      model.trim()
    );
    return { ok: true, sample: output.text };
  } catch (error) {
    return { ok: false, error: errorMessage(error, 'The model did not respond.') };
  }
}

function validateApiKey(provider: string, apiKey: string): Promise<ValidationResult> {
  switch (provider) {
    case 'gemini':
      return validateGeminiKey(apiKey);
    case 'openai':
      return validateOpenAIKey(apiKey);
    case 'claude':
      return validateClaudeKey(apiKey);
    case 'openrouter':
      return validateOpenRouterKey(apiKey);
    default:
      return Promise.resolve({ valid: false, error: `Unsupported provider: ${provider}` });
  }
}

export { handleTranslation };
