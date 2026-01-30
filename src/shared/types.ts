/**
 * Supported AI translation providers
 */
export type ProviderType = 'gemini' | 'openai' | 'claude' | 'openrouter';

/**
 * Provider configuration
 */
export interface ProviderConfig {
  name: string;
  displayName: string;
  apiKeyRequired: boolean;
  models?: string[];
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
 * Translation result
 */
export interface TranslationResult {
  translation: string;
  detectedSourceLang?: string;
  provider: ProviderType;
  model: string;
  timestamp: number;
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
 * User preferences
 */
export interface UserPreferences {
  defaultProvider: ProviderType;
  defaultTargetLang: string;
  theme: 'light' | 'dark' | 'auto';
  language: 'en' | 'tr';
  displayMode: 'popup' | 'sidepanel' | 'both';
  enableFloatingButton: boolean;
  enableContextMenu: boolean;
  autoDetectLanguage: boolean;
  selectedModels: SelectedModels;
}

/**
 * API Keys storage
 */
export interface ApiKeys {
  gemini?: string;
  openai?: string;
  claude?: string;
  openrouter?: string;
}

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
export interface DynamicModels {
  gemini?: DynamicModelItem[];
  openai?: DynamicModelItem[];
  claude?: DynamicModelItem[];
  openrouter?: DynamicModelItem[];
}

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
  | 'TRANSLATION_RESULT'
  | 'TRANSLATION_ERROR'
  | 'GET_SETTINGS'
  | 'UPDATE_SETTINGS'
  | 'GET_HISTORY'
  | 'DELETE_HISTORY_ENTRY'
  | 'CLEAR_HISTORY'
  | 'SHOW_TRANSLATION_UI'
  | 'TRANSLATE_SELECTION_COMMAND'
  | 'VALIDATE_API_KEY';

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
}

/**
 * Translation response message payload
 */
export interface TranslationResponsePayload {
  success: boolean;
  result?: TranslationResult;
  error?: string;
}
