import type { ProviderConfig, ProviderType, UserPreferences } from './types';

/**
 * Provider configurations.
 * Model lists are fetched from each provider's API at runtime — nothing is hardcoded.
 */
export const PROVIDERS: Record<ProviderType, ProviderConfig> = {
  gemini: {
    name: 'gemini',
    displayName: 'Google Gemini',
    shortName: 'Gemini',
    apiKeyRequired: true,
    // The model catalogue is behind the key for Gemini.
    modelsPublic: false,
    accent: '#1a73e8',
    consoleUrl: 'https://aistudio.google.com/app/apikey',
    keyHint: 'AIza…',
    freeTier: true
  },
  openai: {
    name: 'openai',
    displayName: 'OpenAI',
    shortName: 'OpenAI',
    apiKeyRequired: true,
    modelsPublic: false,
    accent: '#10a37f',
    consoleUrl: 'https://platform.openai.com/api-keys',
    keyHint: 'sk-…',
    freeTier: false
  },
  claude: {
    name: 'claude',
    displayName: 'Anthropic Claude',
    shortName: 'Claude',
    apiKeyRequired: true,
    modelsPublic: false,
    accent: '#d97757',
    consoleUrl: 'https://console.anthropic.com/settings/keys',
    keyHint: 'sk-ant-…',
    freeTier: false
  },
  openrouter: {
    name: 'openrouter',
    displayName: 'OpenRouter',
    shortName: 'OpenRouter',
    // The catalogue endpoint is public, but chat completions still need a key.
    apiKeyRequired: true,
    modelsPublic: true,
    accent: '#6467f2',
    consoleUrl: 'https://openrouter.ai/keys',
    keyHint: 'sk-or-…',
    freeTier: true
  }
};

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderType[];

/**
 * Default selected models for each provider — empty until the user picks one
 * from the fetched catalogue.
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
  selectedModels: DEFAULT_SELECTED_MODELS,
  modelSelection: {}
};

/**
 * Languages offered as translation targets.
 * `name` is the canonical English name — it is what gets sent to the models,
 * because a bare ISO code ("tr", "zh") is ambiguous inside a prompt.
 */
export const COMMON_LANGUAGES = [
  { code: 'en', name: 'English', flag: '🇬🇧' },
  { code: 'tr', name: 'Turkish', flag: '🇹🇷' },
  { code: 'es', name: 'Spanish', flag: '🇪🇸' },
  { code: 'fr', name: 'French', flag: '🇫🇷' },
  { code: 'de', name: 'German', flag: '🇩🇪' },
  { code: 'it', name: 'Italian', flag: '🇮🇹' },
  { code: 'pt', name: 'Portuguese', flag: '🇵🇹' },
  { code: 'nl', name: 'Dutch', flag: '🇳🇱' },
  { code: 'pl', name: 'Polish', flag: '🇵🇱' },
  { code: 'ru', name: 'Russian', flag: '🇷🇺' },
  { code: 'uk', name: 'Ukrainian', flag: '🇺🇦' },
  { code: 'ar', name: 'Arabic', flag: '🇸🇦' },
  { code: 'fa', name: 'Persian', flag: '🇮🇷' },
  { code: 'hi', name: 'Hindi', flag: '🇮🇳' },
  { code: 'ja', name: 'Japanese', flag: '🇯🇵' },
  { code: 'ko', name: 'Korean', flag: '🇰🇷' },
  { code: 'zh', name: 'Chinese (Simplified)', flag: '🇨🇳' },
  { code: 'id', name: 'Indonesian', flag: '🇮🇩' },
  { code: 'vi', name: 'Vietnamese', flag: '🇻🇳' },
  { code: 'el', name: 'Greek', flag: '🇬🇷' },
  { code: 'sv', name: 'Swedish', flag: '🇸🇪' },
  { code: 'az', name: 'Azerbaijani', flag: '🇦🇿' },
] as const;

const LANGUAGE_NAME_BY_CODE: Record<string, string> = Object.fromEntries(
  COMMON_LANGUAGES.map((language) => [language.code, language.name])
);

/**
 * Resolve an ISO code to the English language name used in prompts.
 * Unknown codes are passed through so a custom value still reaches the model.
 */
export function resolveLanguageName(code: string): string {
  return LANGUAGE_NAME_BY_CODE[code] ?? code;
}

/**
 * Storage keys for chrome.storage
 */
export const STORAGE_KEYS = {
  API_KEYS: 'apiKeys',
  PREFERENCES: 'preferences',
  HISTORY: 'history',
  DYNAMIC_MODELS: 'dynamicModels',
  PROVIDER_CHECKS: 'providerChecks'
} as const;

/**
 * Sentence used to prove a key/model pair actually translates.
 * Deliberately punctuated so it takes the prose path rather than the
 * dictionary path, and short enough that the probe costs a few tokens.
 */
export const MODEL_PROBE_TEXT = 'Hello, how are you today?';

/**
 * Maximum history entries to store
 */
export const MAX_HISTORY_ENTRIES = 100;

/**
 * Longest selection accepted for a single translation request.
 */
export const MAX_SELECTION_LENGTH = 10000;

/**
 * Translation timeout (ms)
 */
export const TRANSLATION_TIMEOUT = 60000; // 60 seconds for longer texts
