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
 * Handle messages from content scripts and popup
 */
chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  console.log('Background received message:', message.type);

  if (message.type === 'TRANSLATE') {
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
    storage
      .get([STORAGE_KEYS.PREFERENCES, STORAGE_KEYS.API_KEYS])
      .then((data) => sendResponse(data))
      .catch((error) => sendResponse({ error: error.message }));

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
    storage
      .set({ [STORAGE_KEYS.HISTORY]: [] })
      .then(() => sendResponse({ success: true }))
      .catch((error) => sendResponse({ success: false, error: error.message }));

    return true;
  }

  if (message.type === 'VALIDATE_API_KEY') {
    const { provider, apiKey, model } = message.payload as { provider: string; apiKey: string; model: string };
    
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
