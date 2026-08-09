/**
 * Google Gemini API Integration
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

const PROVIDER = 'Gemini';

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
}

export async function translateWithGemini(
  text: string,
  targetLang: string,
  apiKey: string,
  model: string
): Promise<TranslationOutput> {
  debug(`${PROVIDER}: translating ${text.length} chars with ${model}`);

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;
  const prompt = buildTranslationPrompt(text, targetLang);

  try {
    const response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Passing the key in a header keeps it out of the request URL.
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt.system }] },
        contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: MAX_OUTPUT_TOKENS
        }
      })
    });

    if (!response.ok) {
      throw new Error(await readApiError(response, PROVIDER));
    }

    const data = (await response.json()) as GeminiResponse;

    if (data.promptFeedback?.blockReason) {
      throw new Error(`${PROVIDER}: request blocked (${data.promptFeedback.blockReason})`);
    }

    const candidate = data.candidates?.[0];
    const raw = (candidate?.content?.parts ?? [])
      .map((part) => part.text ?? '')
      .join('')
      .trim();

    if (!raw) {
      throw new Error(`${PROVIDER} returned an empty translation`);
    }

    return finishOutput(raw, text, prompt, candidate?.finishReason === 'MAX_TOKENS');
  } catch (error) {
    throw toProviderError(PROVIDER, error);
  }
}
