import { describe, expect, it, vi } from 'vitest';
import type { ApiProviderType } from '@/shared/types';
import { fetchModelsFor } from '@/options/model-catalog';
import { autoCandidates, recommendModel } from '@/options/model-ranking';

const items = (ids: string[]) => ids.map((id) => ({ value: id, label: id }));
const best = (provider: ApiProviderType, ids: string[]) => recommendModel(provider, items(ids));
const shortlist = (provider: ApiProviderType, ids: string[], preferred?: string) =>
  autoCandidates(provider, items(ids), preferred).map((model) => model.value);

describe('recommended model', () => {
  it('is OpenAI’s newest small one', () => {
    expect(best('openai', ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-5', 'gpt-5-mini'])).toBe('gpt-5-mini');
    expect(best('openai', ['gpt-4o-mini', 'gpt-5.4-mini', 'gpt-6-luna', 'gpt-6.1-sol'])).toBe(
      'gpt-6-luna'
    );
    expect(best('openai', ['gpt-5.9-mini', 'gpt-5.10-mini'])).toBe('gpt-5.10-mini');
  });

  it('is the undated name rather than a snapshot of it', () => {
    expect(best('openai', ['gpt-5-mini-2025-08-07', 'gpt-5-mini'])).toBe('gpt-5-mini');
    expect(best('openai', ['gpt-4o-mini-2024-07-18', 'gpt-5-mini'])).toBe('gpt-5-mini');
  });

  it('is the newest Haiku, whatever the date in its name', () => {
    expect(best('claude', ['claude-3-haiku-20240307', 'claude-3-5-haiku-20241022'])).toBe(
      'claude-3-5-haiku-20241022'
    );
    expect(best('claude', ['claude-opus-5-6', 'claude-haiku-4-5-20251001', 'claude-haiku-5-5'])).toBe(
      'claude-haiku-5-5'
    );
  });

  it('avoids previews while a stable model exists', () => {
    expect(best('gemini', ['gemini-3-flash-preview', 'gemini-2.5-flash', 'gemini-2.0-flash'])).toBe(
      'gemini-2.5-flash'
    );
  });
});

describe('models to try', () => {
  it('start with the current one and include another tier', () => {
    const ids = ['gpt-6-luna', 'gpt-5.4-mini', 'gpt-5-mini', 'gpt-4o-mini', 'gpt-6-sol'];
    expect(shortlist('openai', ids, 'gpt-5-mini')).toEqual([
      'gpt-5-mini',
      'gpt-6-luna',
      'gpt-5.4-mini',
      'gpt-6-sol'
    ]);
  });
});

describe('model list', () => {
  const serve = (ids: string[], init?: ResponseInit) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ data: ids.map((id) => ({ id })) }), init))
    );

  it('leaves out what chat completions cannot run', async () => {
    serve([
      'gpt-5-pro',
      'gpt-5.5-pro-2026-01-01',
      'gpt-5.3-codex',
      'gpt-5.1-codex-mini',
      'gpt-4o-realtime-preview',
      'gpt-image-1',
      'gpt-3.5-turbo-instruct',
      'gpt-4o-search-preview',
      'text-embedding-3-small',
      'gpt-6-sol',
      'gpt-6-luna'
    ]);
    const models = await fetchModelsFor('openai', 'key');
    expect(models.map((model) => model.value)).toEqual(['gpt-6-luna', 'gpt-6-sol']);
  });

  it('fails with a code the page can explain', async () => {
    serve([], { status: 429 });
    await expect(fetchModelsFor('openai', 'key')).rejects.toMatchObject({ code: 'rate-limited' });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(fetchModelsFor('openai', 'key')).rejects.toMatchObject({ code: 'network' });
  });
});
