import { describe, expect, it, vi } from 'vitest';
import { installChromeFake } from '../support/chrome-fake';
import type { HistoryEntry } from '@/shared/types';

async function loadStore(initial: Record<string, unknown> = {}) {
  vi.resetModules();
  const { data } = installChromeFake(initial);
  return { store: await import('@/shared/store'), data };
}

const entry = (id: string): HistoryEntry => ({
  id,
  originalText: id,
  translation: id,
  sourceLang: 'auto',
  targetLang: 'tr',
  provider: 'gemini',
  model: 'm',
  timestamp: 0
});

describe('store', () => {
  it('keeps the chosen model when an unrelated setting changes', async () => {
    const { store } = await loadStore();
    await store.patchPreferences({ selectedModels: { gemini: 'gemini-2.5-flash' } });
    await store.patchPreferences({ theme: 'dark' });
    await store.patchPreferences({ selectedModels: { openai: 'gpt-x' } });

    const preferences = await store.readPreferences();
    expect(preferences.theme).toBe('dark');
    expect(preferences.selectedModels).toEqual({ gemini: 'gemini-2.5-flash', openai: 'gpt-x' });
  });

  it('keeps every entry when translations finish at the same time', async () => {
    const { store } = await loadStore();
    await Promise.all(Array.from({ length: 8 }, (_, i) => store.appendHistory(entry(`e${i}`))));
    expect(await store.readHistory()).toHaveLength(8);
  });

  it('upgrades preferences saved by version 1', async () => {
    const { store } = await loadStore({
      preferences: { defaultProvider: 'removed', autoDetectLanguage: true, theme: 'light' }
    });
    const preferences = await store.readPreferences();
    expect(preferences).toMatchObject({ defaultProvider: 'gemini', theme: 'light', saveHistory: true });
    expect(preferences).not.toHaveProperty('autoDetectLanguage');
  });

  it('removes a key when it is cleared', async () => {
    const { store, data } = await loadStore({ apiKeys: { gemini: 'a', openai: 'b' } });
    await store.setApiKey('gemini', '  ');
    expect(data.apiKeys).toEqual({ openai: 'b' });
  });
});
