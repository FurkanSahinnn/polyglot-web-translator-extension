/**
 * Turkish translations
 */
import type { TranslationKeys } from './en';

export const tr: TranslationKeys = {
  // Common
  common: {
    cancel: 'Vazgeç',
    close: 'Kapat',
    copy: 'Kopyala',
    copied: 'Kopyalandı',
    settings: 'Ayarlar',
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

  // The translate form and its results, in the popup and the side panel
  translator: {
    textLabel: 'Çevrilecek metin',
    placeholder: 'Metin yaz veya yapıştır…',
    clearText: 'Metni sil',
    targetLanguage: 'Çeviri dili',
    provider: 'Sağlayıcı',
    manageProviders: 'Ayarla',
    translate: 'Çevir',
    translating: '{provider} çeviriyor…',
    elapsed: '{seconds} sn',

    groupLocal: 'Bu bilgisayarda',
    groupApi: 'API anahtarıyla',
    unavailableOption: '{provider} ({reason})',
    reasons: {
      'no-api-key': 'anahtar yok',
      'no-model': 'model yok',
      'bridge-permission': 'kurulmadı',
      'bridge-missing': 'kurulmadı',
      'bridge-outdated': 'güncellenmeli',
      'bridge-error': 'yanıt vermiyor',
      'cli-missing': 'yüklü değil',
      'cli-signed-out': 'oturum kapalı',
      'cli-outdated': 'güncellenmeli',
    },
    reasonOther: 'kullanılamıyor',
    unknownProvider: 'Bilinmeyen sağlayıcı',

    checking: '{provider} kontrol ediliyor…',
    checkAgain: 'Yeniden kontrol et',
    openSettings: 'Ayarları aç',
    retry: 'Tekrar dene',
    details: 'Ayrıntılar',

    original: 'Özgün metin',
    translation: 'Çeviri',
    showMore: 'Devamını göster',
    showLess: 'Daha az göster',
    copyTranslation: 'Çeviriyi kopyala',
    copyFailed: 'Kopyalanamadı',

    setupTitle: 'Çeviriyi kim yapsın?',
    setupHint: 'Birini seçmen yeterli. İkisi de Ayarlar’dan kuruluyor.',
    setupLocalTitle: 'Bu bilgisayardaki bir araç',
    setupLocalHint: 'Claude Code, Codex veya OpenCode; orada zaten kullandığın hesapla.',
    setupLocalAction: 'Araç bağla',
    setupApiTitle: 'Bir API anahtarı',
    setupApiHint:
      'Google Gemini, OpenAI, Anthropic veya OpenRouter anahtarı. Bazılarının ücretsiz katmanı var.',
    setupApiAction: 'Anahtar ekle',
  },

  // Toolbar popup
  popup: {
    title: 'Polyglot',
    shortcutHint: 'Sayfada metin seç ve {shortcut} tuşlarına bas.',
    openSidePanel: 'Geçmiş ve yan panel',
    sidePanelFailed: 'Yan panel açılamadı. Tarayıcının kendi yan panel düğmesini dene.',
  },

  // Options page
  options: {
    title: 'Polyglot ayarları',
    savedAutomatically: 'Değişiklikler otomatik kaydedilir',
    tabProviders: 'Sağlayıcılar',
    tabPreferences: 'Tercihler',

    // Provider lists
    localTitle: 'Bu bilgisayarda',
    localText:
      'Claude Code, Codex veya OpenCode ile, orada açık olan hesabını kullanarak çevir. API anahtarı gerekmez.',
    apiTitle: 'API anahtarları',
    apiText:
      'Metnin bu tarayıcıdan doğrudan seçtiğin sağlayıcıya gider. Anahtarlar bu tarayıcı profilinde şifrelenmeden saklanır.',
    defaultBadge: 'Varsayılan',
    makeDefault: 'Varsayılan yap',
    details: 'Ayrıntılar',
    checkAgain: 'Yeniden kontrol et',

    // The default provider has a problem
    nothingReadyTitle: 'Henüz bir şey kurulmadı',
    nothingReadyText: 'Çeviriye başlamak için aşağıdaki sağlayıcılardan birini kur.',
    defaultNotReadyTitle: 'Varsayılan sağlayıcın {provider} hazır değil',
    defaultNotReadyText: 'Sorun giderilene veya başka bir varsayılan seçene kadar çeviriler başarısız olur.',
    useInstead: 'Yerine {provider} kullan',

    // Provider state, in a few words
    statusReady: 'Hazır',
    statusChecking: 'Kontrol ediliyor…',
    statusNoKey: 'Anahtar yok',
    statusNotInstalled: 'Kurulu değil',
    statusProblem: 'Bir sorun var',
    shortProblems: {
      auth: 'Anahtar reddedildi',
      network: 'Ulaşılamadı',
      timeout: 'Zamanında yanıt vermedi',
      'rate-limited': 'Kullanım sınırına ulaşıldı',
      'no-model': 'Model seçilmedi',
      'model-unavailable': 'Model kullanılamıyor',
      'bridge-permission': 'Henüz bağlı değil',
      'bridge-missing': 'Köprü kurulu değil',
      'bridge-outdated': 'Köprü güncellenmeli',
      'bridge-error': 'Köprü çalışmıyor',
      'cli-missing': 'Kurulu değil',
      'cli-signed-out': 'Oturum açılmamış',
      'cli-outdated': 'Güncellenmeli',
      'cli-unsafe': 'Güncellenmeli',
    },
    // Replaces the usual advice, which sends people to Settings
    hintsHere: {
      auth: 'Anahtarın tamamını kopyaladığından emin ol veya yeni bir tane oluştur.',
      'no-api-key': 'Yukarıya bir anahtar yapıştır.',
      'no-model': 'Listeden bir model seç.',
      'model-unavailable': 'Kaldırılmış veya hesabına kapalı olabilir. Başka bir model seç.',
      'cli-missing': 'Kur, sonra yeniden kontrol et.',
      'cli-outdated': 'Güncelle, sonra yeniden kontrol et.',
      'bridge-permission': 'Önce bu bilgisayarla bağlantıya izin ver.',
      'bridge-missing': 'Önce kurulum komutunu çalıştır.',
      'bridge-outdated': 'Kurulum komutunu yeniden çalıştır.',
    },

    // API key
    apiKey: 'API anahtarı',
    keyPlaceholder: 'Anahtarını yapıştır ({example})',
    keyHint: 'Yapıştırdığın anda kontrol edilir ve kaydedilir.',
    keyChecking: 'Anahtar kontrol ediliyor…',
    keyWorks: 'Anahtar çalışıyor.',
    keyUnknown: 'Anahtar kaydedildi, ancak henüz kontrol edilemedi.',
    getApiKey: 'Anahtar al',
    showKey: 'Anahtarı göster',
    hideKey: 'Anahtarı gizle',

    // Model
    modelLabel: 'Model',
    modelChoice: 'Model seçimi',
    modeAuto: 'Otomatik',
    modeManual: 'Ben seçerim',
    modeAutoHint:
      'Polyglot hızlı bir model seçip dener. Bu model kaldırılırsa Ayarlar bir sonraki açılışında başka bir modele geçer ve bunu burada belirtir.',
    modeManualHint:
      'Yalnızca bu model kullanılır. Kaldırılırsa sen başka bir model seçene kadar çeviriler başarısız olur.',
    modelFilter: 'Model ara',
    modelsFound: '{count} model bulundu',
    modelsLoading: 'Modeller yükleniyor…',
    modelsFailed: 'Model listesi yüklenemedi.',
    selectModel: 'Bir model seç',
    modelNeeded: 'Bu sağlayıcıyla çeviri yapmak için bir model seç.',
    recommended: 'önerilen',
    modelTrying: '{model} deneniyor…',
    modelWorks: '{model} çalışıyor',
    modelSwitched: '{from} artık çalışmadığı için {to} modeline geçildi.',
    alsoTried: 'Başka modeller de denendi ({count}), ancak hiçbiri yanıt vermedi.',
    chooseModel: 'Modeli kendim seçeyim',
    sampleLabel: 'Deneme çevirisi',

    // A tool on this computer
    version: 'Sürüm',
    versionShort: 'sürüm {version}',
    location: 'Konum',
    account: 'Hesap',
    toolDefaultModel: 'Aracın varsayılanı',
    toolDefaultModelNamed: 'Varsayılan ({model})',
    testTranslation: 'Çeviriyi dene',
    testRunning: 'Deneme cümlesi çevriliyor. İlk seferinde bir dakikayı bulabilir.',
    testPassed: 'Çalışıyor',
    toolPrivacy:
      'Metnin {provider} aracına gider, o da senin hesabınla kendi yapay zekâ hizmetine gönderir. Planının kullanımından düşer. Polyglot parolanı hiç görmez ve anahtar saklamaz.',
    toolGuide: '{provider} rehberini aç',
    fixInstall: '{provider} bu bilgisayarda bulunamadı. Kurmak için bunu terminalde çalıştır, sonra oturum aç.',
    fixSignIn: '{provider} kurulu ama oturum açılmamış. Bunu terminalde çalıştır:',
    fixUpdate: '{provider} sürümü güvenle kullanılamayacak kadar eski. Güncellemek için bunu terminalde çalıştır:',
    fixError: '{provider} kontrole yanıt vermedi. Sorunu görmek için aracı bir kez terminalde başlat.',

    // The bridge
    bridgeConnected: 'Köprü {version} üzerinden bağlı',
    bridgeAllowed: 'Bu bilgisayarla bağlantıya izin verildi',
    bridgeExplained:
      'Köprü, bu tarayıcı ile araçların arasında metin taşıyan küçük bir programdır. Yalnızca sen çeviri yaparken veya bir aracı kontrol ederken çalışır.',
    uninstallStep: 'Kaldırmak için bunu terminalde çalıştır:',
    disconnectStep: 'Polyglot’un bu bilgisayardaki programlara erişimini kapatmak için:',
    disconnect: 'Bağlantıyı kes',

    // Preferences
    translationTitle: 'Çeviri',
    defaultProvider: 'Çeviriyi yapan',
    defaultProviderHint: 'Açılır pencerede başka bir sağlayıcı seçmedikçe tüm çevirilerde bu kullanılır.',
    defaultProviderBroken: 'Bu sağlayıcı hazır değil, çeviriler başarısız olur. Sağlayıcılar sekmesinden kurabilirsin.',
    optionNotReady: '{provider} (hazır değil)',
    targetLanguage: 'Şu dile çevir',
    saveHistory: 'Çeviri geçmişini kaydet',
    saveHistoryText:
      'Son {max} çevirini bu tarayıcıda saklar. Gizli penceredeki çeviriler hiç kaydedilmez.',
    clearHistory: 'Geçmişi temizle',
    clearHistoryTitle: 'Çeviri geçmişi silinsin mi?',
    clearHistoryText: 'Kayıtlı {count} çeviri silinecek. Bu işlem geri alınamaz.',
    historyCount: 'Kayıtlı çeviri: {count}',
    historyEmpty: 'Kayıtlı çeviri yok',
    historyCleared: 'Geçmiş temizlendi',

    startTitle: 'Çeviriyi başlatma',
    floatingButton: 'Seçilen metnin yanında düğme',
    floatingButtonText: 'Sayfada metin seçtiğinde yanında küçük bir düğme belirir.',
    contextMenu: 'Sağ tık menüsü',
    contextMenuText: 'Seçili metnin menüsüne “{entry}” ekler.',
    shortcut: 'Klavye kısayolu',
    shortcutNone: 'Ayarlanmamış',
    shortcutFirefox: 'Değiştirmek için about:addons sayfasını aç, dişli menüsünden kısayolları yönetmeyi seç.',
    changeShortcut: 'Kısayolu değiştir',

    appearanceTitle: 'Görünüm',
    displayMode: 'Çevirileri göster',
    displayPopup: 'Sayfadaki kartta',
    displaySidepanel: 'Yan panelde',
    displaySidebar: 'Kenar çubuğunda',
    displayBoth: 'Her ikisinde',
    displayHint: 'Yan panel kapalıysa bunun yerine kart gösterilir.',
    displayHintSidebar: 'Kenar çubuğu kapalıysa bunun yerine kart gösterilir.',
    displayNoPanel: 'Bu tarayıcıda yan panel yok, çeviriler sayfada gösterilir.',
    theme: 'Tema',
    themeAuto: 'Sistem',
    themeLight: 'Açık',
    themeDark: 'Koyu',
    language: 'Polyglot’un dili',
  },

  // First-run guided setup
  setup: {
    title: 'Polyglot’u kur',
    subtitle: 'Birkaç dakika sürer. Hepsini sonradan değiştirebilirsin.',
    progress: 'Kurulum adımları',
    skip: 'Bunu sonra ayarla',

    wayTitle: 'Çeviriyi nasıl yapmak istersin?',
    wayLocal: 'Bu bilgisayardaki bir aracı kullan',
    wayLocalText: 'Claude Code, Codex veya OpenCode; zaten sahip olduğun hesapla. API anahtarı gerekmez.',
    wayApi: 'API anahtarı kullan',
    wayApiText: 'Google Gemini, OpenAI, Anthropic Claude veya OpenRouter. Bazılarının ücretsiz kotası var.',

    // A tool on this computer
    stepConnect: 'Bağlantı',
    stepInstall: 'Köprü',
    stepTool: 'Araç',
    stepReady: 'Hazır',
    connectTitle: 'Bu bilgisayara bağlan',
    allowText:
      'Polyglot, metnini zaten kurulu olan bir araca verir ve yanıtını sana gösterir. Bunun için tarayıcının, Polyglot’un bu bilgisayardaki programlarla konuşmasına izin vermesi gerekir.',
    allow: 'Bağlantıya izin ver',
    allowHint: 'Tarayıcı onayını isteyecek. Ardından bu sayfa yenilenebilir.',
    connecting: 'Bağlanıyor. Bu sayfa birazdan yenilenebilir…',
    deniedTitle: 'Bağlantıya izin verilmedi',
    deniedText:
      'İzin olmadan Polyglot bu bilgisayardaki araçlara ulaşamaz. Şimdi izin verebilir veya bunun yerine API anahtarı kullanabilirsin.',
    installTitle: 'Köprüyü kur',
    installText:
      'Köprü, tarayıcını araçlarına bağlayan küçük bir programdır. Bu komutu kopyala, terminale yapıştır ve Enter’a bas.',
    updateTitle: 'Köprüyü güncelle',
    updateText: 'Kurulu köprü Polyglot’un bu sürümüyle uyumlu değil. Güncellemek için bu komutu yeniden çalıştır.',
    wrongCopyText:
      'Köprü kurulu, ancak Polyglot’un başka bir kopyası için ayarlanmış. Bunu eklemek için şu komutu çalıştır.',
    brokenText: 'Kurulu, ancak yanıt vermiyor. Nedenini bu komut bulur:',
    terminalHint: 'Windows’ta PowerShell’i, macOS veya Linux’ta Terminal’i aç.',
    nodeNeeded: 'Node.js 18 veya daha yenisi gerekir.',
    nodeLink: 'Node.js’i indir',
    notFound: 'Paket bulunamıyor mu, yoksa başka bir sorun mu var?',
    guideLink: 'Köprü rehberini aç',
    waiting: 'Köprü bekleniyor. Bu sayfa kendiliğinden devam eder.',
    toolTitle: 'Bir araç seç',
    toolText: 'Polyglot, seçtiğin araçla bir deneme cümlesi çevirir.',
    noToolTitle: 'Bir aracı hazırla',
    noToolText:
      'Köprü çalışıyor, ancak araçların hiçbiri hazır değil. Bir tanesi yeterli. Sonra buraya dön, Polyglot yeniden kontrol eder.',
    useTool: '{provider} kullan',
    toolPrivacy:
      'Metnin seçtiğin araca gider, o da senin hesabınla kendi yapay zekâ hizmetine gönderir. Planının kullanımından düşer. Polyglot anahtar saklamaz.',

    // An API key
    stepProvider: 'Sağlayıcı',
    stepLanguage: 'Dil',
    stepKey: 'Anahtar',
    providerTitle: 'Bir sağlayıcı seç',
    providerText: 'Bunlardan birinde hesabın olmalı. Hangisi varsa onu seç.',
    freeTier: 'Ücretsiz kotası var',
    languageTitle: 'Hangi dilde okumak istersin?',
    languageText: 'Seçtiğin metinler bu dile çevrilir.',
    keyTitle: '{provider} anahtarını yapıştır',
    keyText: 'Bu tarayıcıda saklanır ve yalnızca sağlayıcıya gönderilir.',

    readyTitle: 'Çeviriye hazırsın',
    readyText: 'Bu cümleyi az önce {provider} çevirdi. Artık varsayılan sağlayıcın.',
    howTo: 'Herhangi bir sayfada metin seç ve beliren düğmeye tıkla ya da sağ tıkla.',
    howToShortcut: 'Herhangi bir sayfada metin seç ve beliren düğmeye tıkla, sağ tıkla veya {shortcut} tuşlarına bas.',
    finish: 'Kurulumu bitir',
  },

  // Side panel
  sidePanel: {
    title: 'Polyglot',
    tabCompose: 'Çevir',
    tabHistory: 'Geçmiş',
    composeEmpty: 'Çevirin burada görünür. Sayfalarda çevirdiklerin de buraya gelir.',
    latest: 'Son çeviri',

    searchPlaceholder: 'Geçmişte ara',
    clearSearch: 'Aramayı temizle',
    noSearchResults: '“{query}” içeren çeviri yok',
    noSearchResultsHint: 'Arama hem özgün metne hem çeviriye bakar.',
    countOne: '1 çeviri',
    countMany: '{count} çeviri',
    matchCount: '{count} / {total}',

    exportHistory: 'JSON olarak dışa aktar',
    clearHistory: 'Geçmişi temizle',
    clearConfirmTitle: 'Geçmiş temizlensin mi?',
    clearConfirmOne: '1 çeviri bu cihazdan silinecek. Bu işlem geri alınamaz.',
    clearConfirmMany: '{count} çeviri bu cihazdan silinecek. Bu işlem geri alınamaz.',
    clearConfirmAction: 'Temizle',
    deleteEntry: 'Çeviriyi sil',
    editEntry: 'Düzenleyip yeniden çevir',
    updateFailedTitle: 'Geçmiş güncellenemedi',
    updateFailedHint: 'Hiçbir şey silinmedi. Tekrar dene.',

    noHistory: 'Henüz çeviri yok',
    noHistoryHint: 'Burada veya herhangi bir sayfada yaptığın çeviriler bu listeye eklenir.',
    historyOffTitle: 'Geçmiş kapalı',
    historyOffHint: 'Yeni çeviriler yalnızca sen paneli kapatana kadar bu listede kalır.',
    privateTitle: 'Gizli pencere',
    privateHint: 'Buradaki çeviriler kaydedilmez, paneli kapatınca kaybolur.',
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
    localSecure: 'Takip yok, bize ait bir sunucu yok',
    github: 'GitHub',
    coffee: 'Kahve ısmarla',
    privacyTerms: 'Gizlilik ve koşullar',

    privacyTitle: 'Gizlilik ve koşullar',
    collectTitle: 'Hiçbir şey toplamıyoruz',
    collectText:
      'Polyglot ücretsiz ve açık kaynaklıdır. Sunucusu, hesabı ve takip sistemi yoktur; geliştiricisi metinlerini, anahtarlarını veya geçmişini hiç görmez.',
    sentTitle: 'Metnin nereye gider',
    sentText:
      'API anahtarı kullanıyorsan çevirdiğin metin tarayıcından seçtiğin sağlayıcıya gider. Bu bilgisayardaki bir aracı kullanıyorsan önce o araca gider, araç da senin hesabınla kendi yapay zekâ hizmetine gönderir. Her iki durumda da o şirketin gizlilik koşulları geçerlidir.',
    storedTitle: 'Tarayıcında ne kalır',
    storedText:
      'Ayarların, API anahtarların ve çeviri geçmişin bu tarayıcı profilinde saklanır. Tercihler sekmesinden geçmişi temizleyebilir veya kaydı kapatabilirsin. Polyglot’u kaldırmak hepsini siler.',
    keysTitle: 'API anahtarları şifrelenmez',
    keysText:
      'Tarayıcılar eklentilere gizli bilgiler için güvenli bir yer sunmaz. Tarayıcı profilini kullanabilen veya dosyalarını okuyabilen biri anahtarları da okuyabilir. Ortak bilgisayarda anahtar kaydetme ve sağlayıcında bir harcama sınırı belirle.',
    costTitle: 'Masraflar sana ait',
    costText:
      'Her çeviri, API sağlayıcındaki bakiyenden harcar veya kullandığın aracın planından düşer.',
    licenseTitle: 'Garanti verilmez',
    licenseText:
      'Polyglot, MIT lisansıyla olduğu gibi sunulur. Çeviriler hatalı olabilir; geliştirici, kullanımdan doğan masraf veya zararlardan sorumlu değildir.',
  },
};
