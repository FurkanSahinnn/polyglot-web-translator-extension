/**
 * Supported AI translation providers
 */
export type ProviderType = 'gemini' | 'openai' | 'claude' | 'openrouter';

/**
 * Provider configuration
 */
export interface ProviderConfig {
  name: ProviderType;
  displayName: string;
  /** Compact label for tight controls such as the popup's provider picker. */
  shortName: string;
  /** Chat completions need a key for every provider we support. */
  apiKeyRequired: boolean;
  /** True when the model catalogue can be fetched without a key. */
  modelsPublic: boolean;
  /** Brand colour the provider's logo sits on in Settings. */
  accent: string;
  /** Where the user creates a key. */
  consoleUrl: string;
  /** Shape of a valid key, shown as placeholder text. */
  keyHint: string;
  /** Whether the provider can be used without paying up front. */
  freeTier: boolean;
}

/**
 * Translation request parameters
 */
export interface TranslateParams {
  text: string;
  sourceLang?: string;
  targetLang: string;
  provider: ProviderType;
}

/**
 * Grammatical category of a looked-up term. `other` catches anything the model
 * returns outside the list we asked for.
 */
export type PartOfSpeech =
  | 'noun'
  | 'verb'
  | 'adjective'
  | 'adverb'
  | 'pronoun'
  | 'preposition'
  | 'conjunction'
  | 'interjection'
  | 'phrase'
  | 'other';

/**
 * Extra detail shown when a single word or short term was looked up rather
 * than translated as prose. Every field beyond `meanings` is optional — the
 * model is told to omit anything it is unsure of instead of inventing it.
 */
export interface DictionaryEntry {
  /** False when the model decided the input was not a headword after all. */
  isTerm: boolean;
  /** Target-language equivalents, most common first. */
  meanings: string[];
  /** IPA of the source term, already formatted for display. */
  pronunciation?: string;
  partsOfSpeech?: Array<{ pos: PartOfSpeech; forms?: string }>;
  /** Synonyms of the source term, in the source language. */
  synonyms?: string[];
  /** Antonyms of the source term, in the source language. */
  antonyms?: string[];
}

/**
 * Translation result
 */
export interface TranslationResult {
  translation: string;
  detectedSourceLang?: string;
  provider: ProviderType;
  model: string;
  timestamp: number;
  /** The model ran out of output budget, so the text stops mid-way. */
  truncated?: boolean;
  dictionary?: DictionaryEntry;
}

/**
 * Translation history entry
 */
export interface HistoryEntry extends TranslationResult {
  id: string;
  originalText: string;
  sourceLang: string;
  targetLang: string;
}

/**
 * Selected models for each provider
 */
export interface SelectedModels {
  gemini: string;
  openai: string;
  claude: string;
  openrouter: string;
}

/**
 * How a finished translation is surfaced to the user.
 */
export type DisplayMode = 'popup' | 'sidepanel' | 'both';

/**
 * User preferences
 */
/**
 * Who decides which model a provider translates with.
 *
 * `auto` lets the extension keep the provider on a model that answers, which
 * matters because models get retired: a name chosen today stops working on a
 * date nobody announces to the user. `manual` pins the exact model and never
 * substitutes, for people who care which one runs.
 */
export type ModelSelectionMode = 'auto' | 'manual';

export interface UserPreferences {
  defaultProvider: ProviderType;
  defaultTargetLang: string;
  theme: 'light' | 'dark' | 'auto';
  language: 'en' | 'tr';
  displayMode: DisplayMode;
  enableFloatingButton: boolean;
  enableContextMenu: boolean;
  autoDetectLanguage: boolean;
  selectedModels: SelectedModels;
  /** Per provider; absent means `auto`. */
  modelSelection: Partial<Record<ProviderType, ModelSelectionMode>>;
}

/**
 * API Keys storage
 */
export type ApiKeys = Partial<Record<ProviderType, string>>;

/**
 * Dynamic model item for dropdown
 */
export interface DynamicModelItem {
  value: string;
  label: string;
}

/**
 * Dynamic models storage per provider
 */
export type DynamicModels = Partial<Record<ProviderType, DynamicModelItem[]>>;

/**
 * Gemini API model response
 */
export interface GeminiModelResponse {
  models: Array<{
    name: string;
    displayName: string;
    description?: string;
    supportedGenerationMethods?: string[];
  }>;
}

/**
 * OpenRouter API model response
 */
export interface OpenRouterModelResponse {
  data: Array<{
    id: string;
    name: string;
    description?: string;
    architecture?: {
      modality?: string;
      tokenizer?: string;
      instruct_type?: string;
    };
  }>;
}

/**
 * OpenAI API model response
 */
export interface OpenAIModelResponse {
  data: Array<{
    id: string;
    object: string;
    created: number;
    owned_by: string;
  }>;
}

/**
 * Anthropic API model response
 */
export interface AnthropicModelResponse {
  data: Array<{
    id: string;
    type: string;
    display_name: string;
    created_at?: string;
  }>;
}

/**
 * Extension storage structure
 */
export interface ExtensionStorage {
  apiKeys: ApiKeys;
  preferences: UserPreferences;
  history: HistoryEntry[];
}

/**
 * Message types for chrome.runtime.sendMessage
 */
export type MessageType =
  | 'TRANSLATE'
  | 'TRANSLATION_BROADCAST'
  | 'GET_SETTINGS'
  | 'UPDATE_SETTINGS'
  | 'GET_HISTORY'
  | 'DELETE_HISTORY_ENTRY'
  | 'CLEAR_HISTORY'
  | 'SHOW_TRANSLATION_UI'
  | 'TRANSLATE_SELECTION_COMMAND'
  | 'OPEN_SIDE_PANEL'
  | 'OPEN_OPTIONS_PAGE'
  | 'VALIDATE_API_KEY'
  | 'VALIDATE_MODEL';

/**
 * Message structure for extension communication
 */
export interface ExtensionMessage<T = unknown> {
  type: MessageType;
  payload: T;
}

/**
 * Translation request message payload
 */
export interface TranslateMessagePayload {
  text: string;
  sourceLang?: string;
  targetLang: string;
  provider: ProviderType;
  model: string;
  /** Set by the surface that asked, so the background knows where to echo it. */
  origin?: 'content' | 'extension-page';
}

/**
 * Translation response message payload
 */
export interface TranslationResponsePayload {
  success: boolean;
  result?: TranslationResult;
  error?: string;
  /** Machine-readable reason so the UI can offer the right recovery action. */
  errorCode?: TranslationErrorCode;
}

export type TranslationErrorCode =
  | 'no-api-key'
  | 'no-model'
  | 'rate-limited'
  | 'provider-error'
  | 'empty-text'
  | 'unknown';

/**
 * Payload the content script receives when a translation is requested for it.
 */
export interface ShowTranslationUiPayload {
  text: string;
  provider: ProviderType;
  targetLang: string;
  model: string;
}

/**
 * Broadcast sent to the side panel whenever a translation completes.
 */
export interface TranslationBroadcastPayload {
  entry: HistoryEntry;
}

/**
 * Result of an API key check.
 */
export interface ValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Result of trying the selected model on a real, tiny translation. This is what
 * catches a model that exists in the catalogue but has been retired, is not
 * enabled for the account, or rejects the request shape.
 */
export interface ModelCheckResult {
  ok: boolean;
  /** The translated probe sentence, shown back as proof the pair works. */
  sample?: string;
  error?: string;
}

/** How far a provider has got towards being usable. */
export type ConnectionStatus = 'empty' | 'checking' | 'valid' | 'invalid';

/**
 * Cached verification results, so reopening Settings does not re-run a paid
 * model probe for a pair that was already proven to work.
 */
export interface ProviderCheck {
  /** Tail of the key that was checked; a different key invalidates the entry. */
  keyFingerprint: string;
  keyValid: boolean;
  keyError?: string;
  model: string;
  modelValid: boolean;
  modelError?: string;
  sample?: string;
  /**
   * When the probe ran. A pair that worked last month may not work today —
   * models get retired — so an old verdict is re-checked rather than trusted.
   */
  checkedAt?: number;
}

export type ProviderChecks = Partial<Record<ProviderType, ProviderCheck>>;
