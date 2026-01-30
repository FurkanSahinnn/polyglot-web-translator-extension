/**
 * Content Script for AI Translator Extension
 * Handles text selection, UI injection, and translation display
 */

import { runtime } from '@/shared/browser-api';
import type {
  ExtensionMessage,
  TranslateMessagePayload,
  TranslationResponsePayload
} from '@/shared/types';
import { showTranslationPopup, hideTranslationPopup, isPopupShown } from './popup-renderer';
import { showFloatingButton, hideFloatingButton, isFloatingButtonShown } from './floating-button-renderer';

console.log('AI Translator: Content script loaded');

let selectedText = '';
let floatingButtonEnabled = true;
let userPreferences: any = null;
let floatingButtonTimeout: number | null = null;
let isTranslating = false; // Flag to prevent popup from being hidden during translation

// Load user preferences on init
runtime.sendMessage({ type: 'GET_SETTINGS', payload: {} })
  .then((settings: any) => {
    userPreferences = settings.preferences || {};
    floatingButtonEnabled = userPreferences.enableFloatingButton !== false;
    console.log('AI Translator: Preferences loaded, floating button:', floatingButtonEnabled);
  })
  .catch(err => console.error('Failed to load preferences:', err));

/**
 * Listen for text selection events
 */
document.addEventListener('mouseup', handleTextSelection);
document.addEventListener('keyup', (e) => {
  // Handle keyboard selection (Shift + arrows, etc.)
  if (e.shiftKey) {
    handleTextSelection();
  }
});

/**
 * Handle text selection
 */
function handleTextSelection() {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) {
    hideFloatingButton();
    return;
  }

  const text = selection.toString().trim();

  if (text.length > 0 && text.length < 10000) {
    selectedText = text;
    console.log('Text selected (length:', text.length, '):', text.substring(0, 50));

    // Show floating button near selection if enabled (with debounce)
    if (floatingButtonEnabled && !isPopupShown()) {
      // Clear any pending timeout
      if (floatingButtonTimeout) {
        clearTimeout(floatingButtonTimeout);
      }

      // Debounce to prevent flickering on rapid selection changes
      floatingButtonTimeout = window.setTimeout(() => {
        if (selectedText && !isPopupShown()) {
          showFloatingButton(() => {
            // Trigger translation when button is clicked
            triggerTranslation();
          });
        }
      }, 150);
    }
  } else {
    selectedText = '';
    // Clear timeout and hide button
    if (floatingButtonTimeout) {
      clearTimeout(floatingButtonTimeout);
      floatingButtonTimeout = null;
    }
    hideFloatingButton();
    if (text.length >= 10000) {
      console.warn('Text too long for translation:', text.length, 'characters');
    }
  }
}

/**
 * Trigger translation with current settings
 */
function triggerTranslation() {
  if (!selectedText) return;

  runtime
    .sendMessage({ type: 'GET_SETTINGS', payload: {} })
    .then((settings: any) => {
      const preferences = settings.preferences || {};
      const provider = preferences.defaultProvider || 'gemini';
      const model = preferences.selectedModels?.[provider] || 'gemini-2.5-flash';
      handleTranslationRequest(
        selectedText,
        provider,
        preferences.defaultTargetLang || 'en',
        model
      );
    })
    .catch(err => {
      console.error('Failed to get settings:', err);
    });
}

/**
 * Listen for messages from background script
 */
chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  console.log('Content script received message:', message.type);

  if (message.type === 'SHOW_TRANSLATION_UI') {
    const payload = message.payload as any;
    handleTranslationRequest(payload.text, payload.provider, payload.targetLang, payload.model);
    sendResponse({ received: true });
  }

  if (message.type === 'TRANSLATE_SELECTION_COMMAND') {
    if (selectedText) {
      hideFloatingButton();
      triggerTranslation();
    }
    sendResponse({ received: true });
  }
});

/**
 * Get cursor position for popup placement
 * Note: Using fixed position, so we use viewport coordinates (no scroll offset)
 */
function getPopupPosition(): { x: number; y: number } {
  const selection = window.getSelection();
  if (selection && selection.rangeCount > 0) {
    const range = selection.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    
    // Position popup below the selection with some offset
    // Using fixed position, so coordinates are relative to viewport
    return {
      x: rect.left,
      y: rect.bottom + 10
    };
  }
  
  // Fallback to center of viewport
  return {
    x: window.innerWidth / 2 - 200,
    y: window.innerHeight / 2 - 200
  };
}

/**
 * Request translation from background script
 */
async function handleTranslationRequest(
  text: string,
  provider: string,
  targetLang: string,
  model: string
) {
  console.log('Requesting translation:', { text: text.substring(0, 50), provider, targetLang, model });

  const position = getPopupPosition();

  // Set translating flag to prevent popup from being hidden
  isTranslating = true;

  // Get current theme and language from preferences
  const currentTheme = userPreferences?.theme || 'auto';
  const currentLanguage = userPreferences?.language || 'en';

  // Show loading state
  showTranslationPopup({
    originalText: text,
    isLoading: true,
    position,
    theme: currentTheme,
    language: currentLanguage
  });

  try {
    const response = await runtime.sendMessage<TranslationResponsePayload>({
      type: 'TRANSLATE',
      payload: {
        text,
        provider,
        targetLang,
        model
      } as TranslateMessagePayload
    });

    console.log('Translation response received:', response);

    // Check if we got a valid response
    if (!response) {
      throw new Error('No response from background script. Please reload the extension.');
    }

    if (response.success && response.result) {
      // Show translation result
      console.log('Showing translation result popup...');
      showTranslationPopup({
        originalText: text,
        translation: response.result.translation,
        isLoading: false,
        provider: provider,
        model: model,
        position,
        theme: currentTheme,
        language: currentLanguage
      });
      console.log('Translation popup should now be visible');
    } else {
      // Show error
      console.log('Showing error popup...');
      showTranslationPopup({
        originalText: text,
        isLoading: false,
        error: response.error || 'Translation failed',
        position,
        theme: currentTheme,
        language: currentLanguage
      });
    }
  } catch (error) {
    console.error('Translation request failed:', error);
    // Show error
    showTranslationPopup({
      originalText: text,
      isLoading: false,
      error: 'Failed to connect to translation service',
      position,
      theme: currentTheme,
      language: currentLanguage
    });
  } finally {
    // Reset translating flag
    isTranslating = false;
  }
}

// Close popup when clicking outside
document.addEventListener('mousedown', (e) => {
  const target = e.target as HTMLElement;

  // Handle popup close - but not during active translation
  if (isPopupShown() && !isTranslating) {
    const popupRoot = document.getElementById('ai-translator-popup-root');
    if (popupRoot && !popupRoot.contains(target)) {
      hideTranslationPopup();
    }
  }

  // Handle floating button close (but not if clicking the button itself)
  if (isFloatingButtonShown()) {
    const buttonRoot = document.getElementById('ai-translator-floating-btn-root');
    if (buttonRoot && !buttonRoot.contains(target)) {
      hideFloatingButton();
    }
  }
});

// Close popup/button on Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (isPopupShown()) {
      hideTranslationPopup();
    }
    if (isFloatingButtonShown()) {
      hideFloatingButton();
    }
  }
});

// Hide floating button on scroll
let scrollTimeout: number | null = null;
document.addEventListener('scroll', () => {
  if (isFloatingButtonShown()) {
    hideFloatingButton();
  }

  // Clear selection after scroll
  if (scrollTimeout) {
    clearTimeout(scrollTimeout);
  }
  scrollTimeout = window.setTimeout(() => {
    selectedText = '';
  }, 100);
}, { passive: true });

// Export for testing
export { handleTextSelection, handleTranslationRequest, triggerTranslation };
