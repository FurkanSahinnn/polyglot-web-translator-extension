/**
 * Background Service Worker for Polyglot Web Translator Extension
 * Handles translation API calls, context menu, and extension lifecycle
 */

import { storage } from '@/shared/browser-api';
import { STORAGE_KEYS, DEFAULT_PREFERENCES } from '@/shared/constants';
import type {
  ExtensionMessage,
  TranslateMessagePayload,
  TranslationResponsePayload,
  UserPreferences
} from '@/shared/types';
import { translateWithGemini } from './api/gemini';
import { translateWithOpenAI } from './api/openai';
import { translateWithClaude } from './api/claude';
import { translateWithOpenRouter } from './api/openrouter';
import { validateGeminiKey, validateOpenAIKey, validateClaudeKey, validateOpenRouterKey } from './api/validate';

console.log('Polyglot Web Translator: Background service worker loaded');

// ======================
// Security: Rate Limiting
// ======================
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_WINDOW_MS = 60000; // 1 minute

// Different limits for different operations
const RATE_LIMITS: Record<string, number> = {
  translate: 30,           // 30 translations per minute
  validate_gemini: 10,     // 10 validations per minute per provider
  validate_openai: 10,
  validate_claude: 10,
  validate_openrouter: 10,
  default: 20              // Default limit
};

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  const maxRequests = RATE_LIMITS[key] || RATE_LIMITS.default;
  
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
  gemini: /^[A-Za-z0-9_-]{30,50}$/, // Google API keys
  openai: /^sk-[A-Za-z0-9_-]{40,60}$/, // OpenAI keys start with sk-
  claude: /^sk-ant-[A-Za-z0-9_-]{80,120}$/, // Anthropic keys start with sk-ant-
  openrouter: /^sk-or-[A-Za-z0-9_-]{40,80}$/ // OpenRouter keys start with sk-or-
};

function validateApiKeyFormat(provider: string, apiKey: string): { valid: boolean; error?: string } {
  if (!apiKey || typeof apiKey !== 'string') {
    return { valid: false, error: 'API key is required' };
  }
  
  const trimmedKey = apiKey.trim();
  
  if (trimmedKey.length < 20) {
    return { valid: false, error: 'API key is too short' };
  }
  
  if (trimmedKey.length > 200) {
    return { valid: false, error: 'API key is too long' };
  }
  
  // Check for common invalid characters (potential injection)
  if (/[<>"'`;&|]/.test(trimmedKey)) {
    return { valid: false, error: 'API key contains invalid characters' };
  }
  
  // Provider-specific format validation (warning only, don't block)
  const pattern = API_KEY_PATTERNS[provider];
  if (pattern && !pattern.test(trimmedKey)) {
    console.warn(`API key for ${provider} doesn't match expected format - proceeding anyway`);
  }
  
  return { valid: true };
}

// Create context menu immediately when service worker loads
createContextMenu();

/**
 * Initialize extension on install
 */
chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('Polyglot Web Translator: Extension installed/updated', details.reason);

  // Initialize default settings
  try {
    const data = await storage.get<{ preferences?: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
    if (!data.preferences) {
      await storage.set({
        [STORAGE_KEYS.PREFERENCES]: DEFAULT_PREFERENCES,
        [STORAGE_KEYS.API_KEYS]: {},
        [STORAGE_KEYS.HISTORY]: []
      });
      console.log('Polyglot Web Translator: Default settings initialized');
    }
  } catch (error) {
    console.error('Failed to initialize settings:', error);
  }

  // Recreate context menu on install/update
  createContextMenu();
});

/**
 * Create context menu for translation
 */
function createContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'translate-selection',
      title: 'Translate with Polyglot',
      contexts: ['selection']
    });
  });
}

/**
 * Handle context menu clicks
 */
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'translate-selection' && info.selectionText && tab?.id) {
    console.log('Context menu translation requested. Text length:', info.selectionText.length);

    try {
      // Get user preferences
      const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
      const preferences = data.preferences || DEFAULT_PREFERENCES;

      // Function to send translation request
      const sendTranslationRequest = (tabId: number) => {
        chrome.tabs.sendMessage(tabId, {
          type: 'SHOW_TRANSLATION_UI',
          payload: {
            text: info.selectionText,
            provider: preferences.defaultProvider,
            targetLang: preferences.defaultTargetLang,
            model: preferences.selectedModels[preferences.defaultProvider]
          }
        }, (_response) => {
          if (chrome.runtime.lastError) {
            console.error('Failed to send message:', chrome.runtime.lastError.message);
          } else {
            console.log('Translation request sent successfully');
          }
        });
      };

      // Try to send message first
      chrome.tabs.sendMessage(tab.id, {
        type: 'SHOW_TRANSLATION_UI',
        payload: {
          text: info.selectionText,
          provider: preferences.defaultProvider,
          targetLang: preferences.defaultTargetLang,
          model: preferences.selectedModels[preferences.defaultProvider]
        }
      }, (_response) => {
        if (chrome.runtime.lastError) {
          console.log('Content script not loaded, injecting...');
          // Content script not loaded, inject it
          chrome.scripting.executeScript({
            target: { tabId: tab.id! },
            files: ['content-script.js']
          }).then(() => {
            console.log('Content script injected, retrying...');
            // Retry after a short delay
            setTimeout(() => sendTranslationRequest(tab.id!), 200);
          }).catch(err => {
            console.error('Failed to inject content script:', err);
            // Show error notification to user
            chrome.notifications?.create({
              type: 'basic',
              iconUrl: 'icons/polyglot_web_translator_logo_dark_theme.png',
              title: 'Translation Failed',
              message: 'Cannot translate on this page. Try refreshing the page.'
            });
          });
        } else {
          console.log('Translation request sent successfully');
        }
      });
    } catch (error) {
      console.error('Error handling context menu click:', error);
    }
  }
});

/**
 * Handle keyboard shortcut commands
 */
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'translate-selection') {
    console.log('Keyboard shortcut triggered');

    // Get active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      // Send message to content script to translate selected text
      chrome.tabs.sendMessage(tab.id, {
        type: 'TRANSLATE_SELECTION_COMMAND',
        payload: {}
      });
    }
  }
});

/**
 * Verify message sender is from extension context
 */
function isValidExtensionSender(sender: chrome.runtime.MessageSender): boolean {
  // Must have an ID matching our extension
  if (!sender.id || sender.id !== chrome.runtime.id) {
    return false;
  }
  
  // If from a tab, must be from extension pages (popup, options, sidepanel)
  // Content scripts will have sender.tab but that's expected
  if (sender.url) {
    const url = new URL(sender.url);
    // Allow chrome-extension:// URLs (our extension pages)
    if (url.protocol === 'chrome-extension:') {
      return true;
    }
    // Allow content scripts (they have sender.tab)
    if (sender.tab) {
      return true;
    }
  }
  
  return true; // Default allow if from extension context
}

/**
 * Handle messages from content scripts and popup
 */
chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  console.log('Background received message:', message.type, 'from:', sender.url || 'unknown');

  // Verify sender is from our extension
  if (!isValidExtensionSender(sender)) {
    console.warn('Message rejected: invalid sender', sender);
    sendResponse({ error: 'Unauthorized sender' });
    return false;
  }

  if (message.type === 'TRANSLATE') {
    // Security: Rate limiting for translations (30 per minute)
    if (!checkRateLimit('translate')) {
      sendResponse({
        success: false,
        error: 'Too many translation requests. Please wait a moment.'
      });
      return true;
    }
    
    console.log('Processing TRANSLATE message...');
    handleTranslation(message.payload as TranslateMessagePayload)
      .then((response) => {
        console.log('Translation successful, sending response');
        sendResponse(response);
      })
      .catch((error) => {
        console.error('Translation error:', error);
        sendResponse({
          success: false,
          error: error.message || 'Translation failed'
        });
      });

    // Return true to indicate async response
    return true;
  }

  if (message.type === 'GET_SETTINGS') {
    // Security: Only return API keys to extension pages, not content scripts
    const isContentScript = sender.tab !== undefined && sender.url && !sender.url.startsWith('chrome-extension://');
    
    if (isContentScript) {
      // Content scripts only get preferences (no API keys)
      storage
        .get<{ preferences?: UserPreferences }>([STORAGE_KEYS.PREFERENCES])
        .then((data) => sendResponse({ preferences: data.preferences }))
        .catch((error) => sendResponse({ error: error.message }));
    } else {
      // Extension pages (popup, options, sidepanel) get full settings
      storage
        .get([STORAGE_KEYS.PREFERENCES, STORAGE_KEYS.API_KEYS])
        .then((data) => sendResponse(data))
        .catch((error) => sendResponse({ error: error.message }));
    }

    return true;
  }

  if (message.type === 'GET_HISTORY') {
    storage
      .get<{ history: any[] }>([STORAGE_KEYS.HISTORY])
      .then((data) => sendResponse({ history: data.history || [] }))
      .catch((error) => sendResponse({ history: [], error: error.message }));

    return true;
  }

  if (message.type === 'DELETE_HISTORY_ENTRY') {
    // Security: Only allow history deletion from extension pages
    const isContentScript = sender.tab !== undefined && sender.url && !sender.url.startsWith('chrome-extension://');
    
    if (isContentScript) {
      console.warn('History deletion rejected from content script');
      sendResponse({ success: false, error: 'Unauthorized' });
      return true;
    }
    
    const { id } = message.payload as { id: string };

    storage
      .get<{ history: any[] }>([STORAGE_KEYS.HISTORY])
      .then(async (data) => {
        const history = data.history || [];
        const filteredHistory = history.filter(entry => entry.id !== id);
        await storage.set({ [STORAGE_KEYS.HISTORY]: filteredHistory });
        sendResponse({ success: true });
      })
      .catch((error) => sendResponse({ success: false, error: error.message }));

    return true;
  }

  if (message.type === 'CLEAR_HISTORY') {
    // Security: Only allow history clearing from extension pages
    const isContentScript = sender.tab !== undefined && sender.url && !sender.url.startsWith('chrome-extension://');
    
    if (isContentScript) {
      console.warn('History clearing rejected from content script');
      sendResponse({ success: false, error: 'Unauthorized' });
      return true;
    }
    
    storage
      .set({ [STORAGE_KEYS.HISTORY]: [] })
      .then(() => sendResponse({ success: true }))
      .catch((error) => sendResponse({ success: false, error: error.message }));

    return true;
  }

  if (message.type === 'VALIDATE_API_KEY') {
    // Security: Only allow API key validation from extension pages, not content scripts
    const isContentScript = sender.tab !== undefined && sender.url && !sender.url.startsWith('chrome-extension://');
    
    if (isContentScript) {
      console.warn('API key validation rejected from content script');
      sendResponse({ valid: false, error: 'Unauthorized: API key validation not allowed from content scripts' });
      return true;
    }
    
    const { provider, apiKey, model } = message.payload as { provider: string; apiKey: string; model: string };
    
    // Security: Rate limiting - prevent brute force/spam
    const rateLimitKey = `validate_${provider}`;
    if (!checkRateLimit(rateLimitKey)) {
      console.warn('Rate limit exceeded for API key validation');
      sendResponse({ valid: false, error: 'Too many validation requests. Please wait a minute.' });
      return true;
    }
    
    // Security: Input validation - check key format
    const formatCheck = validateApiKeyFormat(provider, apiKey);
    if (!formatCheck.valid) {
      sendResponse({ valid: false, error: formatCheck.error });
      return true;
    }
    
    validateApiKey(provider, apiKey, model)
      .then((result) => sendResponse(result))
      .catch((error) => sendResponse({ valid: false, error: error.message }));

    return true;
  }
});

/**
 * Handle translation request
 */
async function handleTranslation(
  payload: TranslateMessagePayload
): Promise<TranslationResponsePayload> {
  console.log('Translation requested:', payload);

  // Get API keys
  const data = await storage.get<{ apiKeys: any }>([STORAGE_KEYS.API_KEYS]);
  const apiKeys = data.apiKeys || {};

  // Check if API key exists for the provider
  const apiKey = apiKeys[payload.provider];
  if (!apiKey) {
    throw new Error(`No API key configured for ${payload.provider}. Please add your API key in settings.`);
  }

  // Call the appropriate API based on provider
  let translatedText: string;
  
  try {
    switch (payload.provider) {
      case 'gemini':
        translatedText = await translateWithGemini(
          payload.text,
          payload.targetLang,
          apiKey,
          payload.model
        );
        break;
      
      case 'openai':
        translatedText = await translateWithOpenAI(
          payload.text,
          payload.targetLang,
          apiKey,
          payload.model
        );
        break;
      
      case 'claude':
        translatedText = await translateWithClaude(
          payload.text,
          payload.targetLang,
          apiKey,
          payload.model
        );
        break;
      
      case 'openrouter':
        translatedText = await translateWithOpenRouter(
          payload.text,
          payload.targetLang,
          apiKey,
          payload.model
        );
        break;
      
      default:
        throw new Error(`Unsupported provider: ${payload.provider}`);
    }
  } catch (error: any) {
    console.error('Translation API error:', error);
    throw new Error(error.message || 'Translation failed');
  }

  const result = {
    translation: translatedText,
    detectedSourceLang: payload.sourceLang || 'auto',
    provider: payload.provider,
    model: payload.model,
    timestamp: Date.now()
  };

  // Save to history
  try {
    const historyData = await storage.get<{ history: any[] }>([STORAGE_KEYS.HISTORY]);
    const history = historyData.history || [];

    history.unshift({
      id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      originalText: payload.text,
      ...result,
      sourceLang: result.detectedSourceLang,
      targetLang: payload.targetLang
    });

    // Keep only last 100 entries
    if (history.length > 100) {
      history.splice(100);
    }

    await storage.set({ [STORAGE_KEYS.HISTORY]: history });
  } catch (error) {
    console.error('Failed to save to history:', error);
  }

  return {
    success: true,
    result
  };
}

/**
 * Keep service worker alive (Manifest V3 workaround)
 */
chrome.runtime.onStartup.addListener(() => {
  console.log('Polyglot Web Translator: Service worker started');
});

/**
 * Validate API key
 */
async function validateApiKey(
  provider: string,
  apiKey: string,
  model: string
): Promise<{ valid: boolean; error?: string }> {
  console.log('Validating API key for provider:', provider);

  switch (provider) {
    case 'gemini':
      return await validateGeminiKey(apiKey, model);
    
    case 'openai':
      return await validateOpenAIKey(apiKey, model);
    
    case 'claude':
      return await validateClaudeKey(apiKey, model);
    
    case 'openrouter':
      return await validateOpenRouterKey(apiKey, model);
    
    default:
      return {
        valid: false,
        error: `Unsupported provider: ${provider}`
      };
  }
}

// Export for testing
export { handleTranslation };
