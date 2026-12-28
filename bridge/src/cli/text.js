/** What the installer says. `{name}` is filled in by `say`. */

const en = {
  help: `polyglot-bridge {version}
Lets the Polyglot browser extension translate with the Claude Code, Codex or
OpenCode installed on this computer.

Usage
  polyglot-bridge install --extension-id <id>   Chrome, Edge, Brave, Vivaldi, Chromium
  polyglot-bridge install --firefox-id <id>     Firefox
  polyglot-bridge doctor                        Check everything and suggest fixes
  polyglot-bridge config                        Show settings
  polyglot-bridge config set <key> <value>      Change a setting
  polyglot-bridge config unset <key>            Back to automatic
  polyglot-bridge uninstall                     Remove everything this command added

The install options can be repeated. IDs from earlier installs are kept.
The extension shows the exact command to copy in its settings.

Settings
  claude.path, codex.path, opencode.path   Where a tool is, if it is not found
  claude.home, codex.home                  CLAUDE_CONFIG_DIR and CODEX_HOME
  proxy                                    Proxy for the tools, e.g. http://host:8080`,
  installed: 'The bridge is installed.',
  installedFor: 'Registered for: {browsers}',
  installedIn: 'Files: {dir}',
  nextStep: 'Go back to the extension and press "Check again". No restart is needed.',
  toolsFound: 'Tools on this computer',
  found: 'found at {path}',
  notFound: 'not found. Install it with: {command}',
  needOne: 'Install at least one of these tools to translate with it.',
  uninstalled: 'The bridge has been removed.',
  nothingToRemove: 'The bridge was not installed.',
  keptFiles: 'Left in place, because this command did not create it: {files}',
  browserFailed: '{browser}: could not be changed. {reason}',
  skippedForeign: 'Not changed, because it belongs to another program: {file}',
  needId: 'Tell me which extension to allow. The extension shows the full command in its settings, for example:\n  polyglot-bridge install --extension-id abcdefghijklmnopabcdefghijklmnop',
  badChromiumId: '"{id}" is not an extension ID. It has 32 letters from a to p.',
  badFirefoxId: '"{id}" is not a Firefox add-on ID. It looks like name@example.com or {00000000-0000-0000-0000-000000000000}.',
  needValue: '{option} needs a value.',
  unknownOption: 'Unknown option: {option}',
  unknownCommand: 'Unknown command: {command}. Try: polyglot-bridge --help',
  noRoot: 'Run this without sudo. The bridge is installed for your own user account.',
  badNode: 'Node.js {version} is too old. Version 18 or newer is needed.',
  configKeys: 'Settings are: {keys}',
  configSaved: '{key} = {value}',
  configUnset: '{key} is automatic again.',
  configEmpty: 'Everything is automatic.',
  configRestart: 'It takes effect the next time the extension connects. To make it happen now, press "Check again" in its settings.',
  badPath: 'There is no program that can be started at {path}',
  badDir: 'There is no folder at {path}',
  badProxy: 'A proxy looks like http://host:port',
  sectionBridge: 'Bridge',
  sectionBrowsers: 'Browsers',
  sectionTools: 'Tools',
  node: 'Node.js {version}',
  notInstalled: 'Not installed. Copy the install command from the extension settings.',
  launcherOk: 'Starts and answers (version {version})',
  launcherBad: 'Does not start: {reason}. Run the install command again.',
  otherVersion: 'Version {installed} is installed, this is {current}. Run the install command again to update.',
  allowed: 'Allowed extensions: {ids}',
  registered: '{browser}: registered',
  broken: '{browser}: the registration is missing or damaged. Run the install command again.',
  noTool: 'Nothing is ready to translate yet. Fix one of the tools above.',
  allGood: 'Everything is ready.',
  stateReady: 'ready',
  stateMissing: 'not installed. Run: {command}',
  stateSignedOut: 'not signed in. Run: {command}',
  stateOutdated: 'too old. Run: {command}',
  stateError: 'does not work: {reason}',
  snapNote: 'Browsers installed as a Snap or Flatpak are sealed off from programs like this one and may not reach the bridge.'
};

/** @type {typeof en} */
const tr = {
  help: `polyglot-bridge {version}
Polyglot tarayıcı eklentisinin, bu bilgisayarda kurulu Claude Code, Codex ya da
OpenCode ile çeviri yapmasını sağlar.

Kullanım
  polyglot-bridge install --extension-id <id>   Chrome, Edge, Brave, Vivaldi, Chromium
  polyglot-bridge install --firefox-id <id>     Firefox
  polyglot-bridge doctor                        Her şeyi denetler, çözüm önerir
  polyglot-bridge config                        Ayarları gösterir
  polyglot-bridge config set <anahtar> <değer>  Bir ayarı değiştirir
  polyglot-bridge config unset <anahtar>        Otomatiğe döner
  polyglot-bridge uninstall                     Bu komutun eklediği her şeyi siler

Kurulum seçenekleri yinelenebilir. Önceki kurulumların kimlikleri korunur.
Eklenti, kopyalanacak tam komutu ayarlarında gösterir.

Ayarlar
  claude.path, codex.path, opencode.path   Bulunamayan bir aracın yeri
  claude.home, codex.home                  CLAUDE_CONFIG_DIR ve CODEX_HOME
  proxy                                    Araçlar için vekil sunucu, ör. http://host:8080`,
  installed: 'Köprü kuruldu.',
  installedFor: 'Kaydedildiği tarayıcılar: {browsers}',
  installedIn: 'Dosyalar: {dir}',
  nextStep: 'Eklentiye dönüp "Yeniden denetle"ye bas. Tarayıcıyı yeniden başlatman gerekmez.',
  toolsFound: 'Bu bilgisayardaki araçlar',
  found: 'bulundu: {path}',
  notFound: 'bulunamadı. Kurmak için: {command}',
  needOne: 'Çeviri için bu araçlardan en az birini kur.',
  uninstalled: 'Köprü kaldırıldı.',
  nothingToRemove: 'Köprü zaten kurulu değildi.',
  keptFiles: 'Bu komut oluşturmadığı için yerinde bırakıldı: {files}',
  browserFailed: '{browser}: değiştirilemedi. {reason}',
  skippedForeign: 'Başka bir programa ait olduğu için değiştirilmedi: {file}',
  needId: 'Hangi eklentiye izin verileceğini belirt. Eklenti tam komutu ayarlarında gösterir, örneğin:\n  polyglot-bridge install --extension-id abcdefghijklmnopabcdefghijklmnop',
  badChromiumId: '"{id}" bir eklenti kimliği değil. Kimlik, a ile p arasında 32 harften oluşur.',
  badFirefoxId: '"{id}" bir Firefox eklenti kimliği değil. Kimlik ad@example.com ya da {00000000-0000-0000-0000-000000000000} biçimindedir.',
  needValue: '{option} bir değer ister.',
  unknownOption: 'Bilinmeyen seçenek: {option}',
  unknownCommand: 'Bilinmeyen komut: {command}. Yardım için: polyglot-bridge --help',
  noRoot: 'Bunu sudo olmadan çalıştır. Köprü yalnız senin kullanıcı hesabına kurulur.',
  badNode: 'Node.js {version} çok eski. 18 ya da daha yeni bir sürüm gerekli.',
  configKeys: 'Ayarlar: {keys}',
  configSaved: '{key} = {value}',
  configUnset: '{key} yeniden otomatik.',
  configEmpty: 'Her şey otomatik.',
  configRestart: 'Eklenti bir sonraki bağlanışında geçerli olur. Hemen uygulamak için eklenti ayarlarında "Yeniden denetle"ye bas.',
  badPath: 'Burada çalıştırılabilecek bir program yok: {path}',
  badDir: 'Böyle bir klasör yok: {path}',
  badProxy: 'Vekil sunucu http://host:port biçiminde olmalı',
  sectionBridge: 'Köprü',
  sectionBrowsers: 'Tarayıcılar',
  sectionTools: 'Araçlar',
  node: 'Node.js {version}',
  notInstalled: 'Kurulu değil. Kurulum komutunu eklentinin ayarlarından kopyala.',
  launcherOk: 'Çalışıyor ve yanıt veriyor (sürüm {version})',
  launcherBad: 'Başlamıyor: {reason}. Kurulum komutunu yeniden çalıştır.',
  otherVersion: 'Kurulu sürüm {installed}, bu sürüm {current}. Güncellemek için kurulum komutunu yeniden çalıştır.',
  allowed: 'İzin verilen eklentiler: {ids}',
  registered: '{browser}: kayıtlı',
  broken: '{browser}: kayıt eksik ya da bozuk. Kurulum komutunu yeniden çalıştır.',
  noTool: 'Henüz çeviriye hazır bir araç yok. Yukarıdaki araçlardan birini düzelt.',
  allGood: 'Her şey hazır.',
  stateReady: 'hazır',
  stateMissing: 'kurulu değil. Çalıştır: {command}',
  stateSignedOut: 'oturum açılmamış. Çalıştır: {command}',
  stateOutdated: 'çok eski. Çalıştır: {command}',
  stateError: 'çalışmıyor: {reason}',
  snapNote: 'Snap ya da Flatpak olarak kurulan tarayıcılar bu tür programlardan yalıtılmıştır ve köprüye ulaşamayabilir.'
};

/** @typedef {keyof typeof en} TextKey */
/** @typedef {(key: TextKey, values?: Record<string, string>) => string} Say */

/** @param {Record<string, string | undefined>} env @returns {Say} */
export function createSay(env, systemLocale = Intl.DateTimeFormat().resolvedOptions().locale) {
  const locale = env.LC_ALL || env.LC_MESSAGES || env.LANG || systemLocale;
  const table = /^tr\b/i.test(locale.replace('_', '-')) ? tr : en;
  return (key, values = {}) =>
    table[key].replace(/\{(\w+)\}/g, (whole, name) => (name in values ? values[name] : whole));
}

export const tables = { en, tr };
