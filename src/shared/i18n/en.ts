/**
 * English translations
 */
export const en = {
  // Common
  common: {
    save: 'Save Settings',
    saving: 'Validating & Saving...',
    saved: 'Saved!',
    cancel: 'Cancel',
    close: 'Close',
    copy: 'Copy',
    copied: 'Copied!',
    delete: 'Delete',
    loading: 'Loading...',
    error: 'Error',
    success: 'Success',
    settings: 'Settings',
    fixErrors: 'Fix Errors',
  },

  // Popup
  popup: {
    title: 'Polyglot Web Translator',
    subtitle: 'Select text on any page to translate',
    noApiKeys: 'No API Keys Configured',
    noApiKeysDesc: 'Add at least one AI provider API key to start translating.',
    openSettings: 'Open Settings',
    currentProvider: 'Current Provider',
    notSet: 'Not set',
    model: 'Model',
    configuredProviders: 'Configured Providers',
    tip: 'Tip:',
    tipText: 'Select any text on a webpage, then right-click or use Ctrl+Shift+T to translate.',
  },

  // Options
  options: {
    title: 'Polyglot Web Translator Settings',
    subtitle: 'Configure your AI providers and translation preferences',
    
    // Tabs
    tabProviders: 'API Providers',
    tabPreferences: 'Preferences',
    
    // Provider section
    apiKeyInfo: 'API keys are stored securely in your browser\'s encrypted storage. They are never sent to our servers.',
    apiKey: 'API Key',
    apiKeyPlaceholder: 'Enter your {provider} API key',
    apiKeyValidation: 'API key will be validated when you save settings',
    configured: 'Configured',
    
    // Model section
    modelLabel: 'Model',
    refreshModels: 'Refresh List',
    refreshingModels: 'Refreshing...',
    modelsLoading: 'Loading models...',
    modelsLoaded: '{count} models loaded',
    enterApiKeyForModels: 'Enter API Key for model list',
    noModelsAvailable: 'No models available',
    apiKeyRequired: 'API Key required',
    selectModel: 'Select a model',
    
    // Preferences - Translation
    translationSettings: 'Translation Settings',
    defaultProvider: 'Default Provider',
    defaultTargetLang: 'Default Target Language',
    autoDetectLang: 'Auto-detect source language',
    
    // Preferences - Interface
    interfaceSettings: 'Interface Settings',
    theme: 'Theme',
    themeAuto: 'Auto (System)',
    themeLight: 'Light',
    themeDark: 'Dark',
    themeHint: 'Theme changes apply immediately to all extension pages',
    
    language: 'Interface Language',
    languageHint: 'Language changes apply immediately to all extension pages',
    
    displayMode: 'Display Mode',
    displayPopup: 'Inline Popup Only',
    displaySidepanel: 'Side Panel Only',
    displayBoth: 'Both',
    
    floatingButton: 'Show floating translate button on text selection',
    contextMenu: 'Enable context menu (right-click) translation',
    
    // Validation
    validationError: 'Please fix the validation errors above before saving',
  },

  // Side Panel
  sidePanel: {
    title: 'Translation History',
    searchPlaceholder: 'Search translations...',
    exportHistory: 'Export history',
    clearHistory: 'Clear all history',
    clearConfirm: 'Are you sure you want to clear all translation history?',
    noHistory: 'No translations yet',
    noHistoryHint: 'Select text on any webpage to translate',
    noSearchResults: 'No translations match your search',
    translationCount: '{count} translation',
    translationsCount: '{count} translations',
    matchingSearch: 'matching "{query}"',
    copyTranslation: 'Copy translation',
  },

  // Translation Popup
  translationPopup: {
    title: 'AI Translator',
    translationError: 'Translation Error',
    connectionError: 'Failed to connect to translation service',
  },

  // Languages
  languages: {
    en: 'English',
    es: 'Spanish',
    fr: 'French',
    de: 'German',
    it: 'Italian',
    pt: 'Portuguese',
    ru: 'Russian',
    ja: 'Japanese',
    ko: 'Korean',
    zh: 'Chinese (Simplified)',
    ar: 'Arabic',
    hi: 'Hindi',
    tr: 'Turkish',
  },

  // Providers
  providers: {
    gemini: 'Google Gemini',
    openai: 'OpenAI',
    claude: 'Anthropic Claude',
    openrouter: 'OpenRouter',
  },

  // Footer
  footer: {
    localSecure: 'Local & Secure Storage',
    github: 'GitHub',
    privacyTerms: 'Privacy & Terms',
    openSource: 'Open Source',
    
    // Privacy Modal
    privacyTitle: 'Privacy Policy & Terms',
    closeModal: 'Close',
    
    // Privacy Content
    privacyIntro: 'Polyglot Web Translator is a free, open-source, non-commercial browser extension that prioritizes user privacy and transparency.',
    
    zeroDataTitle: 'Zero-Data Collection',
    zeroDataDesc: 'We do not collect any user data. The developer has absolutely no access to your translated texts, browsing history, or any personal information.',
    
    localStorageTitle: 'Local Storage Only',
    localStorageDesc: 'All data stays on your device. Your API keys, preferences, and translation history are stored exclusively in your browser\'s local storage.',
    
    directCommTitle: 'Direct Communication',
    directCommDesc: 'No intermediary servers. When you translate text, the request is sent directly from your browser to the AI service provider. There is no backend server maintained by the developer.',
    
    disclaimerTitle: 'Disclaimer & Cost Warning',
    byokTitle: 'BYOK - Bring Your Own Key',
    byokDesc: 'This tool is an interface only. API costs are your responsibility. Each translation request consumes tokens/credits from your API account.',
    
    noLiabilityTitle: 'No Liability',
    noLiabilityDesc: 'The developer cannot be held liable for any API usage costs, incorrect translations, or any damages arising from the use of this extension.',
    
    licenseTitle: 'MIT License',
    licenseDesc: 'This software is provided "AS-IS" under the MIT License without warranty of any kind.',
  },
};

export type TranslationKeys = typeof en;
