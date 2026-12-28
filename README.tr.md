# Polyglot Web Translator

Seçtiğiniz metni, zaten kullandığınız bir yapay zekâ hizmetiyle çeviren tarayıcı eklentisi. Chrome ve
Edge 116 veya üstü ile Firefox 142 veya üstü için hazırlanmıştır.

[English](README.md) · [Gizlilik](PRIVACY.md#gizlilik) · [Bana bir kahve ısmarla](https://buymeacoffee.com/furkansahinnn)

## İki çeviri yolu

| | Bu bilgisayardaki bir araç | API anahtarı |
|---|---|---|
| Neyle | Claude Code, Codex, OpenCode | Google Gemini, OpenAI, Anthropic, OpenRouter |
| Ne gerekir | Oturum açılmış araç ve Node.js 18 veya üstü | Sağlayıcıdan alınmış bir anahtar |
| Maliyeti | Araçta kullandığınız hesabın kullanım hakkı | Sağlayıcıdaki bakiyeniz; Gemini ve OpenRouter'ın ücretsiz kotası var |

İkisini birden kurup istediğiniz an birinden diğerine geçebilirsiniz.

## Eklentiyi kurun

Eklenti henüz mağazalarda olmadığı için kendiniz derlemeniz gerekiyor. Git ve Node.js 20 veya üstü yeterli.

```sh
git clone https://github.com/FurkanSahinnn/polyglot-web-translator-extension.git
cd polyglot-web-translator-extension
npm ci
npm run build:all
```

- **Chrome, Edge:** `chrome://extensions` veya `edge://extensions` sayfasını açın, Geliştirici modunu
  etkinleştirin, **Paketlenmemiş öğe yükle** seçeneğiyle `dist` klasörünü seçin.
- **Firefox:** `about:debugging#/runtime/this-firefox` sayfasını açın, geçici eklenti yükleme düğmesine
  basın ve `dist-firefox/manifest.json` dosyasını seçin. Firefox kapanınca eklenti kaldırılır.

Ayarlar kendiliğinden açılır ve aşağıdaki iki kurulumdan birinde size yol gösterir.

### Bu bilgisayardaki bir araçla

1. Araçlardan birini kurun ve terminalde oturum açın:

   | Araç | Kurulum | Oturum açma |
   |---|---|---|
   | Claude Code | `npm install -g @anthropic-ai/claude-code` | `claude auth login` |
   | Codex | `npm install -g @openai/codex` | `codex login` |
   | OpenCode | `npm install -g opencode-ai` | `opencode auth login` |

2. Polyglot ayarlarında **Bu bilgisayardaki bir aracı kullan** seçeneğini seçin ve bağlantıya izin verin.
3. Polyglot, tarayıcıyı araçlarınıza bağlayan küçük bir program olan *köprüyü* kuran bir komut gösterir.
   **Köprü henüz npm'de yayımlanmadı.** Şimdilik komuttaki `npx polyglot-bridge@latest` yerine aşağıdakini
   yazın ve komutu klonladığınız klasörde çalıştırın:

   ```sh
   node bridge/bin/polyglot-bridge.js install --extension-id <komuttaki kimlik>
   ```

   Firefox'ta seçeneğin adı `--firefox-id`.
4. Ayarlar köprüyü fark eder ve araçlarınızı listeler. Birini seçin; Polyglot onunla bir deneme cümlesi
   çevirir.

### API anahtarıyla

**API anahtarı kullan** seçeneğini seçin, sağlayıcıyı belirleyin ve anahtarı yapıştırın. Polyglot anahtarı kontrol
eder, hızlı bir model seçer ve bir deneme cümlesi çevirir. Modeli ayarlardan kendiniz de seçebilirsiniz.

## Kullanım

- **Sayfada:** Metni seçip beliren düğmeye tıklayın, sağ tık menüsünü kullanın veya
  <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>Y</kbd> tuşlarına basın. Çeviri sayfadaki bir kartta, yan panelde
  veya ikisinde birden görünür.
- **Kendi metniniz:** Açılır pencereye veya yan panele yazın ya da yapıştırın.
- **Tek kelimeler:** Anlamları, okunuşu ve eş anlamlıları gösteren bir sözlük kartı açılır.
- **Geçmiş:** Yan panel son 100 çeviriyi saklar. Arama yapabilir, dışa aktarabilir veya geçmişi
  kapatabilirsiniz. Gizli pencereler hiçbir zaman kaydedilmez.

## Gizlilik ve güvenlik

- Polyglot'un sunucusu, hesabı ve izleme sistemi yoktur.
- Çevirdiğiniz metin, seçtiğiniz sağlayıcıya veya araca gider; o şirketin koşulları geçerlidir.
- **API anahtarları şifrelenmeden** tarayıcı profilinizde saklanır. Dosyalarınızı okuyabilen biri
  anahtarları da okuyabilir. Ortak bilgisayarlarda kullanmayın ve sağlayıcıda harcama sınırı koyun.
- Yerel araçlarda Polyglot parolanızı görmez ve anahtar saklamaz. Oturumu araçta kendiniz açarsınız.

**Yerel araçlar kendi hesabınızı kullanır ve planınızın sınırlarından düşer.** Polyglot'un Anthropic,
OpenAI veya OpenCode ile bağlantısı yoktur. Aboneliğinizin bu kullanıma izin verip vermediğini
koşullarından kontrol etmek size düşer.

## Çalışmıyorsa

- **Ayarlar köprüyü bulamıyorsa** kurulum komutunu yeniden çalıştırın. Eklentiyi başka bir klasörden
  yüklerseniz kimliği değişir.
- **Köprü veya araçla ilgili diğer sorunlarda** `node bridge/bin/polyglot-bridge.js doctor` neyin yanlış
  olduğunu ve nasıl düzeleceğini söyler.
- **Sayfada hiçbir şey olmuyorsa** sayfayı yenileyin. Tarayıcılar kendi sayfalarında ve mağazalarda
  eklentilerin çalışmasına izin vermez.
- **Köprüyü kaldırmak için** `node bridge/bin/polyglot-bridge.js uninstall` komutunu çalıştırın.

Hata bulursanız [bildirin](https://github.com/FurkanSahinnn/polyglot-web-translator-extension/issues).
Köprünün ayrıntıları [bridge/README.md](bridge/README.md), geliştirme bilgileri
[CONTRIBUTING.md](CONTRIBUTING.md) dosyasında (İngilizce).

## Lisans

[MIT](LICENSE)
