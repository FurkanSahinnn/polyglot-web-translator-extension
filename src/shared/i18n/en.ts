/**
 * English translations
 */
export const en = {
  // Common
  common: {
    cancel: 'Cancel',
    close: 'Close',
    copy: 'Copy',
    copied: 'Copied',
    settings: 'Settings',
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

  // The translate form and its results, in the popup and the side panel
  translator: {
    textLabel: 'Text to translate',
    placeholder: 'Type or paste text…',
    clearText: 'Clear text',
    targetLanguage: 'Translate into',
    provider: 'Provider',
    manageProviders: 'Set up',
    translate: 'Translate',
    translating: '{provider} is translating…',
    elapsed: '{seconds} s',

    groupLocal: 'On this computer',
    groupApi: 'API keys',
    unavailableOption: '{provider} ({reason})',
    reasons: {
      'no-api-key': 'no key',
      'no-model': 'no model',
      'bridge-permission': 'not set up',
      'bridge-missing': 'not set up',
      'bridge-outdated': 'needs an update',
      'bridge-error': 'not responding',
      'cli-missing': 'not installed',
      'cli-signed-out': 'signed out',
      'cli-outdated': 'needs an update',
    },
    reasonOther: 'unavailable',
    unknownProvider: 'Unknown provider',

    checking: 'Checking {provider}…',
    checkAgain: 'Check again',
    openSettings: 'Open Settings',
    retry: 'Try again',
    details: 'Details',

    original: 'Original',
    translation: 'Translation',
    showMore: 'Show more',
    showLess: 'Show less',
    copyTranslation: 'Copy translation',
    copyFailed: 'Couldn’t copy',

    setupTitle: 'Choose what translates for you',
    setupHint: 'You need one of these. Both are set up in Settings.',
    setupLocalTitle: 'A tool on this computer',
    setupLocalHint: 'Claude Code, Codex or OpenCode, with the account you already use there.',
    setupLocalAction: 'Connect a tool',
    setupApiTitle: 'An API key',
    setupApiHint: 'From Google Gemini, OpenAI, Anthropic or OpenRouter. Some have a free tier.',
    setupApiAction: 'Add a key',
  },

  // Toolbar popup
  popup: {
    title: 'Polyglot',
    shortcutHint: 'Select text on a page and press {shortcut}.',
    openSidePanel: 'History and side panel',
    sidePanelFailed: 'Couldn’t open the side panel. Try the browser’s own side panel button.',
  },

  // Options page
  options: {
    title: 'Polyglot settings',
    savedAutomatically: 'Changes are saved automatically',
    tabProviders: 'Providers',
    tabPreferences: 'Preferences',

    // Provider lists
    localTitle: 'On this computer',
    localText:
      'Translate with Claude Code, Codex or OpenCode, using the account you’re signed in to there. No API key needed.',
    apiTitle: 'API keys',
    apiText:
      'Your text goes from this browser straight to the provider you choose. Keys stay in this browser profile, unencrypted.',
    defaultBadge: 'Default',
    makeDefault: 'Use by default',
    details: 'Details',
    checkAgain: 'Check again',

    // The default provider has a problem
    nothingReadyTitle: 'Nothing is set up yet',
    nothingReadyText: 'Set up one of the providers below to start translating.',
    defaultNotReadyTitle: 'Your default, {provider}, isn’t ready',
    defaultNotReadyText: 'Translations will fail until it is fixed or you choose another default.',
    useInstead: 'Use {provider} instead',

    // Provider state, in a few words
    statusReady: 'Ready',
    statusChecking: 'Checking…',
    statusNoKey: 'No key yet',
    statusNotInstalled: 'Not installed',
    statusProblem: 'Needs attention',
    shortProblems: {
      auth: 'Key rejected',
      network: 'Couldn’t be reached',
      timeout: 'Took too long to answer',
      'rate-limited': 'Usage limit reached',
      'no-model': 'No model chosen',
      'model-unavailable': 'Model not available',
      'bridge-permission': 'Not connected yet',
      'bridge-missing': 'Bridge not installed',
      'bridge-outdated': 'Bridge needs an update',
      'bridge-error': 'Bridge isn’t working',
      'cli-missing': 'Not installed',
      'cli-signed-out': 'Not signed in',
      'cli-outdated': 'Needs an update',
      'cli-unsafe': 'Needs an update',
    },
    // Replaces the usual advice, which sends people to Settings
    hintsHere: {
      auth: 'Check that you copied the whole key, or create a new one.',
      'no-api-key': 'Paste a key above.',
      'no-model': 'Choose one from the list.',
      'model-unavailable': 'It may have been retired, or your account can’t use it. Choose another one.',
      'cli-missing': 'Install it, then check again.',
      'cli-outdated': 'Update it, then check again.',
      'bridge-permission': 'Allow the connection to this computer first.',
      'bridge-missing': 'Run the install command first.',
      'bridge-outdated': 'Run the install command again.',
    },

    // API key
    apiKey: 'API key',
    keyPlaceholder: 'Paste your key ({example})',
    keyHint: 'Checked and saved as soon as you paste it.',
    keyChecking: 'Checking the key…',
    keyWorks: 'The key works.',
    keyUnknown: 'The key is saved, but it couldn’t be checked yet.',
    getApiKey: 'Get a key',
    showKey: 'Show key',
    hideKey: 'Hide key',

    // Model
    modelLabel: 'Model',
    modelChoice: 'Model choice',
    modeAuto: 'Automatic',
    modeManual: 'I choose',
    modeAutoHint:
      'Polyglot picks a fast model and tests it. If that model is retired, it switches to another one the next time Settings is open, and tells you here.',
    modeManualHint:
      'Only this model is used. If it is retired, translations fail until you choose another one.',
    modelFilter: 'Search models',
    modelsFound: '{count} models found',
    modelsLoading: 'Loading models…',
    modelsFailed: 'The model list couldn’t be loaded.',
    selectModel: 'Choose a model',
    modelNeeded: 'Choose a model to start translating with this provider.',
    recommended: 'recommended',
    modelTrying: 'Testing {model}…',
    modelWorks: '{model} works',
    modelSwitched: '{from} stopped working, so Polyglot now uses {to}.',
    alsoTried: 'Other models were tried too ({count}), but none of them answered.',
    chooseModel: 'Choose a model myself',
    sampleLabel: 'Test translation',

    // A tool on this computer
    version: 'Version',
    versionShort: 'version {version}',
    location: 'Location',
    account: 'Account',
    toolDefaultModel: 'The tool’s default',
    toolDefaultModelNamed: 'Default ({model})',
    testTranslation: 'Test translation',
    testRunning: 'Translating a test sentence. The first time can take up to a minute.',
    testPassed: 'It works',
    toolPrivacy:
      'Your text goes to {provider}, which sends it to its AI service under your account. It counts toward your plan’s usage. Polyglot never sees your password and stores no key.',
    toolGuide: 'Open the {provider} guide',
    fixInstall: '{provider} wasn’t found on this computer. Run this in a terminal to install it, then sign in.',
    fixSignIn: '{provider} is installed, but you’re not signed in. Run this in a terminal:',
    fixUpdate: 'This version of {provider} is too old to use safely. Run this in a terminal to update it:',
    fixError: '{provider} didn’t answer the check. Start it once in a terminal to see what’s wrong.',

    // The bridge
    bridgeConnected: 'Connected through bridge {version}',
    bridgeAllowed: 'Connection to this computer is allowed',
    bridgeExplained:
      'The bridge is a small program that passes text between this browser and your tools. It runs only while you translate or check a tool.',
    uninstallStep: 'To remove it, run this in a terminal:',
    disconnectStep: 'To stop Polyglot from reaching programs on this computer:',
    disconnect: 'Disconnect',

    // Preferences
    translationTitle: 'Translation',
    defaultProvider: 'Translate with',
    defaultProviderHint: 'Used for everything you translate, unless you pick another provider in the popup.',
    defaultProviderBroken: 'This provider isn’t ready, so translations will fail. Set it up under Providers.',
    optionNotReady: '{provider} (not ready)',
    targetLanguage: 'Translate into',
    saveHistory: 'Save translation history',
    saveHistoryText:
      'Keeps your last {max} translations in this browser. Private windows are never saved.',
    clearHistory: 'Clear history',
    clearHistoryTitle: 'Clear translation history?',
    clearHistoryText: '{count} saved translations will be deleted. You can’t undo this.',
    historyCount: 'Saved translations: {count}',
    historyEmpty: 'Nothing saved',
    historyCleared: 'History cleared',

    startTitle: 'Starting a translation',
    floatingButton: 'Button next to selected text',
    floatingButtonText: 'Select text on a page and a small button appears beside it.',
    contextMenu: 'Right-click menu',
    contextMenuText: 'Adds “{entry}” to the menu for selected text.',
    shortcut: 'Keyboard shortcut',
    shortcutNone: 'Not set',
    shortcutFirefox: 'To change it, open about:addons, click the gear, then “Manage Extension Shortcuts”.',
    changeShortcut: 'Change shortcut',

    appearanceTitle: 'Appearance',
    displayMode: 'Show translations in',
    displayPopup: 'A card on the page',
    displaySidepanel: 'The side panel',
    displaySidebar: 'The sidebar',
    displayBoth: 'Both',
    displayHint: 'If the side panel is closed, the card is shown instead.',
    displayHintSidebar: 'If the sidebar is closed, the card is shown instead.',
    displayNoPanel: 'This browser has no side panel, so translations appear on the page.',
    theme: 'Theme',
    themeAuto: 'System',
    themeLight: 'Light',
    themeDark: 'Dark',
    language: 'Language of Polyglot',
  },

  // First-run guided setup
  setup: {
    title: 'Set up Polyglot',
    subtitle: 'It takes a few minutes. You can change everything later.',
    progress: 'Setup steps',
    skip: 'Set this up later',

    wayTitle: 'How do you want to translate?',
    wayLocal: 'Use a tool on this computer',
    wayLocalText: 'Claude Code, Codex or OpenCode, with the account you already have. No API key.',
    wayApi: 'Use an API key',
    wayApiText: 'Google Gemini, OpenAI, Anthropic Claude or OpenRouter. Some have a free tier.',

    // A tool on this computer
    stepConnect: 'Connect',
    stepInstall: 'Bridge',
    stepTool: 'Tool',
    stepReady: 'Ready',
    connectTitle: 'Connect to this computer',
    allowText:
      'Polyglot hands your text to a tool you’ve already installed and shows you its answer. For that, your browser has to let Polyglot talk to programs on this computer.',
    allow: 'Allow connection',
    allowHint: 'Your browser asks you to confirm. This page may reload afterwards.',
    connecting: 'Connecting. This page may reload in a moment…',
    deniedTitle: 'The connection wasn’t allowed',
    deniedText:
      'Without it, Polyglot can’t reach tools on this computer. You can allow it now, or use an API key instead.',
    installTitle: 'Install the bridge',
    installText:
      'The bridge is a small program that connects your browser to your tools. Copy this command, paste it into a terminal and press Enter.',
    updateTitle: 'Update the bridge',
    updateText: 'The installed bridge doesn’t match this version of Polyglot. Run this command again to update it.',
    wrongCopyText:
      'The bridge is installed, but it was set up for another copy of Polyglot. Run this command to add this one.',
    brokenText: 'It is installed but doesn’t answer. This command finds out why:',
    terminalHint: 'On Windows, open PowerShell. On macOS or Linux, open Terminal.',
    nodeNeeded: 'You need Node.js 18 or newer.',
    nodeLink: 'Get Node.js',
    notFound: 'Is the package not found, or something else not working?',
    guideLink: 'Open the bridge guide',
    waiting: 'Waiting for the bridge. This page continues by itself.',
    toolTitle: 'Choose a tool',
    toolText: 'Polyglot translates a test sentence with the one you choose.',
    noToolTitle: 'Get a tool ready',
    noToolText:
      'The bridge works, but none of the tools is ready. One is enough. Come back here afterwards and Polyglot checks again.',
    useTool: 'Use {provider}',
    toolPrivacy:
      'Your text goes to the tool you choose, which sends it to its own AI service under your account. It counts toward your plan’s usage. Polyglot stores no key.',

    // An API key
    stepProvider: 'Provider',
    stepLanguage: 'Language',
    stepKey: 'Key',
    providerTitle: 'Choose a provider',
    providerText: 'You need an account with one of them. Pick the one you already have.',
    freeTier: 'Has a free tier',
    languageTitle: 'Which language do you want to read?',
    languageText: 'Text you select is translated into this language.',
    keyTitle: 'Paste your {provider} key',
    keyText: 'It is saved in this browser and sent only to the provider.',

    readyTitle: 'You’re ready to translate',
    readyText: '{provider} just translated this sentence. It is now your default.',
    howTo: 'Select text on any page and click the button that appears, or right-click it.',
    howToShortcut: 'Select text on any page and click the button that appears, right-click it, or press {shortcut}.',
    finish: 'Finish setup',
  },

  // Side panel
  sidePanel: {
    title: 'Polyglot',
    tabCompose: 'Translate',
    tabHistory: 'History',
    composeEmpty: 'Your translation appears here, and so does anything you translate on a page.',
    latest: 'Latest translation',

    searchPlaceholder: 'Search history',
    clearSearch: 'Clear search',
    noSearchResults: 'No translation contains “{query}”',
    noSearchResultsHint: 'Search looks at both the original and the translation.',
    countOne: '1 translation',
    countMany: '{count} translations',
    matchCount: '{count} of {total}',

    exportHistory: 'Export as JSON',
    clearHistory: 'Clear history',
    clearConfirmTitle: 'Clear history?',
    clearConfirmOne: '1 translation will be deleted from this device. You can’t undo this.',
    clearConfirmMany:
      '{count} translations will be deleted from this device. You can’t undo this.',
    clearConfirmAction: 'Clear',
    deleteEntry: 'Delete translation',
    editEntry: 'Edit and translate again',
    updateFailedTitle: 'Couldn’t update the history',
    updateFailedHint: 'Nothing was deleted. Try again.',

    noHistory: 'No translations yet',
    noHistoryHint: 'Translate something here or on any page and it shows up in this list.',
    historyOffTitle: 'History is off',
    historyOffHint: 'New translations stay in this list only until you close the panel.',
    privateTitle: 'Private window',
    privateHint: 'Translations made here are not saved. They disappear when you close the panel.',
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
    localSecure: 'No tracking, no server of ours',
    github: 'GitHub',
    coffee: 'Buy me a coffee',
    privacyTerms: 'Privacy and terms',

    privacyTitle: 'Privacy and terms',
    collectTitle: 'We collect nothing',
    collectText:
      'Polyglot is free and open source. It has no server, no account and no tracking, so its developer never sees your texts, keys or history.',
    sentTitle: 'Where your text goes',
    sentText:
      'With an API key, the text you translate goes from your browser to the provider you chose. With a tool on this computer, it goes to that tool, which sends it to its own AI service under your account. In both cases that company’s privacy terms apply.',
    storedTitle: 'What stays in your browser',
    storedText:
      'Your settings, API keys and translation history are stored in this browser profile. You can clear the history or stop saving it in Preferences. Removing Polyglot deletes everything.',
    keysTitle: 'API keys are not encrypted',
    keysText:
      'Browsers give extensions no safe place for secrets. Someone who can use your browser profile or read your files could read the keys. Don’t save them on a shared computer, and set a spending limit with your provider.',
    costTitle: 'Costs are yours',
    costText:
      'Every translation uses credit with your API provider or counts toward the plan of the tool you use.',
    licenseTitle: 'No warranty',
    licenseText:
      'Polyglot is provided as is, under the MIT licence. Translations can be wrong, and the developer isn’t liable for costs or damage from using it.',
  },
};

export type TranslationKeys = typeof en;
