/**
 * API key checks.
 *
 * Each one is a read-only request, so it costs nothing and needs no model. Only a
 * failure coded `auth` says anything about the key; being offline or rate limited
 * must not be shown as a rejected key.
 */

import type { ApiProviderType, ValidationResult } from '@/shared/types';
import { toFailure } from '../failure';
import { CLAUDE_HEADERS } from './claude';
import { getOk } from './http';
import { OPENROUTER_HEADERS } from './openrouter';

/** One small GET; anything slower is a stall worth reporting. */
const VALIDATE_TIMEOUT_MS = 12_000;

const CHECKS: Record<
  ApiProviderType,
  { label: string; url: string; headers: (apiKey: string) => Record<string, string> }
> = {
  gemini: {
    label: 'Gemini',
    url: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
    headers: (apiKey) => ({ 'x-goog-api-key': apiKey })
  },
  openai: {
    label: 'OpenAI',
    url: 'https://api.openai.com/v1/models',
    headers: (apiKey) => ({ Authorization: `Bearer ${apiKey}` })
  },
  claude: {
    label: 'Claude',
    url: 'https://api.anthropic.com/v1/models?limit=1',
    headers: (apiKey) => ({ 'x-api-key': apiKey, ...CLAUDE_HEADERS })
  },
  openrouter: {
    label: 'OpenRouter',
    // Describes the key it is called with; the model list would accept any key.
    url: 'https://openrouter.ai/api/v1/key',
    headers: (apiKey) => ({ Authorization: `Bearer ${apiKey}`, ...OPENROUTER_HEADERS })
  }
};

/**
 * Keys are plain printable ASCII. Anything else is a paste accident, and `fetch`
 * would refuse the header with the same TypeError it uses for being offline.
 */
export function isWellFormedKey(apiKey: string): boolean {
  return /^[\x21-\x7e]{16,400}$/.test(apiKey);
}

export async function validateApiKey(
  provider: ApiProviderType,
  apiKey: string
): Promise<ValidationResult> {
  if (!apiKey) return { valid: false, errorCode: 'no-api-key', error: 'No key was given.' };
  if (!isWellFormedKey(apiKey)) {
    return { valid: false, errorCode: 'auth', error: 'This does not look like an API key.' };
  }

  const check = CHECKS[provider];
  try {
    await getOk(check.label, check.url, check.headers(apiKey), VALIDATE_TIMEOUT_MS);
    return { valid: true };
  } catch (error) {
    const failure = toFailure(error);
    return { valid: false, errorCode: failure.code, error: failure.message };
  }
}
