/**
 * User-facing wording for every `TranslationErrorCode`.
 *
 * `{provider}` is the provider's display name and `{command}` the terminal
 * command that fixes the problem, where there is one.
 */

import type { TranslationErrorCode } from '../types';

export interface ErrorText {
  title: string;
  hint: string;
}

/** The one button worth offering next to the message. */
export type ErrorAction = 'retry' | 'settings' | 'none';

export const errorsEn: Record<TranslationErrorCode, ErrorText> = {
  'empty-text': { title: 'Nothing to translate', hint: 'Select or type some text first.' },
  'too-long': {
    title: 'That text is too long',
    hint: 'Translate up to 10,000 characters at a time.'
  },
  'no-api-key': { title: '{provider} has no API key', hint: 'Add one in Settings.' },
  auth: {
    title: '{provider} rejected the API key',
    hint: 'Check the key in Settings, or create a new one.'
  },
  forbidden: {
    title: '{provider} didn’t allow this request',
    hint: 'Your key, plan or region may not have access. The details say more.'
  },
  'no-credit': {
    title: 'Your {provider} account is out of credit',
    hint: 'Add credit in your {provider} account, or switch to another provider.'
  },
  'too-many-requests': {
    title: 'Too many requests in one minute',
    hint: 'Wait a minute, then try again.'
  },
  'no-model': { title: 'No model chosen for {provider}', hint: 'Pick one in Settings.' },
  'model-unavailable': {
    title: 'This model isn’t available',
    hint: 'It may have been retired or isn’t part of your plan. Pick another one in Settings.'
  },
  'rate-limited': {
    title: '{provider} usage limit reached',
    hint: 'Wait a little, or switch to another provider.'
  },
  network: { title: 'Couldn’t reach {provider}', hint: 'Check your internet connection.' },
  timeout: { title: '{provider} took too long', hint: 'Try again, or translate a shorter text.' },
  refused: {
    title: '{provider} declined this text',
    hint: 'Another model or provider may accept it.'
  },
  'provider-error': { title: '{provider} returned an error', hint: 'Try again in a moment.' },
  cancelled: { title: 'Translation cancelled', hint: '' },
  'bridge-permission': {
    title: 'Local tools aren’t set up yet',
    hint: 'Allow the connection to your computer in Settings.'
  },
  'bridge-missing': {
    title: 'The local bridge isn’t installed',
    hint: 'Settings shows the one command that installs it.'
  },
  'bridge-outdated': {
    title: 'The local bridge needs an update',
    hint: 'Run the install command from Settings again.'
  },
  'bridge-error': {
    title: 'The local bridge stopped working',
    hint: 'Try again. If it keeps happening, run “npx polyglot-bridge doctor”.'
  },
  'cli-missing': {
    title: '{provider} wasn’t found on this computer',
    hint: 'Install it, then check again in Settings.'
  },
  'cli-signed-out': {
    title: '{provider} isn’t signed in',
    hint: 'Run “{command}” in a terminal, then try again.'
  },
  'cli-outdated': {
    title: '{provider} is too old',
    hint: 'Update it, then check again in Settings.'
  },
  'cli-unsafe': {
    title: '{provider} couldn’t be started safely',
    hint: 'Its tools couldn’t be switched off, so the text was not sent. Updating it may help.'
  },
  unknown: { title: 'Translation failed', hint: 'Try again, or reload the page.' }
};

export const errorsTr: Record<TranslationErrorCode, ErrorText> = {
  'empty-text': { title: 'Çevrilecek bir şey yok', hint: 'Önce bir metin seç veya yaz.' },
  'too-long': { title: 'Metin çok uzun', hint: 'Tek seferde en fazla 10.000 karakter çevrilebilir.' },
  'no-api-key': { title: '{provider} için API anahtarı yok', hint: 'Ayarlardan ekleyebilirsin.' },
  auth: {
    title: '{provider} API anahtarını reddetti',
    hint: 'Ayarlardan anahtarı kontrol et veya yeni bir tane oluştur.'
  },
  forbidden: {
    title: '{provider} bu isteğe izin vermedi',
    hint: 'Anahtarının, planının veya bölgenin erişimi olmayabilir. Ayrıntılarda daha fazla bilgi var.'
  },
  'no-credit': {
    title: '{provider} hesabında kredi kalmadı',
    hint: '{provider} hesabına kredi ekle veya başka bir sağlayıcıya geç.'
  },
  'too-many-requests': {
    title: 'Bir dakikada çok fazla istek gönderildi',
    hint: 'Bir dakika bekle, sonra tekrar dene.'
  },
  'no-model': { title: '{provider} için model seçilmedi', hint: 'Ayarlardan bir model seç.' },
  'model-unavailable': {
    title: 'Bu model kullanılamıyor',
    hint: 'Kaldırılmış veya planına dahil olmayabilir. Ayarlardan başka bir model seç.'
  },
  'rate-limited': {
    title: '{provider} kullanım sınırına ulaşıldı',
    hint: 'Biraz bekle veya başka bir sağlayıcıya geç.'
  },
  network: { title: '{provider} hizmetine ulaşılamadı', hint: 'İnternet bağlantını kontrol et.' },
  timeout: {
    title: '{provider} zamanında yanıt vermedi',
    hint: 'Tekrar dene veya daha kısa bir metin çevir.'
  },
  refused: {
    title: '{provider} bu metni çevirmeyi reddetti',
    hint: 'Başka bir model veya sağlayıcı kabul edebilir.'
  },
  'provider-error': { title: '{provider} hata döndürdü', hint: 'Birazdan tekrar dene.' },
  cancelled: { title: 'Çeviri iptal edildi', hint: '' },
  'bridge-permission': {
    title: 'Yerel araçlar henüz kurulmadı',
    hint: 'Ayarlardan bilgisayarınla bağlantıya izin ver.'
  },
  'bridge-missing': {
    title: 'Yerel köprü kurulu değil',
    hint: 'Kurulum için gereken tek komut Ayarlar’da yazıyor.'
  },
  'bridge-outdated': {
    title: 'Yerel köprünün güncellenmesi gerekiyor',
    hint: 'Ayarlar’daki kurulum komutunu yeniden çalıştır.'
  },
  'bridge-error': {
    title: 'Yerel köprü çalışmayı durdurdu',
    hint: 'Tekrar dene. Sorun sürerse “npx polyglot-bridge doctor” komutunu çalıştır.'
  },
  'cli-missing': {
    title: '{provider} bu bilgisayarda bulunamadı',
    hint: 'Kurduktan sonra Ayarlar’dan yeniden kontrol et.'
  },
  'cli-signed-out': {
    title: '{provider} oturumu açık değil',
    hint: 'Terminalde “{command}” komutunu çalıştır, sonra tekrar dene.'
  },
  'cli-outdated': {
    title: '{provider} sürümü çok eski',
    hint: 'Güncelledikten sonra Ayarlar’dan yeniden kontrol et.'
  },
  'cli-unsafe': {
    title: '{provider} güvenli biçimde başlatılamadı',
    hint: 'Araçları kapatılamadığı için metin gönderilmedi. Güncellemek sorunu çözebilir.'
  },
  unknown: { title: 'Çeviri başarısız oldu', hint: 'Tekrar dene veya sayfayı yenile.' }
};

const RETRYABLE: ReadonlySet<TranslationErrorCode> = new Set([
  'rate-limited',
  'too-many-requests',
  'network',
  'timeout',
  'provider-error',
  'bridge-error',
  'cli-signed-out',
  'cancelled',
  'unknown'
]);

const NO_ACTION: ReadonlySet<TranslationErrorCode> = new Set(['empty-text', 'too-long']);

export function errorAction(code: TranslationErrorCode): ErrorAction {
  if (NO_ACTION.has(code)) return 'none';
  return RETRYABLE.has(code) ? 'retry' : 'settings';
}
