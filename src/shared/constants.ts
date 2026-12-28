import type {
  ApiProviderConfig,
  ApiProviderType,
  LocalProviderConfig,
  LocalProviderType,
  ProviderConfig,
  ProviderType,
  UserPreferences
} from './types';

/**
 * API provider configurations.
 * Model lists are fetched from each provider's API at runtime — nothing is hardcoded.
 */
export const API_PROVIDERS: Record<ApiProviderType, ApiProviderConfig> = {
  gemini: {
    kind: 'api',
    name: 'gemini',
    displayName: 'Google Gemini',
    shortName: 'Gemini',
    // The model catalogue is behind the key for Gemini.
    modelsPublic: false,
    accent: '#1a73e8',
    consoleUrl: 'https://aistudio.google.com/app/apikey',
    keyHint: 'AIza…',
    freeTier: true
  },
  openai: {
    kind: 'api',
    name: 'openai',
    displayName: 'OpenAI',
    shortName: 'OpenAI',
    modelsPublic: false,
    accent: '#10a37f',
    consoleUrl: 'https://platform.openai.com/api-keys',
    keyHint: 'sk-…',
    freeTier: false
  },
  claude: {
    kind: 'api',
    name: 'claude',
    displayName: 'Anthropic Claude',
    shortName: 'Claude',
    modelsPublic: false,
    accent: '#d97757',
    consoleUrl: 'https://console.anthropic.com/settings/keys',
    keyHint: 'sk-ant-…',
    freeTier: false
  },
  openrouter: {
    kind: 'api',
    name: 'openrouter',
    displayName: 'OpenRouter',
    shortName: 'OpenRouter',
    modelsPublic: true,
    accent: '#6467f2',
    consoleUrl: 'https://openrouter.ai/keys',
    keyHint: 'sk-or-…',
    freeTier: true
  }
};

/**
 * CLIs on the user's own computer. The names are plain text on purpose:
 * Anthropic does not allow the Claude Code logo in third-party branding.
 */
export const LOCAL_PROVIDERS: Record<LocalProviderType, LocalProviderConfig> = {
  'claude-cli': {
    kind: 'local',
    name: 'claude-cli',
    displayName: 'Claude Code',
    shortName: 'Claude Code',
    accent: '#8a5a44',
    loginCommand: 'claude auth login',
    installCommand: 'npm install -g @anthropic-ai/claude-code',
    docsUrl: 'https://code.claude.com/docs'
  },
  'codex-cli': {
    kind: 'local',
    name: 'codex-cli',
    displayName: 'Codex',
    shortName: 'Codex',
    accent: '#3f3f46',
    loginCommand: 'codex login',
    installCommand: 'npm install -g @openai/codex',
    docsUrl: 'https://developers.openai.com/codex'
  },
  'opencode-cli': {
    kind: 'local',
    name: 'opencode-cli',
    displayName: 'OpenCode',
    shortName: 'OpenCode',
    accent: '#0f766e',
    loginCommand: 'opencode auth login',
    installCommand: 'npm install -g opencode-ai',
    docsUrl: 'https://opencode.ai/docs'
  }
};

export const PROVIDERS: Record<ProviderType, ProviderConfig> = {
  ...LOCAL_PROVIDERS,
  ...API_PROVIDERS
};

export const API_PROVIDER_IDS = Object.keys(API_PROVIDERS) as ApiProviderType[];
export const LOCAL_PROVIDER_IDS = Object.keys(LOCAL_PROVIDERS) as LocalProviderType[];
/** Local CLIs first, the order every picker lists them in. */
export const PROVIDER_IDS: ProviderType[] = [...LOCAL_PROVIDER_IDS, ...API_PROVIDER_IDS];

export function isLocalProvider(provider: ProviderType): provider is LocalProviderType {
  return Object.prototype.hasOwnProperty.call(LOCAL_PROVIDERS, provider);
}

export function isProviderType(value: unknown): value is ProviderType {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(PROVIDERS, value);
}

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
  saveHistory: true,
  selectedModels: {},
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

export function isTargetLanguage(code: unknown): code is string {
  return typeof code === 'string' && Object.prototype.hasOwnProperty.call(LANGUAGE_NAME_BY_CODE, code);
}

/**
 * Storage keys for chrome.storage
 */
export const STORAGE_KEYS = {
  API_KEYS: 'apiKeys',
  PREFERENCES: 'preferences',
  HISTORY: 'history',
  DYNAMIC_MODELS: 'dynamicModels',
  PROVIDER_CHECKS: 'providerChecks',
  LOCAL_STATUS: 'localStatus',
  /** Set just before the extension reloads itself during local setup. */
  RESUME_LOCAL_SETUP: 'resumeLocalSetup'
} as const;

/**
 * Sentence used to prove that a provider and model actually translate.
 *
 * It must not already be in the target language: a sentence that comes back
 * unchanged proves nothing. Punctuated so it takes the prose path rather than
 * the dictionary path, and short enough to cost a few tokens.
 */
export function modelProbe(targetLang: string): { text: string; lang: 'en' | 'fr' } {
  return targetLang === 'en'
    ? { text: 'Bonjour, comment allez-vous aujourd’hui ?', lang: 'fr' }
    : { text: 'Hello, how are you today?', lang: 'en' };
}

/**
 * Maximum history entries to store
 */
export const MAX_HISTORY_ENTRIES = 100;

/**
 * Longest selection accepted for a single translation request.
 */
export const MAX_SELECTION_LENGTH = 10000;

/** Longest a provider may stay silent (no bytes at all) before we give up. */
export const API_IDLE_TIMEOUT_MS = 60_000;

/** Same for a local CLI, which also has to start up and may queue. */
export const LOCAL_IDLE_TIMEOUT_MS = 90_000;

/** Hard ceiling for one translation, however steadily it streams. */
export const TRANSLATION_MAX_MS = 5 * 60_000;

/** Native messaging host name; must match bridge/src/constants.js. */
export const BRIDGE_HOST_NAME = 'com.polyglot.bridge';

/** npm package that installs the host. */
export const BRIDGE_PACKAGE = 'polyglot-bridge';

/** Bridge wire protocol this build speaks; must match bridge/src/constants.js. */
export const BRIDGE_PROTOCOL_VERSION = 1;
