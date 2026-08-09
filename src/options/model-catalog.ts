/**
 * Fetches and normalises the model catalogue for each provider.
 *
 * These run in the options page rather than the worker because the page is a
 * privileged extension context too, and keeping them here means the catalogue
 * refresh cannot stall a translation.
 */

import { errorMessage } from '@/shared/logger';
import type {
  AnthropicModelResponse,
  DynamicModelItem,
  GeminiModelResponse,
  OpenAIModelResponse,
  OpenRouterModelResponse,
  ProviderType
} from '@/shared/types';

const FETCH_TIMEOUT_MS = 20000;

/** Model families worth surfacing first in a very long list. */
const PREFERRED_ORDER = [
  'gpt-5',
  'gpt-4.1',
  'gpt-4o',
  'gpt-4',
  'claude-opus',
  'claude-sonnet',
  'claude-haiku',
  'claude-3',
  'gemini-2',
  'gemini-1.5',
  'llama-4',
  'llama-3'
];

/** Anything that cannot hold a text conversation. */
const NON_CHAT_PATTERNS = [
  'embedding',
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

async function getJson<T>(url: string, headers: Record<string, string> = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    const response = await fetch(url, { headers, signal: controller.signal });

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const body = (await response.json()) as { error?: { message?: string } | string };
        const message = typeof body.error === 'string' ? body.error : body.error?.message;
        if (message) detail = message;
      } catch {
        /* keep the status code */
      }
      throw new Error(detail);
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Request timed out');
    }
    throw new Error(errorMessage(error, 'Could not load models'));
  } finally {
    clearTimeout(timeout);
  }
}

function isNonChatModel(...values: string[]): boolean {
  const haystack = values.join(' ').toLowerCase();
  return NON_CHAT_PATTERNS.some((pattern) => haystack.includes(pattern));
}

/** Preferred families first (in listed order), then everything alphabetically. */
function sortByPreference(models: DynamicModelItem[]): DynamicModelItem[] {
  const rank = (value: string) => {
    const id = value.toLowerCase();
    const index = PREFERRED_ORDER.findIndex((prefix) => id.includes(prefix));
    return index === -1 ? PREFERRED_ORDER.length : index;
  };

  return [...models].sort((a, b) => {
    const delta = rank(a.value) - rank(b.value);
    return delta !== 0 ? delta : a.label.localeCompare(b.label);
  });
}

async function fetchGeminiModels(apiKey: string): Promise<DynamicModelItem[]> {
  const data = await getJson<GeminiModelResponse>(
    'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
    { 'x-goog-api-key': apiKey }
  );

  const models = (data.models ?? [])
    .filter((model) => model.supportedGenerationMethods?.includes('generateContent'))
    .map((model) => ({
      value: model.name.replace('models/', ''),
      label: model.displayName || model.name.replace('models/', '')
    }))
    .filter((model) => !isNonChatModel(model.value, model.label));

  return sortByPreference(models);
}

async function fetchOpenAIModels(apiKey: string): Promise<DynamicModelItem[]> {
  const data = await getJson<OpenAIModelResponse>('https://api.openai.com/v1/models', {
    Authorization: `Bearer ${apiKey}`
  });

  const models = (data.data ?? [])
    .filter((model) => model.id.toLowerCase().startsWith('gpt'))
    .filter((model) => !isNonChatModel(model.id))
    .filter((model) => !model.id.toLowerCase().includes('instruct'))
    .map((model) => ({ value: model.id, label: model.id }));

  return sortByPreference(models);
}

async function fetchAnthropicModels(apiKey: string): Promise<DynamicModelItem[]> {
  const data = await getJson<AnthropicModelResponse>('https://api.anthropic.com/v1/models?limit=100', {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    'anthropic-dangerous-direct-browser-access': 'true'
  });

  const models = (data.data ?? []).map((model) => ({
    value: model.id,
    label: model.display_name || model.id
  }));

  return sortByPreference(models);
}

async function fetchOpenRouterModels(): Promise<DynamicModelItem[]> {
  const data = await getJson<OpenRouterModelResponse>('https://openrouter.ai/api/v1/models');

  const models = (data.data ?? [])
    .filter((model) => {
      if (isNonChatModel(model.id, model.name ?? '')) return false;
      const modality = model.architecture?.modality?.toLowerCase() ?? '';
      // "text+image->text" is fine; "text->image" is not.
      return !modality.includes('->image') && !modality.includes('->audio');
    })
    .map((model) => ({ value: model.id, label: model.name || model.id }));

  return sortByPreference(models);
}

/**
 * What to pick automatically, most preferred first.
 *
 * Translation is a short, high-volume task, so the small fast tier is the right
 * default on every provider — it is cheaper and quicker, and the quality
 * difference on a sentence of prose is negligible.
 */
const MODEL_PREFERENCES: Record<ProviderType, RegExp[]> = {
  gemini: [/^gemini-[\d.]+-flash$/, /flash-lite$/, /flash/, /^gemini-[\d.]+-pro$/],
  openai: [/^gpt-4o-mini$/, /^gpt-4\.1-mini$/, /-mini$/, /^gpt-4o$/, /^gpt-4\.1$/],
  claude: [/haiku/, /sonnet/, /opus/],
  openrouter: [
    /^google\/gemini-[\d.]+-flash$/,
    /^openai\/gpt-4o-mini$/,
    /^anthropic\/claude-.*haiku/,
    /flash/,
    /-mini$/
  ]
};

/** Names that signal a model may change or vanish without notice. */
const UNSTABLE_MODEL = /(preview|experimental|-exp\b|-exp-|:free|nightly|alpha|beta)/i;

/** How far down the preference list a model sits; unlisted families come last. */
function tierOf(provider: ProviderType, value: string): number {
  const patterns = MODEL_PREFERENCES[provider] ?? [];
  const id = value.toLowerCase();
  const index = patterns.findIndex((pattern) => pattern.test(id));
  return index === -1 ? patterns.length : index;
}

/** A trailing YYYYMMDD build stamp, as Anthropic pins its releases. */
const DATE_STAMP = /^20\d{6}$/;

/**
 * The generation numbers buried in a model id, most significant first.
 *
 * Providers version in the name (`gemini-2.5-flash`, `claude-haiku-4-5-20251001`)
 * and the catalogue arrives sorted by label, so without this an old generation
 * wins its tier on alphabetical order alone — which is how `gemini-2.0-flash`
 * used to get picked ahead of `gemini-2.5-flash`.
 *
 * Date stamps are held back as a final tiebreak. Compared positionally they
 * would swamp the version beside them: `claude-3-haiku-20240307` has its date
 * where `claude-3-5-haiku-20241022` has its minor `5`, so the older model would
 * win on 20240307 > 5.
 */
function versionOf(id: string): { parts: number[]; stamp: number } {
  const numbers = id.match(/\d+(?:\.\d+)?/g) ?? [];
  const parts: number[] = [];
  let stamp = 0;

  for (const token of numbers) {
    if (DATE_STAMP.test(token)) stamp = Math.max(stamp, Number(token));
    else parts.push(Number(token));
  }

  return { parts, stamp };
}

/** Newest first. A missing component counts as older than any present one. */
function byNewest(a: string, b: string): number {
  const left = versionOf(a);
  const right = versionOf(b);

  for (let index = 0; index < Math.max(left.parts.length, right.parts.length); index += 1) {
    const delta = (right.parts[index] ?? -1) - (left.parts[index] ?? -1);
    if (delta !== 0) return delta;
  }

  return right.stamp - left.stamp;
}

/**
 * Every usable model, best first: preference tier, then newest generation.
 *
 * Preview and experimental builds drop out while any stable model exists — they
 * are exactly the ones that get retired underneath a working setup.
 */
export function rankModels(
  provider: ProviderType,
  models: DynamicModelItem[]
): DynamicModelItem[] {
  const stable = models.filter((model) => !UNSTABLE_MODEL.test(model.value));
  const pool = stable.length > 0 ? stable : models;

  return [...pool].sort((a, b) => {
    const byTier = tierOf(provider, a.value) - tierOf(provider, b.value);
    if (byTier !== 0) return byTier;
    const byVersion = byNewest(a.value, b.value);
    if (byVersion !== 0) return byVersion;
    return a.value.localeCompare(b.value);
  });
}

/** Choose a sensible model without asking the user. */
export function recommendModel(provider: ProviderType, models: DynamicModelItem[]): string {
  return rankModels(provider, models)[0]?.value ?? '';
}

/** How many models the setup flow may probe before it gives up. */
const MAX_AUTO_TRIES = 4;

/**
 * Two per tier keeps one starved family — a flash generation with no free quota,
 * say — from using up every attempt before a different tier is reached.
 */
const MAX_PER_TIER = 2;

/**
 * The shortlist to probe, best first.
 *
 * A single recommendation is not enough: the top pick can be retired, absent
 * from the account's plan, or capped at zero free requests, and the user has no
 * way to know which. Walking a short list turns all three into a working setup.
 */
export function autoCandidates(
  provider: ProviderType,
  models: DynamicModelItem[],
  preferred?: string
): DynamicModelItem[] {
  const picked: DynamicModelItem[] = [];

  // A model the user already had keeps its place at the front.
  const head = preferred ? models.find((model) => model.value === preferred) : undefined;
  if (head) picked.push(head);

  const perTier = new Map<number, number>();
  for (const model of rankModels(provider, models)) {
    if (picked.length >= MAX_AUTO_TRIES) break;
    if (picked.some((chosen) => chosen.value === model.value)) continue;

    const tier = tierOf(provider, model.value);
    const used = perTier.get(tier) ?? 0;
    if (used >= MAX_PER_TIER) continue;

    perTier.set(tier, used + 1);
    picked.push(model);
  }

  return picked;
}

/**
 * Load the catalogue for one provider. OpenRouter's list is public; the others
 * need the user's key.
 */
export function fetchModelsFor(provider: ProviderType, apiKey: string): Promise<DynamicModelItem[]> {
  switch (provider) {
    case 'gemini':
      return fetchGeminiModels(apiKey);
    case 'openai':
      return fetchOpenAIModels(apiKey);
    case 'claude':
      return fetchAnthropicModels(apiKey);
    case 'openrouter':
      return fetchOpenRouterModels();
    default:
      return Promise.resolve([]);
  }
}
