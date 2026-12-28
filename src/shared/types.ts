/**
 * Supported AI translation providers
 */
export type ApiProviderType = 'gemini' | 'openai' | 'claude' | 'openrouter';

/** Command-line tools on the user's own computer, reached through the bridge. */
export type LocalProviderType = 'claude-cli' | 'codex-cli' | 'opencode-cli';

export type ProviderType = ApiProviderType | LocalProviderType;

interface ProviderConfigBase {
  displayName: string;
  /** Compact label for tight controls such as the popup's provider picker. */
  shortName: string;
  /** Brand colour the provider's logo sits on in Settings. */
  accent: string;
}

/** A provider reached over HTTPS with a key the user supplies. */
export interface ApiProviderConfig extends ProviderConfigBase {
  kind: 'api';
  name: ApiProviderType;
  /** True when the model catalogue can be fetched without a key. */
  modelsPublic: boolean;
  /** Where the user creates a key. */
  consoleUrl: string;
  /** Shape of a valid key, shown as placeholder text. */
  keyHint: string;
  /** Whether the provider can be used without paying up front. */
  freeTier: boolean;
}

/** A CLI the user installed and signed in to themselves. We never sign in for them. */
export interface LocalProviderConfig extends ProviderConfigBase {
  kind: 'local';
  name: LocalProviderType;
  /** Command the user runs in a terminal to sign in. */
  loginCommand: string;
  /** Command that installs the CLI. */
  installCommand: string;
  docsUrl: string;
}

export type ProviderConfig = ApiProviderConfig | LocalProviderConfig;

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
 * Selected models for each provider. For local CLIs an empty value is valid and
 * means "whatever the bridge uses by default for that CLI".
 */
export type SelectedModels = Partial<Record<ProviderType, string>>;

/**
 * How a finished translation is surfaced to the user.
 */
export type DisplayMode = 'popup' | 'sidepanel' | 'both';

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
  /** When false, finished translations are never written to history. */
  saveHistory: boolean;
  selectedModels: SelectedModels;
  /** Per provider; absent means `auto`. */
  modelSelection: Partial<Record<ProviderType, ModelSelectionMode>>;
}

/**
 * API Keys storage
 */
export type ApiKeys = Partial<Record<ApiProviderType, string>>;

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
 * Message types for chrome.runtime.sendMessage.
 *
 * Translations do NOT go through sendMessage: they stream over a port, see
 * `translate-client.ts`. Storage is read and written through `store.ts`.
 */
export type MessageType =
  /** worker -> pages: a translation finished. TranslationBroadcastPayload */
  | 'TRANSLATION_BROADCAST'
  /** worker -> pages: a web page's translation began or ended. PageTranslationPayload */
  | 'PAGE_TRANSLATION'
  /** worker -> content scripts: PublicPreferences changed. PublicSettings */
  | 'PUBLIC_SETTINGS_CHANGED'
  /** content -> worker, answers PublicSettings. Never contains keys. */
  | 'GET_PUBLIC_SETTINGS'
  /** worker -> content: render a translation. ShowTranslationUiPayload */
  | 'SHOW_TRANSLATION_UI'
  /** worker -> content: translate whatever is selected. */
  | 'TRANSLATE_SELECTION_COMMAND'
  /** any -> worker. OpenSidePanelPayload */
  | 'OPEN_SIDE_PANEL'
  /** any -> worker */
  | 'OPEN_OPTIONS_PAGE'
  /** page -> worker, { provider: ApiProviderType, apiKey } -> ValidationResult */
  | 'VALIDATE_API_KEY'
  /** page -> worker, ValidateModelPayload -> ModelCheckResult */
  | 'VALIDATE_MODEL'
  /** page -> worker, { refresh?: boolean } -> LocalStatusSnapshot */
  | 'GET_LOCAL_STATUS'
  /** page -> worker, { provider: LocalProviderType } -> LocalModelsResponse */
  | 'GET_LOCAL_MODELS';

/**
 * Message structure for extension communication
 */
export interface ExtensionMessage<T = unknown> {
  type: MessageType;
  payload: T;
}

/** The part of the settings a content script may see. */
export interface PublicSettings {
  preferences: UserPreferences;
  /** A side panel is open in the window the asking tab lives in. */
  sidePanelOpen: boolean;
}

export interface ValidateModelPayload {
  provider: ProviderType;
  /** API providers only: the key being tried, which may not be saved yet. */
  apiKey?: string;
  model: string;
  targetLang: string;
}

export interface LocalModelsResponse {
  models: DynamicModelItem[];
  /** The model the bridge uses when none is chosen. */
  defaultModel?: string;
  error?: string;
  errorCode?: TranslationErrorCode;
}

/**
 * What a surface asks for. Omitted fields fall back to the saved preferences.
 */
export interface TranslateRequest {
  text: string;
  targetLang?: string;
  provider?: ProviderType;
  model?: string;
}

/**
 * Translation response message payload
 */
export interface TranslationResponsePayload {
  success: boolean;
  result?: TranslationResult;
  /** Technical detail in English, for a "details" line. Never the headline. */
  error?: string;
  /** Always set when `success` is false; UI text comes from `i18n.errors`. */
  errorCode?: TranslationErrorCode;
  /** Provider the attempt used, so the UI can name it. */
  provider?: ProviderType;
}

/**
 * Every way a translation can fail. Each has a localised title and hint in
 * `i18n/errors.ts`, and `errorAction()` there says which button to offer.
 */
export type TranslationErrorCode =
  | 'empty-text'
  | 'too-long'
  | 'no-api-key'
  | 'auth'
  /** The provider said no for a reason other than the key itself: region, permissions. */
  | 'forbidden'
  /** The account has nothing left to spend; waiting does not help. */
  | 'no-credit'
  | 'no-model'
  | 'model-unavailable'
  | 'rate-limited'
  /** Our own cap, which protects the user from a page or a loop gone wrong. */
  | 'too-many-requests'
  | 'network'
  | 'timeout'
  | 'refused'
  | 'provider-error'
  | 'cancelled'
  | 'bridge-permission'
  | 'bridge-missing'
  | 'bridge-outdated'
  | 'bridge-error'
  | 'cli-missing'
  | 'cli-signed-out'
  | 'cli-outdated'
  | 'cli-unsafe'
  | 'unknown';

/** State of the native messaging host, before any single CLI is considered. */
export type BridgeState = 'permission-needed' | 'missing' | 'outdated' | 'error' | 'ready';

export type LocalEngineState =
  | 'ready'
  | 'not-installed'
  | 'signed-out'
  /** Installed, but too old to run without tools, so we refuse to use it. */
  | 'outdated'
  | 'error';

export interface LocalEngineStatus {
  state: LocalEngineState;
  version?: string;
  path?: string;
  /** Plan or sign-in method when the CLI reports one, e.g. "Max", "ChatGPT Plus". */
  account?: string;
  detail?: string;
}

/** Cached under STORAGE_KEYS.LOCAL_STATUS; written only by the worker. */
export interface LocalStatusSnapshot {
  bridge: BridgeState;
  bridgeVersion?: string;
  detail?: string;
  engines: Partial<Record<LocalProviderType, LocalEngineStatus>>;
  checkedAt: number;
}

/**
 * Payload the content script receives when a translation is requested for it.
 */
export interface ShowTranslationUiPayload {
  text: string;
}

/** Lets the side panel show that something is on its way when the page shows no card. */
export interface PageTranslationPayload {
  id: string;
  /** Ignore other windows' messages, as with TranslationBroadcastPayload. */
  windowId?: number;
  running: boolean;
  provider: ProviderType;
  targetLang: string;
  startedAt: number;
}

/**
 * Broadcast sent to the side panel whenever a translation completes.
 */
export interface TranslationBroadcastPayload {
  entry: HistoryEntry;
  /**
   * The window it was requested in. Broadcasts reach every window, so a page
   * must ignore those of others; an incognito one would otherwise show up in a
   * normal window's side panel.
   */
  windowId?: number;
}

/** The panel opens in this window; undefined asks for nothing. */
export interface OpenSidePanelPayload {
  windowId?: number;
}

/**
 * Result of an API key check.
 */
export interface ValidationResult {
  valid: boolean;
  error?: string;
  errorCode?: TranslationErrorCode;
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
  errorCode?: TranslationErrorCode;
}

/**
 * Cached verification results, so reopening Settings does not re-run a paid
 * model probe for a pair that was already proven to work.
 */
export interface ProviderCheck {
  /** Tail of the key that was checked; a different key invalidates the entry. Empty for CLIs. */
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
