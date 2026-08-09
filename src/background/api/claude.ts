/**
 * Anthropic Claude API Integration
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

const PROVIDER = 'Claude';

interface MessagesResponse {
  content?: Array<{ type?: string; text?: string }>;
  stop_reason?: string;
}

export async function translateWithClaude(
  text: string,
  targetLang: string,
  apiKey: string,
  model: string
): Promise<TranslationOutput> {
  debug(`${PROVIDER}: translating ${text.length} chars with ${model}`);

  const prompt = buildTranslationPrompt(text, targetLang);

  try {
    const response = await fetchWithTimeout('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        // Required for direct calls from a browser context.
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model,
        max_tokens: MAX_OUTPUT_TOKENS,
        temperature: 0.3,
        system: prompt.system,
        messages: [{ role: 'user', content: prompt.user }]
      })
    });

    if (!response.ok) {
      throw new Error(await readApiError(response, PROVIDER));
    }

    const data = (await response.json()) as MessagesResponse;
    const raw = (data.content ?? [])
      .filter((block) => block.type === undefined || block.type === 'text')
      .map((block) => block.text ?? '')
      .join('')
      .trim();

    if (!raw) {
      throw new Error(`${PROVIDER} returned an empty translation`);
    }

    return finishOutput(raw, text, prompt, data.stop_reason === 'max_tokens');
  } catch (error) {
    throw toProviderError(PROVIDER, error);
  }
}
