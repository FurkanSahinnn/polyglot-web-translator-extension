/**
 * Turkish translations
 */
import type { TranslationKeys } from './en';

export const tr: TranslationKeys = {
  // Common
  common: {
    save: 'Ayarları Kaydet',
    saving: 'Doğrulanıyor ve Kaydediliyor...',
    saved: 'Kaydedildi!',
    cancel: 'İptal',
    close: 'Kapat',
    copy: 'Kopyala',
    copied: 'Kopyalandı!',
    delete: 'Sil',
    loading: 'Yükleniyor...',
    error: 'Hata',
    success: 'Başarılı',
    settings: 'Ayarlar',
    fixErrors: 'Hataları Düzelt',
  },

  // Popup
  popup: {
    title: 'Polyglot Web Translator',
    subtitle: 'Çevirmek için herhangi bir sayfada metin seçin',
    noApiKeys: 'API Anahtarı Yapılandırılmadı',
    noApiKeysDesc: 'Çeviriye başlamak için en az bir AI sağlayıcı API anahtarı ekleyin.',
    openSettings: 'Ayarları Aç',
    currentProvider: 'Mevcut Sağlayıcı',
    notSet: 'Ayarlanmadı',
    model: 'Model',
    configuredProviders: 'Yapılandırılmış Sağlayıcılar',
    tip: 'İpucu:',
    tipText: 'Herhangi bir web sayfasında metin seçin, ardından sağ tıklayın veya Ctrl+Shift+T kullanarak çevirin.',
  },

  // Options
  options: {
    title: 'Polyglot Web Translator Ayarları',
    subtitle: 'AI sağlayıcılarınızı ve çeviri tercihlerinizi yapılandırın',
    
    // Tabs
    tabProviders: 'API Sağlayıcıları',
    tabPreferences: 'Tercihler',
    
    // Provider section
    apiKeyInfo: 'API anahtarları tarayıcınızın şifreli depolamasında güvenli bir şekilde saklanır. Asla sunucularımıza gönderilmez.',
    apiKey: 'API Anahtarı',
    apiKeyPlaceholder: '{provider} API anahtarınızı girin',
    apiKeyValidation: 'Ayarları kaydettiğinizde API anahtarı doğrulanacak',
    configured: 'Yapılandırıldı',
    
    // Model section
    modelLabel: 'Model',
    refreshModels: 'Listeyi Yenile',
    refreshingModels: 'Yenileniyor...',
    modelsLoading: 'Modeller yükleniyor...',
    modelsLoaded: '{count} model yüklendi',
    enterApiKeyForModels: 'Model listesi için API Anahtarı girin',
    noModelsAvailable: 'Kullanılabilir model yok',
    apiKeyRequired: 'API Anahtarı gerekli',
    selectModel: 'Model seçin',
    
    // Preferences - Translation
    translationSettings: 'Çeviri Ayarları',
    defaultProvider: 'Varsayılan Sağlayıcı',
    defaultTargetLang: 'Varsayılan Hedef Dil',
    autoDetectLang: 'Kaynak dili otomatik algıla',
    
    // Preferences - Interface
    interfaceSettings: 'Arayüz Ayarları',
    theme: 'Tema',
    themeAuto: 'Otomatik (Sistem)',
    themeLight: 'Açık',
    themeDark: 'Koyu',
    themeHint: 'Tema değişiklikleri tüm eklenti sayfalarına anında uygulanır',
    
    language: 'Arayüz Dili',
    languageHint: 'Dil değişiklikleri tüm eklenti sayfalarına anında uygulanır',
    
    displayMode: 'Görüntüleme Modu',
    displayPopup: 'Sadece Açılır Pencere',
    displaySidepanel: 'Sadece Yan Panel',
    displayBoth: 'Her İkisi',
    
    floatingButton: 'Metin seçildiğinde yüzen çeviri butonunu göster',
    contextMenu: 'Sağ tık menüsünden çeviriyi etkinleştir',
    
    // Validation
    validationError: 'Kaydetmeden önce lütfen yukarıdaki doğrulama hatalarını düzeltin',
  },

  // Side Panel
  sidePanel: {
    title: 'Çeviri Geçmişi',
    searchPlaceholder: 'Çevirilerde ara...',
    exportHistory: 'Geçmişi dışa aktar',
    clearHistory: 'Tüm geçmişi temizle',
    clearConfirm: 'Tüm çeviri geçmişini silmek istediğinizden emin misiniz?',
    noHistory: 'Henüz çeviri yok',
    noHistoryHint: 'Çevirmek için herhangi bir web sayfasında metin seçin',
    noSearchResults: 'Aramanızla eşleşen çeviri bulunamadı',
    translationCount: '{count} çeviri',
    translationsCount: '{count} çeviri',
    matchingSearch: '"{query}" ile eşleşen',
    copyTranslation: 'Çeviriyi kopyala',
  },

  // Translation Popup
  translationPopup: {
    title: 'AI Çevirmen',
    translationError: 'Çeviri Hatası',
    connectionError: 'Çeviri servisine bağlanılamadı',
  },

  // Languages
  languages: {
    en: 'İngilizce',
    es: 'İspanyolca',
    fr: 'Fransızca',
    de: 'Almanca',
    it: 'İtalyanca',
    pt: 'Portekizce',
    ru: 'Rusça',
    ja: 'Japonca',
    ko: 'Korece',
    zh: 'Çince (Basitleştirilmiş)',
    ar: 'Arapça',
    hi: 'Hintçe',
    tr: 'Türkçe',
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
    localSecure: 'Yerel ve Güvenli Depolama',
    github: 'GitHub',
    privacyTerms: 'Gizlilik ve Koşullar',
    openSource: 'Açık Kaynak',
    
    // Privacy Modal
    privacyTitle: 'Gizlilik Politikası ve Koşullar',
    closeModal: 'Kapat',
    
    // Privacy Content
    privacyIntro: 'Polyglot Web Translator, kullanıcı gizliliğine ve şeffaflığa öncelik veren ücretsiz, açık kaynaklı, ticari amaç gütmeyen bir tarayıcı eklentisidir.',
    
    zeroDataTitle: 'Sıfır Veri Toplama',
    zeroDataDesc: 'Hiçbir kullanıcı verisi toplamıyoruz. Geliştirici olarak, çevrilen metinlerinize, tarama geçmişinize veya herhangi bir kişisel bilginize kesinlikle erişimimiz yoktur.',
    
    localStorageTitle: 'Yalnızca Yerel Depolama',
    localStorageDesc: 'Tüm veriler cihazınızda kalır. API anahtarlarınız, tercihleriniz ve çeviri geçmişiniz yalnızca tarayıcınızın yerel deposunda saklanır.',
    
    directCommTitle: 'Doğrudan İletişim',
    directCommDesc: 'Aracı sunucu yok. Metin çevirdiğinizde, istek doğrudan tarayıcınızdan AI servis sağlayıcısına gönderilir. Geliştirici tarafından işletilen bir backend sunucusu yoktur.',
    
    disclaimerTitle: 'Yasal Uyarı ve Maliyet Bildirimi',
    byokTitle: 'BYOK - Kendi Anahtarınızı Getirin',
    byokDesc: 'Bu araç yalnızca bir arayüzdür. API maliyetleri sizin sorumluluğunuzdadır. Her çeviri isteği, API hesabınızdaki token/krediyi tüketir.',
    
    noLiabilityTitle: 'Sorumluluk Reddi',
    noLiabilityDesc: 'Geliştirici, herhangi bir API kullanım maliyeti, hatalı çeviriler veya bu eklentinin kullanımından kaynaklanan zararlardan sorumlu tutulamaz.',
    
    licenseTitle: 'MIT Lisansı',
    licenseDesc: 'Bu yazılım, herhangi bir garanti olmaksızın MIT Lisansı altında "OLDUĞU GİBİ" sunulmaktadır.',
  },
};
