# Privacy and terms

[Türkçe](#gizlilik)

Polyglot Web Translator is free and open source. It has no server, no account, no analytics and no tracking.
Its developer never receives your texts, keys, settings or history.

## What leaves your browser

Only what you ask Polyglot to translate, and only when you ask:

- **With an API key**, the text goes from your browser directly to the provider you chose: Google, OpenAI,
  Anthropic or OpenRouter. The key is sent along to identify you. Polyglot also uses it to list the
  available models and to translate a short test sentence.
- **With a tool on this computer**, the text goes to Claude Code, Codex or OpenCode through a small program
  called the bridge. The tool sends it to its own AI service under your account. Polyglot never sees your
  password and does not read the tool's credentials.

That company's terms and privacy policy apply to the text. Do not translate anything you would not give to
it. Some free models may use what you send for training.

To show its button, Polyglot runs on the web pages you visit and notices when you select text. The selection
stays in your browser until you start a translation.

## What is stored on your computer

- **In your browser profile:** settings, API keys, the results of key and tool checks, and your last 100
  translations. You can delete the history or stop saving it in the settings. Translations from private
  windows are never saved. Nothing is synchronised. Removing the extension deletes all of it.
- **By the bridge, if you install it:** its program files, your bridge settings, and a small log with events
  and error messages but no texts or translations. `polyglot-bridge uninstall` removes them.

**API keys are not encrypted**, because browsers give extensions no safe place for secrets. Someone who can
use your browser profile or read your files could read the keys. Do not save them on a shared computer, and
set a spending limit with your provider.

## Permissions

| Permission | Why |
|---|---|
| Access to web pages | To show the button and the card where you select text |
| Access to the four providers' addresses | To send your text to the one you chose |
| Storage | For the settings, keys and history described above |
| Context menu, notifications, side panel | For the right-click entry, a message when a page cannot be translated, and the panel |
| Active tab, scripting | To make the menu and the shortcut work on pages that were open before you installed Polyglot |
| Communicate with programs on this computer | Only for local tools, and only after you allow it. You can take it back in the settings |

## Costs and responsibility

Every translation uses credit with your API provider or counts toward the plan of the tool you use. These
costs are yours, and so is checking that your subscription's terms allow this use. Polyglot is not affiliated
with Anthropic, OpenAI, OpenCode, Google or OpenRouter.

Translations can be wrong. Do not rely on them for legal, medical or other important matters. The software is
provided as is, without warranty, under the [MIT License](LICENSE).

Questions? [Open an issue](https://github.com/FurkanSahinnn/polyglot-web-translator-extension/issues).

*Last updated: December 2026*

---

# Gizlilik

Polyglot Web Translator ücretsiz ve açık kaynaklıdır. Sunucusu, hesabı, analiz veya izleme sistemi yoktur.
Geliştiricisi metinlerinizi, anahtarlarınızı, ayarlarınızı ve geçmişinizi hiçbir zaman almaz.

## Tarayıcınızdan ne çıkar

Yalnızca çevrilmesini istediğiniz metin, yalnızca siz istediğinizde:

- **API anahtarıyla** metin, tarayıcınızdan doğrudan seçtiğiniz sağlayıcıya gider: Google, OpenAI, Anthropic
  veya OpenRouter. Sizi tanıtmak için anahtar da gönderilir. Polyglot anahtarı ayrıca modelleri listelemek ve
  kısa bir deneme cümlesi çevirmek için kullanır.
- **Bu bilgisayardaki bir araçla** metin, köprü adlı küçük bir program üzerinden Claude Code, Codex veya
  OpenCode'a gider. Araç da onu sizin hesabınızla kendi yapay zekâ hizmetine gönderir. Polyglot parolanızı
  görmez, aracın oturum bilgilerini okumaz.

Metin için o şirketin koşulları ve gizlilik politikası geçerlidir. Ona vermek istemeyeceğiniz bir şeyi
çevirmeyin. Bazı ücretsiz modeller gönderdiklerinizi eğitim için kullanabilir.

Polyglot, düğmesini gösterebilmek için ziyaret ettiğiniz sayfalarda çalışır ve metin seçtiğinizi fark eder.
Seçtiğiniz metin, siz çeviriyi başlatana kadar tarayıcınızda kalır.

## Bilgisayarınızda ne saklanır

- **Tarayıcı profilinizde:** ayarlar, API anahtarları, anahtar ve araç kontrollerinin sonuçları ve son 100
  çeviriniz. Geçmişi ayarlardan silebilir veya kapatabilirsiniz. Gizli pencerelerdeki çeviriler hiçbir zaman
  kaydedilmez. Hiçbir şey eşitlenmez. Eklentiyi kaldırınca hepsi silinir.
- **Kurduysanız köprü tarafından:** program dosyaları, köprü ayarlarınız ve olaylarla hata iletilerini içeren
  küçük bir günlük. Günlükte metin veya çeviri bulunmaz. `polyglot-bridge uninstall` bunları kaldırır.

**API anahtarları şifrelenmez**, çünkü tarayıcılar eklentilere gizli bilgiler için güvenli bir yer sunmaz.
Tarayıcı profilinizi kullanabilen veya dosyalarınızı okuyabilen biri anahtarları da okuyabilir. Anahtarları
ortak bir bilgisayarda saklamayın ve sağlayıcınızda harcama sınırı koyun.

## İzinler

| İzin | Neden |
|---|---|
| Web sayfalarına erişim | Metin seçtiğiniz yerde düğmeyi ve kartı göstermek için |
| Dört sağlayıcının adreslerine erişim | Metni seçtiğiniz sağlayıcıya göndermek için |
| Depolama | Yukarıdaki ayarlar, anahtarlar ve geçmiş için |
| Sağ tık menüsü, bildirimler, yan panel | Menüdeki seçenek, çevrilemeyen sayfalardaki ileti ve panel için |
| Etkin sekme, betik çalıştırma | Menü ve kısayol, Polyglot'u kurmadan önce açılmış sayfalarda da çalışsın diye |
| Bu bilgisayardaki programlarla iletişim | Yalnızca yerel araçlar için ve yalnızca siz izin verince. Ayarlardan geri alabilirsiniz |

## Maliyet ve sorumluluk

Her çeviri, API sağlayıcınızdaki bakiyenizi veya kullandığınız aracın plan hakkını harcar. Bu maliyetler size
aittir. Aboneliğinizin koşullarının bu kullanıma izin verdiğini kontrol etmek de size düşer. Polyglot'un
Anthropic, OpenAI, OpenCode, Google veya OpenRouter ile bağlantısı yoktur.

Çeviriler yanlış olabilir. Hukuki, tıbbi veya başka önemli konularda onlara güvenmeyin. Yazılım, [MIT
Lisansı](LICENSE) altında, olduğu gibi ve garantisiz sunulur.

Sorularınız için [bir kayıt açın](https://github.com/FurkanSahinnn/polyglot-web-translator-extension/issues).

*Son güncelleme: Aralık 2026*
