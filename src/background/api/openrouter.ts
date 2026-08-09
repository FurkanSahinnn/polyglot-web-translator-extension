/**
 * OpenRouter API Integration
 */

import { debug } from '@/shared/logger';
import {
  MAX_OUTPUT_TOKENS,
  buildTranslationPrompt,
  fetchWithTimeout,
  finishOutput,
  readApiError,
  toProviderError,
  type TranslationOutput
} from './shared';
import { OPENROUTER_HEADERS } from './openrouter-headers';

const PROVIDER = 'OpenRouter';

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
  error?: { message?: string };
}

export async function translateWithOpenRouter(
  text: string,
  targetLang: string,
  apiKey: string,
  model: string
): Promise<TranslationOutput> {
  debug(`${PROVIDER}: translating ${text.length} chars with ${model}`);

  const prompt = buildTranslationPrompt(text, targetLang);

  try {
    const response = await fetchWithTimeout('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        ...OPENROUTER_HEADERS
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user }
        ],
        temperature: 0.3,
        max_tokens: MAX_OUTPUT_TOKENS
      })
    });

    if (!response.ok) {
      throw new Error(await readApiError(response, PROVIDER));
    }

    const data = (await response.json()) as ChatCompletionResponse;

    // OpenRouter can answer 200 with an error envelope when an upstream
    // provider rejects the request.
    if (data.error?.message) {
      throw new Error(`${PROVIDER}: ${data.error.message}`);
    }

    const choice = data.choices?.[0];
    const raw = choice?.message?.content?.trim();

    if (!raw) {
      throw new Error(`${PROVIDER} returned an empty translation`);
    }

    return finishOutput(raw, text, prompt, choice?.finish_reason === 'length');
  } catch (error) {
    throw toProviderError(PROVIDER, error);
  }
}
