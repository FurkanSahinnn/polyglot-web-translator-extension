/**
 * OpenAI API Integration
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

const PROVIDER = 'OpenAI';

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
}

export async function translateWithOpenAI(
  text: string,
  targetLang: string,
  apiKey: string,
  model: string
): Promise<TranslationOutput> {
  debug(`${PROVIDER}: translating ${text.length} chars with ${model}`);

  const prompt = buildTranslationPrompt(text, targetLang);

  // GPT-5 and the o-series reject `max_tokens` and only accept the default
  // temperature; earlier chat models do not know `max_completion_tokens`.
  const isReasoningFamily = /^(gpt-5|o\d)/i.test(model);
  const limits = isReasoningFamily
    ? { max_completion_tokens: MAX_OUTPUT_TOKENS }
    : { max_tokens: MAX_OUTPUT_TOKENS, temperature: 0.3 };

  try {
    const response = await fetchWithTimeout('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user }
        ],
        ...limits
      })
    });

    if (!response.ok) {
      throw new Error(await readApiError(response, PROVIDER));
    }

    const data = (await response.json()) as ChatCompletionResponse;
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
