import type { ProviderConfig, UserPreferences } from './types';

/**
 * Provider configurations
 * Models are now fetched dynamically from APIs - no hardcoded lists
 */
export const PROVIDERS: Record<string, ProviderConfig> = {
  gemini: {
    name: 'gemini',
    displayName: 'Google Gemini',
    apiKeyRequired: true,
    models: [] // Fetched dynamically from API
  },
  openai: {
    name: 'openai',
    displayName: 'OpenAI',
    apiKeyRequired: true,
    models: [] // Fetched dynamically from API
  },
  claude: {
    name: 'claude',
    displayName: 'Anthropic Claude',
    apiKeyRequired: true,
    models: [] // Fetched dynamically from API
  },
  openrouter: {
    name: 'openrouter',
    displayName: 'OpenRouter',
    apiKeyRequired: false, // OpenRouter has public endpoint
    models: [] // Fetched dynamically from API
  }
};

/**
 * Default selected models for each provider (used as fallback)
 */
export const DEFAULT_SELECTED_MODELS = {
  gemini: '',
  openai: '',
  claude: '',
  openrouter: ''
};

/**
 * Default user preferences
 */
export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultProvider: 'gemini',
  defaultTargetLang: 'en',
  theme: 'auto',
  language: 'en',
  displayMode: 'popup',
  enableFloatingButton: true,
  enableContextMenu: true,
  autoDetectLanguage: true,
  selectedModels: DEFAULT_SELECTED_MODELS
};

/**
 * Common languages for quick selection
 */
export const COMMON_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Spanish' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'pt', name: 'Portuguese' },
  { code: 'ru', name: 'Russian' },
  { code: 'ja', name: 'Japanese' },
  { code: 'ko', name: 'Korean' },
  { code: 'zh', name: 'Chinese (Simplified)' },
  { code: 'ar', name: 'Arabic' },
  { code: 'hi', name: 'Hindi' },
  { code: 'tr', name: 'Turkish' },
] as const;

/**
 * Storage keys for chrome.storage
 */
export const STORAGE_KEYS = {
  API_KEYS: 'apiKeys',
  PREFERENCES: 'preferences',
  HISTORY: 'history',
  DYNAMIC_MODELS: 'dynamicModels'
} as const;

/**
 * Maximum history entries to store
 */
export const MAX_HISTORY_ENTRIES = 100;

/**
 * Translation timeout (ms)
 */
export const TRANSLATION_TIMEOUT = 60000; // 60 seconds for longer texts
