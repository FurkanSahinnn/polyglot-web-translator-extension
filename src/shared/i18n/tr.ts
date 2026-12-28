/**
 * Turkish translations
 */
import type { TranslationKeys } from './en';

export const tr: TranslationKeys = {
  // Common
  common: {
    save: 'Ayarları kaydet',
    saving: 'Doğrulanıyor ve kaydediliyor…',
    saved: 'Kaydedildi',
    cancel: 'Vazgeç',
    close: 'Kapat',
    copy: 'Kopyala',
    copied: 'Kopyalandı',
    delete: 'Sil',
    loading: 'Yükleniyor…',
    error: 'Hata',
    success: 'Başarılı',
    settings: 'Ayarlar',
    fixErrors: 'Hataları düzelt',
    retry: 'Tekrar dene',
    clear: 'Temizle',
    back: 'Geri',
  },

  // Browser context menu
  contextMenu: {
    translateSelection: 'Polyglot ile çevir',
  },

  // System notifications raised by the background worker
  notifications: {
    pageBlockedTitle: 'Bu sayfa çevrilemiyor',
    pageBlockedMessage:
      'Tarayıcılar burada eklentilerin çalışmasına izin vermez. Metni Polyglot penceresine yapıştırarak çevirebilirsin.',
  },

  // Toolbar popup
  popup: {
    title: 'Polyglot',
    subtitle: 'Web’in her yerinde yapay zekâ çevirisi',
    noApiKeys: 'Başlamak için bir API anahtarı ekleyin',
    noApiKeysDesc:
      'Gemini, OpenAI, Claude veya OpenRouter bağlayın. Anahtarınız bu cihazdan çıkmaz.',
    openSettings: 'Ayarları aç',
    quickTranslate: 'Hızlı çeviri',
    quickTranslatePlaceholder: 'Çevrilecek metni yapıştırın veya yazın…',
    translateAction: 'Çevir',
    translating: 'Çevriliyor…',
    resultLabel: 'Çeviri',
    provider: 'Sağlayıcı',
    targetLanguage: 'Şu dile çevir',
    model: 'Model',
    notSet: 'Seçilmedi',
    noModelSelected: 'Model seçilmedi',
    noModelHint: 'Ayarlar’dan bu sağlayıcı için bir model seçin.',
    missingKeyHint: 'Bu sağlayıcının henüz API anahtarı yok.',
    openHistory: 'Geçmiş',
    historyUnavailable: 'Yan panel yalnızca Chrome ve Edge’de kullanılabilir.',
    configuredProviders: 'Bağlı sağlayıcılar',
    tip: 'İpucu',
    tipText:
      'Herhangi bir sayfada metin seçin; ardından yüzen düğmeyi, sağ tık menüsünü veya {shortcut} kısayolunu kullanın.',
    charactersLeft: '{count} karakter kaldı',
  },

  // Options page
  options: {
    title: 'Ayarlar',
    subtitle: 'Yapay zekâ sağlayıcılarınızı bağlayın ve çevirilerin nasıl görüneceğini belirleyin.',

    // Navigation
    tabProviders: 'API sağlayıcıları',
    tabPreferences: 'Tercihler',

    // Provider section
    apiKeyInfo:
      'Anahtarlar tarayıcınızın yerel eklenti deposunda saklanır ve yalnızca seçtiğiniz sağlayıcıya gönderilir. Bize ait bir sunucuya asla ulaşmaz — zaten böyle bir sunucu yok.',
    apiKey: 'API anahtarı',
    apiKeyPlaceholder: '{provider} anahtarınızı yapıştırın',
    apiKeyValidation: 'Yapıştırdığınız anda sağlayıcı üzerinde kontrol edilir.',
    configured: 'Bağlı',
    notConfigured: 'Bağlı değil',
    getApiKey: 'Anahtar al',
    showKey: 'Anahtarı göster',
    hideKey: 'Anahtarı gizle',
    testKey: 'Test et',
    testingKey: 'Test ediliyor…',
    keyValid: 'Anahtar çalışıyor',

    // Model section
    modelLabel: 'Model',
    modelSearchPlaceholder: 'Modellerde filtrele…',
    refreshModels: 'Yenile',
    refreshingModels: 'Yenileniyor…',
    modelsLoading: 'Modeller yükleniyor…',
    modelsLoaded: '{count} model kullanılabilir',
    modelsFiltered: '{total} modelden {count} tanesi',
    enterApiKeyForModels: 'Modelleri yüklemek için API anahtarı ekleyin',
    noModelsAvailable: 'Kullanılabilir model yok',
    noModelsMatch: 'Filtrenizle eşleşen model yok',
    apiKeyRequired: 'API anahtarı gerekli',
    selectModel: 'Bir model seçin',
    modelRequired: 'Bir model seçin, aksi hâlde bu sağlayıcı çeviri yapamaz.',

    // Preferences - Translation
    translationSettings: 'Çeviri',
    translationSettingsDesc: 'Bir seçimi çevirdiğinizde neyin kullanılacağı.',
    defaultProvider: 'Varsayılan sağlayıcı',
    defaultProviderMissingKey: 'Bu sağlayıcının API anahtarı yok — çeviriler başarısız olur.',
    defaultTargetLang: 'Hedef dil',
    autoDetectLang: 'Kaynak dili otomatik algıla',
    autoDetectLangDesc: 'Varsaymak yerine modelin metni kendisinin anlamasına izin verin.',

    // Preferences - Interface
    interfaceSettings: 'Görünüm',
    interfaceSettingsDesc: 'Eklentinin görünümü ve sonuçların nerede çıkacağı.',
    theme: 'Tema',
    themeAuto: 'Sistemle aynı',
    themeLight: 'Açık',
    themeDark: 'Koyu',
    themeHint: 'Tüm eklenti sayfalarına anında uygulanır.',

    language: 'Arayüz dili',
    languageHint: 'Tüm eklenti sayfalarına anında uygulanır.',

    displayMode: 'Çevirileri şurada göster',
    displayPopup: 'Sayfa üzerindeki kart',
    displaySidepanel: 'Yan panel',
    displayBoth: 'Her ikisi',
    displayModeHint:
      'Yan panel kapalıyken sonuç otomatik olarak sayfa üzerindeki karta düşer.',
    displayModeUnsupported:
      'Bu tarayıcıda yan panel yok, bu yüzden sonuçlar her zaman sayfa kartında gösterilir.',

    triggers: 'Tetikleyiciler',
    triggersDesc: 'Bir çevirinin nasıl başlatılacağı.',
    floatingButton: 'Metin seçiminde yüzen düğme',
    floatingButtonDesc: 'Vurguladığınız metnin yanında küçük bir düğme belirir.',
    contextMenu: 'Sağ tık menüsü girişi',
    contextMenuDesc: 'Tarayıcı sağ tık menüsüne “Polyglot ile çevir” ekler.',
    keyboardShortcut: 'Klavye kısayolu',
    keyboardShortcutDesc: '{url} adresinden değiştirebilirsiniz.',
    changeShortcut: 'Değiştir',

    // Connection status
    statusConnected: 'Hazır',
    statusChecking: 'Kontrol ediliyor…',
    statusNeedsKey: 'Anahtar yok',
    statusProblem: 'İlgilenilmesi gerekiyor',
    keyChecking: 'Anahtar kontrol ediliyor…',
    keyWorks: 'Anahtar kabul edildi',
    modelChecking: 'Model deneniyor…',
    modelTrying: '{model} deneniyor…',
    modelWorks: 'Bu model çalışıyor',
    modelFailed: 'Bu model çalışmadı',
    autoTried: 'Otomatik olarak {count} model daha denendi — hiçbiri yanıt vermedi.',
    chooseAnotherModel: 'Listeden farklı bir model seçin.',
    sampleLabel: 'Örnek',
    modeAuto: 'Otomatik',
    modeManual: 'Ben seçerim',
    modeAutoHint:
      'Eklenti bu sağlayıcıyı çalışan bir modelde tutar. Kullanılan model kaldırılırsa veya kotası biterse bir sonraki en iyisine geçer ve size söyler.',
    modeManualHint:
      'Tam olarak bu model kullanılır, hiçbir zaman değiştirilmez. Çalışmayı bırakırsa siz başka bir model seçene kadar çeviriler başarısız olur.',
    modelSwitched: '{from} çalışmayı bıraktı, bu yüzden aşağıdaki model seçildi.',
    recommendedTag: 'Önerilen',
    recommendedPicked: 'Sizin için seçildi — istediğiniz zaman değiştirebilirsiniz.',
    useAsDefault: 'Varsayılan yap',
    defaultBadge: 'Varsayılan',
    defaultExplainer: 'Sayfadan çeviri yaptığınızda bu sağlayıcı kullanılır.',
    savedAutomatically: 'Değişiklikler otomatik kaydedilir',
    retryCheck: 'Yeniden dene',
    validationError: 'İşaretlenen sorunları düzeltip yeniden kaydedin.',
  },

  // First-run guided setup
  setup: {
    title: 'Hadi çeviriye başlayalım',
    subtitle: 'Dört kısa adım. Her şeyi sonradan değiştirebilirsiniz.',
    stepProvider: 'Sağlayıcı',
    stepLanguage: 'Dil',
    stepKey: 'Anahtarınız',
    stepReady: 'Hazır',

    providerQuestion: 'Hangi yapay zekâ sağlayıcısını kullanmak istersiniz?',
    providerHint:
      'Bunlardan birinde hesabınız olmalı. Hepsi iyi çalışır — hangisi elinizde varsa onu seçin.',
    providerFree: 'Ücretsiz kullanım sunar',

    languageQuestion: 'Metinler hangi dile çevrilsin?',
    languageHint:
      'Okuduğunuz dil. Sayfada seçtiğiniz her şey bu dilde gelir; tek seferlik değiştirmek isterseniz araç çubuğu penceresinden yapabilirsiniz.',

    keyQuestion: '{provider} API anahtarınızı yapıştırın',
    keyHint: 'Yalnızca bu cihazda saklanır. Yapıştırır yapıştırmaz kontrol ederiz.',
    keyGet: 'Anahtarı nereden alırım?',
    keyChecking: 'Anahtarınız kontrol ediliyor…',
    keyBad: 'Bu anahtar kabul edilmedi',
    modelPicking: 'Sizin için en uygun model seçiliyor…',

    readyTitle: 'Her şey hazır',
    readyDesc:
      '{provider}, {model} modeliyle bağlandı ve artık varsayılanınız. Herhangi bir sayfada seçtiğiniz metinler {language} diline çevrilecek.',
    readySample: 'Deneme çevirisi',
    finish: 'Çevirmeye başla',
    changeProvider: 'Başka bir sağlayıcı kullan',
    startOver: 'Baştan başla',
    skip: 'Bunu sonra ayarla',
  },

  // Side panel
  sidePanel: {
    title: 'Polyglot',
    tabHistory: 'Geçmiş',
    tabCompose: 'Çeviri',

    composeTitle: 'Metin çevir',
    composePlaceholder: 'Bir şeyler yazın veya yapıştırın…',
    composeAction: 'Çevir',
    composeEmpty: 'Çeviriniz burada görünecek.',
    latest: 'Son çeviri',

    searchPlaceholder: 'Geçmişte ara…',
    exportHistory: 'JSON olarak dışa aktar',
    clearHistory: 'Geçmişi temizle',
    clearConfirmTitle: 'Çeviri geçmişi silinsin mi?',
    clearConfirm:
      'Kayıtlı {count} çevirinin tamamı bu cihazdan silinecek. Bu işlem geri alınamaz.',
    noHistory: 'Henüz çeviri yok',
    noHistoryHint: 'Herhangi bir sayfada metin seçin ya da yukarıdaki Çeviri sekmesini kullanın.',
    noSearchResults: 'Aramanızla eşleşen bir şey yok',
    clearSearch: 'Aramayı temizle',
    translationCount: '{count} çeviri',
    translationsCount: '{count} çeviri',
    matchingSearch: '“{query}” ile eşleşen',
    copyTranslation: 'Çeviriyi kopyala',
    deleteEntry: 'Bu kaydı sil',
    original: 'Özgün metin',
    translation: 'Çeviri',
  },

  // On-page translation card
  translationPopup: {
    title: 'Polyglot',
    sourceLabel: 'Özgün metin',
    translationLabel: 'Çeviri',
    translating: 'Çevriliyor…',
    translationError: 'Çeviri başarısız',
    connectionError: 'Çeviri servisine ulaşılamadı',
    retry: 'Tekrar dene',
    showMore: 'Tam metni göster',
    showLess: 'Daha az göster',
    translateSelection: 'Seçimi çevir',
    elapsed: '{seconds} sn',
    copyFailed: 'Kopyalanamadı',
    details: 'Ayrıntılar',
    openSettings: 'Ayarları aç',
    reloadPage: 'Sayfayı yenile',
    staleTitle: 'Polyglot güncellendi',
    staleHint: 'Burada çeviriye devam etmek için sayfayı yenile.',
    nothingSelected: 'Önce bir metin seç, sonra tekrar dene.',
    selectionInFrame: 'Kısayol, sayfaya gömülü çerçevelerdeki metni okuyamıyor. Metne sağ tıklamayı dene.',
  },

  // Dictionary card shown for single-word lookups
  dictionary: {
    meaning: 'Anlam',
    pronunciation: 'Okunuş (IPA)',
    partOfSpeech: 'Söz türü',
    synonyms: 'Eş anlamlılar',
    antonyms: 'Zıt anlamlılar',
    truncated: 'Model uzunluk sınırına takıldı — bu çeviri eksik.',
    pos: {
      noun: 'İsim',
      verb: 'Fiil',
      adjective: 'Sıfat',
      adverb: 'Zarf',
      pronoun: 'Zamir',
      preposition: 'Edat',
      conjunction: 'Bağlaç',
      interjection: 'Ünlem',
      phrase: 'Öbek',
      other: 'Diğer',
    },
  },

  // Languages
  languages: {
    en: 'İngilizce',
    tr: 'Türkçe',
    es: 'İspanyolca',
    fr: 'Fransızca',
    de: 'Almanca',
    it: 'İtalyanca',
    pt: 'Portekizce',
    nl: 'Felemenkçe',
    pl: 'Lehçe',
    ru: 'Rusça',
    uk: 'Ukraynaca',
    ar: 'Arapça',
    fa: 'Farsça',
    hi: 'Hintçe',
    ja: 'Japonca',
    ko: 'Korece',
    zh: 'Çince (Basitleştirilmiş)',
    id: 'Endonezce',
    vi: 'Vietnamca',
    el: 'Yunanca',
    sv: 'İsveççe',
    az: 'Azerbaycanca',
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
    localSecure: 'Yerelde saklanır, hiçbir yere yüklenmez',
    github: 'GitHub',
    privacyTerms: 'Gizlilik ve koşullar',
    openSource: 'Açık kaynak',
    coffee: 'Bir kahve ısmarla',

    // Privacy Modal
    privacyTitle: 'Gizlilik politikası ve koşullar',
    closeModal: 'Kapat',

    // Privacy Content
    privacyIntro:
      'Polyglot Web Translator; kullanıcı gizliliğine ve şeffaflığa öncelik veren, ücretsiz, açık kaynaklı ve ticari amaç gütmeyen bir tarayıcı eklentisidir.',

    zeroDataTitle: 'Sıfır veri toplama',
    zeroDataDesc:
      'Hiçbir kullanıcı verisi toplamıyoruz. Geliştiricinin çevirdiğiniz metinlere, tarama geçmişinize veya herhangi bir kişisel bilginize erişimi yoktur.',

    localStorageTitle: 'Yalnızca yerel depolama',
    localStorageDesc:
      'Tüm veriler cihazınızda kalır. API anahtarlarınız, tercihleriniz ve çeviri geçmişiniz yalnızca tarayıcınızın yerel deposunda saklanır.',

    directCommTitle: 'Doğrudan iletişim',
    directCommDesc:
      'Aracı sunucu yok. Metin çevirdiğinizde istek doğrudan tarayıcınızdan yapay zekâ sağlayıcısına gider. Geliştirici tarafından işletilen bir arka uç yoktur.',

    disclaimerTitle: 'Yasal uyarı ve maliyet bildirimi',
    byokTitle: 'BYOK — kendi anahtarınızı getirin',
    byokDesc:
      'Bu araç yalnızca bir arayüzdür. API maliyetleri sizin sorumluluğunuzdadır: her çeviri kendi hesabınızdan token veya kredi harcar.',

    noLiabilityTitle: 'Sorumluluk reddi',
    noLiabilityDesc:
      'Geliştirici; API kullanım maliyetlerinden, hatalı çevirilerden veya bu eklentinin kullanımından doğan zararlardan sorumlu tutulamaz.',

    licenseTitle: 'MIT lisansı',
    licenseDesc:
      'Bu yazılım, hiçbir garanti verilmeksizin MIT Lisansı altında “olduğu gibi” sunulur.',
  },
};
