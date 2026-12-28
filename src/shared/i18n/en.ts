/**
 * English translations
 */
export const en = {
  // Common
  common: {
    save: 'Save settings',
    saving: 'Checking & saving…',
    saved: 'Saved',
    cancel: 'Cancel',
    close: 'Close',
    copy: 'Copy',
    copied: 'Copied',
    delete: 'Delete',
    loading: 'Loading…',
    error: 'Error',
    success: 'Success',
    settings: 'Settings',
    fixErrors: 'Fix errors',
    retry: 'Try again',
    clear: 'Clear',
    back: 'Back',
  },

  // Browser context menu
  contextMenu: {
    translateSelection: 'Translate with Polyglot',
  },

  // System notifications raised by the background worker
  notifications: {
    pageBlockedTitle: 'This page can’t be translated',
    pageBlockedMessage:
      'Browsers don’t let extensions run here. Open the Polyglot popup and paste the text instead.',
  },

  // Toolbar popup
  popup: {
    title: 'Polyglot',
    subtitle: 'AI translation, anywhere on the web',
    noApiKeys: 'Add an API key to get started',
    noApiKeysDesc:
      'Connect Gemini, OpenAI, Claude or OpenRouter. Your key stays on this device.',
    openSettings: 'Open settings',
    quickTranslate: 'Quick translate',
    quickTranslatePlaceholder: 'Paste or type text to translate…',
    translateAction: 'Translate',
    translating: 'Translating…',
    resultLabel: 'Translation',
    provider: 'Provider',
    targetLanguage: 'Translate into',
    model: 'Model',
    notSet: 'Not set',
    noModelSelected: 'No model selected',
    noModelHint: 'Pick a model for this provider in Settings.',
    missingKeyHint: 'This provider has no API key yet.',
    openHistory: 'History',
    historyUnavailable: 'The side panel is only available in Chrome and Edge.',
    configuredProviders: 'Connected providers',
    tip: 'Tip',
    tipText: 'Select text on any page, then use the floating button, right-click, or {shortcut}.',
    charactersLeft: '{count} characters left',
  },

  // Options page
  options: {
    title: 'Settings',
    subtitle: 'Connect your AI providers and tune how translations appear.',

    // Navigation
    tabProviders: 'API providers',
    tabPreferences: 'Preferences',

    // Provider section
    apiKeyInfo:
      'Keys are stored in your browser’s local extension storage and are sent only to the provider you chose. They never reach a server of ours — there isn’t one.',
    apiKey: 'API key',
    apiKeyPlaceholder: 'Paste your {provider} key',
    apiKeyValidation: 'Checked with the provider as soon as you paste it.',
    configured: 'Connected',
    notConfigured: 'Not connected',
    getApiKey: 'Get a key',
    showKey: 'Show key',
    hideKey: 'Hide key',
    testKey: 'Test',
    testingKey: 'Testing…',
    keyValid: 'Key works',

    // Model section
    modelLabel: 'Model',
    modelSearchPlaceholder: 'Filter models…',
    refreshModels: 'Refresh',
    refreshingModels: 'Refreshing…',
    modelsLoading: 'Loading models…',
    modelsLoaded: '{count} models available',
    modelsFiltered: '{count} of {total} models',
    enterApiKeyForModels: 'Add an API key to load models',
    noModelsAvailable: 'No models available',
    noModelsMatch: 'No model matches your filter',
    apiKeyRequired: 'API key required',
    selectModel: 'Select a model',
    modelRequired: 'Choose a model, otherwise this provider cannot translate.',

    // Preferences - Translation
    translationSettings: 'Translation',
    translationSettingsDesc: 'What gets used when you translate a selection.',
    defaultProvider: 'Default provider',
    defaultProviderMissingKey: 'This provider has no API key yet — translations will fail.',
    defaultTargetLang: 'Target language',
    autoDetectLang: 'Detect the source language automatically',
    autoDetectLangDesc: 'Let the model work out what it is reading instead of assuming.',

    // Preferences - Interface
    interfaceSettings: 'Appearance',
    interfaceSettingsDesc: 'How the extension looks and where results show up.',
    theme: 'Theme',
    themeAuto: 'Match system',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeHint: 'Applied immediately across every extension page.',

    language: 'Interface language',
    languageHint: 'Applied immediately across every extension page.',

    displayMode: 'Show translations in',
    displayPopup: 'A card on the page',
    displaySidepanel: 'The side panel',
    displayBoth: 'Both',
    displayModeHint:
      'Side panel delivery falls back to the on-page card whenever the panel is closed.',
    displayModeUnsupported: 'This browser has no side panel, so results always use the on-page card.',

    triggers: 'Triggers',
    triggersDesc: 'How a translation gets started.',
    floatingButton: 'Floating button on text selection',
    floatingButtonDesc: 'A small button appears next to whatever you highlight.',
    contextMenu: 'Right-click menu entry',
    contextMenuDesc: 'Adds “Translate with Polyglot” to the browser context menu.',
    keyboardShortcut: 'Keyboard shortcut',
    keyboardShortcutDesc: 'Change it at {url}.',
    changeShortcut: 'Change',

    // Connection status
    statusConnected: 'Ready',
    statusChecking: 'Checking…',
    statusNeedsKey: 'No key yet',
    statusProblem: 'Needs attention',
    keyChecking: 'Checking this key…',
    keyWorks: 'Key accepted',
    modelChecking: 'Testing this model…',
    modelTrying: 'Testing {model}…',
    modelWorks: 'This model works',
    modelFailed: 'This model did not work',
    autoTried: '{count} other models were tried automatically — none of them answered either.',
    chooseAnotherModel: 'Pick a different model from the list.',
    sampleLabel: 'Sample',
    modeAuto: 'Automatic',
    modeManual: 'I choose',
    modeAutoHint:
      'The extension keeps this provider on a model that works. If the current one is retired or runs out of quota, it moves to the next best and tells you.',
    modeManualHint:
      'This exact model is used and never swapped. If it stops working, translations fail until you pick another one.',
    modelSwitched: '{from} stopped working, so the model below was selected instead.',
    recommendedTag: 'Recommended',
    recommendedPicked: 'Chosen for you — change it any time.',
    useAsDefault: 'Use by default',
    defaultBadge: 'Default',
    defaultExplainer: 'This provider is used when you translate from a page.',
    savedAutomatically: 'Changes save automatically',
    retryCheck: 'Check again',
    validationError: 'Fix the highlighted problems, then save again.',
  },

  // First-run guided setup
  setup: {
    title: 'Let’s get you translating',
    subtitle: 'Four short steps. You can change anything later.',
    stepProvider: 'Provider',
    stepLanguage: 'Language',
    stepKey: 'Your key',
    stepReady: 'Ready',

    providerQuestion: 'Which AI provider do you want to use?',
    providerHint: 'You need an account with one of these. They all work well — pick whichever you already have.',
    providerFree: 'Has a free tier',

    languageQuestion: 'What should text be translated into?',
    languageHint:
      'The language you read in. Everything you select on a page arrives in this language, and you can override it per translation from the toolbar popup.',

    keyQuestion: 'Paste your {provider} API key',
    keyHint: 'It is stored on this device only. We check it as soon as you paste it.',
    keyGet: 'Where do I get a key?',
    keyChecking: 'Checking your key…',
    keyBad: 'That key was not accepted',
    modelPicking: 'Picking the best model for you…',

    readyTitle: 'All set',
    readyDesc:
      '{provider} is connected with {model} and is now your default. Text you select on any page will be translated into {language}.',
    readySample: 'Test translation',
    finish: 'Start translating',
    changeProvider: 'Use a different provider',
    startOver: 'Start over',
    skip: 'Set this up later',
  },

  // Side panel
  sidePanel: {
    title: 'Polyglot',
    tabHistory: 'History',
    tabCompose: 'Translate',

    composeTitle: 'Translate text',
    composePlaceholder: 'Type or paste anything…',
    composeAction: 'Translate',
    composeEmpty: 'Your translation will appear here.',
    latest: 'Latest',

    searchPlaceholder: 'Search history…',
    exportHistory: 'Export as JSON',
    clearHistory: 'Clear history',
    clearConfirmTitle: 'Clear translation history?',
    clearConfirm: 'All {count} saved translations will be deleted from this device. This cannot be undone.',
    noHistory: 'No translations yet',
    noHistoryHint: 'Select text on any page, or use the Translate tab above.',
    noSearchResults: 'Nothing matches your search',
    clearSearch: 'Clear search',
    translationCount: '{count} translation',
    translationsCount: '{count} translations',
    matchingSearch: 'matching “{query}”',
    copyTranslation: 'Copy translation',
    deleteEntry: 'Delete this entry',
    original: 'Original',
    translation: 'Translation',
  },

  // On-page translation card
  translationPopup: {
    title: 'Polyglot',
    sourceLabel: 'Original',
    translationLabel: 'Translation',
    translating: 'Translating…',
    translationError: 'Translation failed',
    connectionError: 'Could not reach the translation service',
    retry: 'Try again',
    showMore: 'Show full text',
    showLess: 'Show less',
    translateSelection: 'Translate selection',
    elapsed: '{seconds} s',
    copyFailed: 'Couldn’t copy',
    details: 'Details',
    openSettings: 'Open settings',
    reloadPage: 'Reload page',
    staleTitle: 'Polyglot was updated',
    staleHint: 'Reload this page to keep translating here.',
    nothingSelected: 'Select some text first, then try again.',
    selectionInFrame: 'The shortcut can’t read text inside an embedded frame. Right-click it instead.',
  },

  // Dictionary card shown for single-word lookups
  dictionary: {
    meaning: 'Meaning',
    pronunciation: 'Pronunciation (IPA)',
    partOfSpeech: 'Part of speech',
    synonyms: 'Synonyms',
    antonyms: 'Antonyms',
    truncated: 'The model hit its length limit — this translation is incomplete.',
    pos: {
      noun: 'Noun',
      verb: 'Verb',
      adjective: 'Adjective',
      adverb: 'Adverb',
      pronoun: 'Pronoun',
      preposition: 'Preposition',
      conjunction: 'Conjunction',
      interjection: 'Interjection',
      phrase: 'Phrase',
      other: 'Other',
    },
  },

  // Languages
  languages: {
    en: 'English',
    tr: 'Turkish',
    es: 'Spanish',
    fr: 'French',
    de: 'German',
    it: 'Italian',
    pt: 'Portuguese',
    nl: 'Dutch',
    pl: 'Polish',
    ru: 'Russian',
    uk: 'Ukrainian',
    ar: 'Arabic',
    fa: 'Persian',
    hi: 'Hindi',
    ja: 'Japanese',
    ko: 'Korean',
    zh: 'Chinese (Simplified)',
    id: 'Indonesian',
    vi: 'Vietnamese',
    el: 'Greek',
    sv: 'Swedish',
    az: 'Azerbaijani',
  },

  // Providers
  providers: {
    'claude-cli': 'Claude Code',
    'codex-cli': 'Codex',
    'opencode-cli': 'OpenCode',
    gemini: 'Google Gemini',
    openai: 'OpenAI',
    claude: 'Anthropic Claude',
    openrouter: 'OpenRouter',
  },

  // Footer
  footer: {
    localSecure: 'Stored locally, never uploaded',
    github: 'GitHub',
    privacyTerms: 'Privacy & terms',
    openSource: 'Open source',
    coffee: 'Buy me a coffee',

    // Privacy Modal
    privacyTitle: 'Privacy policy & terms',
    closeModal: 'Close',

    // Privacy Content
    privacyIntro:
      'Polyglot Web Translator is a free, open-source, non-commercial browser extension that prioritises user privacy and transparency.',

    zeroDataTitle: 'Zero data collection',
    zeroDataDesc:
      'We do not collect any user data. The developer has no access to your translated texts, browsing history, or any personal information.',

    localStorageTitle: 'Local storage only',
    localStorageDesc:
      'All data stays on your device. Your API keys, preferences, and translation history are stored exclusively in your browser’s local storage.',

    directCommTitle: 'Direct communication',
    directCommDesc:
      'No intermediary servers. When you translate text, the request goes straight from your browser to the AI provider. There is no backend maintained by the developer.',

    disclaimerTitle: 'Disclaimer & cost warning',
    byokTitle: 'BYOK — bring your own key',
    byokDesc:
      'This tool is an interface only. API costs are your responsibility: every translation consumes tokens or credits from your own account.',

    noLiabilityTitle: 'No liability',
    noLiabilityDesc:
      'The developer cannot be held liable for API usage costs, incorrect translations, or any damages arising from the use of this extension.',

    licenseTitle: 'MIT licence',
    licenseDesc:
      'This software is provided “as is” under the MIT Licence, without warranty of any kind.',
  },
};

export type TranslationKeys = typeof en;
