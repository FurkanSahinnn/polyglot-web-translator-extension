/**
 * API key validation.
 *
 * Each provider is checked against a read-only endpoint rather than by sending
 * a real completion. That matters for two reasons: the check costs the user
 * nothing, and it does not need a model id — previously a saved key with no
 * model selected produced a "model required" API error that was reported to the
 * user as an invalid key.
 */

import type { ValidationResult } from '@/shared/types';
import { errorMessage } from '@/shared/logger';
import { fetchWithTimeout, readApiError } from './shared';
import { OPENROUTER_HEADERS } from './openrouter-headers';

// A key check is a single small GET; anything slower than this is a stall the
// user should hear about rather than watch a spinner for.
const VALIDATE_TIMEOUT_MS = 12000;

async function probe(
  provider: string,
  url: string,
  headers: Record<string, string>
): Promise<ValidationResult> {
  try {
    const response = await fetchWithTimeout(url, { method: 'GET', headers }, VALIDATE_TIMEOUT_MS);

    if (!response.ok) {
      return { valid: false, error: await readApiError(response, provider) };
    }

    return { valid: true };
  } catch (error) {
    return { valid: false, error: errorMessage(error, 'Network error') };
  }
}

export function validateGeminiKey(apiKey: string): Promise<ValidationResult> {
  return probe('Gemini', 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
    'x-goog-api-key': apiKey
  });
}

export function validateOpenAIKey(apiKey: string): Promise<ValidationResult> {
  return probe('OpenAI', 'https://api.openai.com/v1/models', {
    Authorization: `Bearer ${apiKey}`
  });
}

export function validateClaudeKey(apiKey: string): Promise<ValidationResult> {
  return probe('Claude', 'https://api.anthropic.com/v1/models?limit=1', {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true'
  });
}

export function validateOpenRouterKey(apiKey: string): Promise<ValidationResult> {
  // /key echoes the credit limits for the supplied key and 401s on a bad one.
  return probe('OpenRouter', 'https://openrouter.ai/api/v1/key', {
    Authorization: `Bearer ${apiKey}`,
    ...OPENROUTER_HEADERS
  });
}
