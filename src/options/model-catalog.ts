/**
 * Fetches and normalises the model list of each API provider.
 *
 * This runs in the page rather than in the worker: extension pages have the same
 * access, and a slow list cannot get in the way of a translation.
 */

import { errorMessage } from '@/shared/logger';
import type {
  AnthropicModelResponse,
  ApiProviderType,
  DynamicModelItem,
  GeminiModelResponse,
  OpenAIModelResponse,
  OpenRouterModelResponse,
  TranslationErrorCode
} from '@/shared/types';
import { ProblemError } from './problem';
import { sortForDisplay } from './model-ranking';

const FETCH_TIMEOUT_MS = 20_000;

/** Anything that cannot hold a text conversation. */
const NON_CHAT_PATTERNS = [
  'embed',
  'tts',
  'whisper',
  'audio',
  'speech',
  'diffusion',
  'flux',
  'dall-e',
  'image',
  'realtime',
  'aqa',
  'moderation',
  'rerank',
  'transcribe'
];

/**
 * OpenAI models that exist but do not answer on chat completions, which is what we
 * call, plus variants built for something other than text like ours.
 */
const OPENAI_UNSUITED = /instruct|-pro\b|codex|deep-research|search|computer-use|cyber|healthcare/;

function codeForStatus(status: number): TranslationErrorCode {
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'rate-limited';
  return 'provider-error';
}

async function getJson<T>(url: string, headers: Record<string, string> = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, { headers, signal: controller.signal });
    if (!response.ok) {
      throw new ProblemError(codeForStatus(response.status), `Model list: HTTP ${response.status}`);
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ProblemError) throw error;
    if (controller.signal.aborted) {
      throw new ProblemError('timeout', 'The model list took too long.');
    }
    throw new ProblemError('network', errorMessage(error));
  } finally {
    clearTimeout(timeout);
  }
}

function isChatModel(...names: string[]): boolean {
  const haystack = names.join(' ').toLowerCase();
  return !NON_CHAT_PATTERNS.some((pattern) => haystack.includes(pattern));
}

async function fetchGeminiModels(apiKey: string): Promise<DynamicModelItem[]> {
  const data = await getJson<GeminiModelResponse>(
    'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
    { 'x-goog-api-key': apiKey }
  );
  return (data.models ?? [])
    .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
    .map((model) => {
      const value = model.name.replace('models/', '');
      return { value, label: model.displayName || value };
    })
    .filter((model) => isChatModel(model.value, model.label));
}

async function fetchOpenAIModels(apiKey: string): Promise<DynamicModelItem[]> {
  const data = await getJson<OpenAIModelResponse>('https://api.openai.com/v1/models', {
    Authorization: `Bearer ${apiKey}`
  });
  return (data.data ?? [])
    .map(({ id }) => ({ value: id, label: id }))
    .filter(({ value }) => /^gpt/i.test(value) && isChatModel(value))
    .filter(({ value }) => !OPENAI_UNSUITED.test(value.toLowerCase()));
}

async function fetchAnthropicModels(apiKey: string): Promise<DynamicModelItem[]> {
  const data = await getJson<AnthropicModelResponse>(
    'https://api.anthropic.com/v1/models?limit=100',
    {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    }
  );
  return (data.data ?? []).map((model) => ({
    value: model.id,
    label: model.display_name || model.id
  }));
}

async function fetchOpenRouterModels(): Promise<DynamicModelItem[]> {
  const data = await getJson<OpenRouterModelResponse>('https://openrouter.ai/api/v1/models');
  return (data.data ?? [])
    .filter((model) => {
      const modality = model.architecture?.modality?.toLowerCase() ?? '';
      // "text+image->text" is fine; "text->image" is not.
      return (
        isChatModel(model.id, model.name ?? '') &&
        !modality.includes('->image') &&
        !modality.includes('->audio')
      );
    })
    .map((model) => ({ value: model.id, label: model.name || model.id }));
}

const FETCHERS: Record<ApiProviderType, (apiKey: string) => Promise<DynamicModelItem[]>> = {
  gemini: fetchGeminiModels,
  openai: fetchOpenAIModels,
  claude: fetchAnthropicModels,
  openrouter: fetchOpenRouterModels
};

/** Rejects with a ProblemError. */
export async function fetchModelsFor(
  provider: ApiProviderType,
  apiKey: string
): Promise<DynamicModelItem[]> {
  return sortForDisplay(provider, await FETCHERS[provider](apiKey));
}
