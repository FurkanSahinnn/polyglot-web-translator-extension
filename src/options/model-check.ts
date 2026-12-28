/** One tiny real translation through a provider, as proof that it works. */

import { runtime } from '@/shared/browser-api';
import { errorMessage } from '@/shared/logger';
import { readPreferences } from '@/shared/store';
import type { ModelCheckResult, ProviderCheck, ProviderType } from '@/shared/types';
import type { Problem } from './problem';

/**
 * How long a passing check is trusted. A week costs one tiny request per provider
 * per week, and still notices that a model was retired.
 */
const CHECK_TTL_MS = 7 * 24 * 60 * 60_000;

export function isFresh(check: ProviderCheck | undefined): boolean {
  return check?.checkedAt !== undefined && Date.now() - check.checkedAt < CHECK_TTL_MS;
}

/**
 * The language the test sentence is translated into. It is English itself, so for
 * someone who reads English it goes into another language: a sentence that comes
 * back unchanged proves nothing.
 */
export const sampleLanguage = (targetLang: string) => (targetLang === 'en' ? 'es' : targetLang);

export type ModelVerdict = { ok: true; sample?: string } | { ok: false; problem: Problem };

/** Never rejects. */
export async function checkModel(
  provider: ProviderType,
  model: string,
  apiKey?: string
): Promise<ModelVerdict> {
  try {
    const { defaultTargetLang } = await readPreferences();
    const result = await runtime.sendMessage<ModelCheckResult | undefined>({
      type: 'VALIDATE_MODEL',
      payload: { provider, model, apiKey, targetLang: sampleLanguage(defaultTargetLang) }
    });
    if (result?.ok) return { ok: true, sample: result.sample };
    return {
      ok: false,
      problem: { code: result?.errorCode ?? 'unknown', detail: result?.error }
    };
  } catch (error) {
    return { ok: false, problem: { code: 'unknown', detail: errorMessage(error) } };
  }
}
