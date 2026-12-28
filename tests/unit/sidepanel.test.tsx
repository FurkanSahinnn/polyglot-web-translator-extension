import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES } from '@/shared/constants';
import type { HistoryEntry, UserPreferences } from '@/shared/types';
import { fold } from '@/sidepanel/search';
import { installPageFake, renderPage, result } from '../support/page-fake';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

let nextId = 0;
const entry = (fields: Partial<HistoryEntry> = {}): HistoryEntry => ({
  id: `entry-${++nextId}`,
  originalText: 'Hello.',
  translation: 'Merhaba.',
  sourceLang: 'auto',
  detectedSourceLang: 'en',
  targetLang: 'tr',
  provider: 'openai',
  model: 'gpt',
  timestamp: Date.now() - nextId,
  ...fields
});

async function open(
  history: HistoryEntry[] = [],
  preferences: Partial<UserPreferences> = {},
  incognito = false
) {
  const page = installPageFake({
    preferences: { ...DEFAULT_PREFERENCES, selectedModels: { gemini: 'flash' }, ...preferences },
    apiKeys: { gemini: 'key' },
    history
  });
  page.window.incognito = incognito;
  await renderPage(async () => (await import('@/sidepanel/SidePanel')).default);
  return {
    ...page,
    announce: (item: HistoryEntry, windowId = page.window.id) =>
      page.broadcast({ type: 'TRANSLATION_BROADCAST', payload: { entry: item, windowId } })
  };
}

const showHistory = () => fireEvent.click(screen.getByRole('tab', { name: 'History' }));
const cards = () => screen.queryAllByRole('article').map((card) => card.textContent ?? '');

describe('side panel: a translation on the page', () => {
  it('shows that one is running, only for this window and until it ends', async () => {
    const { broadcast, window } = await open();
    const say = (running: boolean, windowId = window.id) =>
      broadcast({
        type: 'PAGE_TRANSLATION',
        payload: { id: 'a', windowId, running, provider: 'codex-cli', targetLang: 'tr', startedAt: Date.now() }
      });
    await say(true, 99);
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
    await say(true);
    expect(document.querySelector('[aria-busy="true"]')?.textContent).toContain('Codex');
    await say(false);
    expect(document.querySelector('[aria-busy="true"]')).toBeNull();
  });
});

describe('side panel: connection to the worker', () => {
  it('names its window at once and reconnects after the worker slept', async () => {
    const { panelPorts } = await open();
    await waitFor(() => expect(panelPorts[0]?.messages).toEqual([{ windowId: 7 }]));

    vi.useFakeTimers({ now: Date.now() + 30_000 });
    panelPorts[0].port.disconnect();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(panelPorts).toHaveLength(2);
    expect(panelPorts[1].messages).toEqual([{ windowId: 7 }]);

    // Cut off again immediately: something is wrong, so it waits a little.
    panelPorts[1].port.disconnect();
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(panelPorts).toHaveLength(2);
    await act(() => vi.advanceTimersByTimeAsync(600));
    expect(panelPorts).toHaveLength(3);
  });

  it('shows translations of its own window as they arrive, and nobody else’s', async () => {
    const { announce, broadcast } = await open();
    await announce(entry({ translation: 'Başka pencere' }), 8);
    const unplaced = { entry: entry({ translation: 'Bilinmeyen' }) };
    await broadcast({ type: 'TRANSLATION_BROADCAST', payload: unplaced });
    await announce(entry({ translation: 'Benim' }));
    expect(cards()).toHaveLength(1);
    expect(cards()[0]).toContain('Benim');
    expect(cards()[0]).toContain('English → Turkish');
    showHistory();
    expect(cards()).toHaveLength(1);
    expect(document.body.textContent).not.toContain('Başka pencere');
  });
});

describe('side panel: translate tab', () => {
  it('shows its own result even if the broadcast went to another window', async () => {
    const { translations } = await open([entry({ translation: 'Eski' })]);
    fireEvent.change(screen.getByLabelText('Text to translate'), { target: { value: 'New.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Translate' }));
    await translations[0].finish(result({ translation: 'Yeni.', timestamp: Date.now() + 1 }));
    expect(cards()).toHaveLength(1);
    expect(cards()[0]).toContain('Yeni.');
  });

  it('keeps the last translation next to an error', async () => {
    const { translations } = await open([entry({ translation: 'Eski' })]);
    fireEvent.change(screen.getByLabelText('Text to translate'), { target: { value: 'New.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Translate' }));
    await translations[0].finish({ success: false, errorCode: 'timeout', provider: 'gemini' });
    expect(screen.getByRole('alert').textContent).toContain('Google Gemini took too long');
    expect(cards()[0]).toContain('Eski');
  });
});

describe('side panel: history', () => {
  it('finds text whatever its accents and capitals, in the original and the translation', async () => {
    await open([
      entry({ originalText: 'Where is Iğdır?', translation: 'A' }),
      entry({ originalText: 'B', translation: 'Kahve: CAFÉ' }),
      entry({ originalText: 'C', translation: 'D' })
    ]);
    showHistory();
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'IĞDIR' } });
    expect(cards()).toHaveLength(1);
    expect(screen.getByText('1 of 3')).toBeTruthy();
    fireEvent.change(search, { target: { value: 'cafe' } });
    expect(cards()[0]).toContain('CAFÉ');
    fireEvent.change(search, { target: { value: 'zzz' } });
    expect(screen.getByText('No translation contains “zzz”')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(cards()).toHaveLength(3);
    expect(fold('İSTANBUL')).toBe(fold('istanbul'));
  });

  it('renders dictionary and cut-off entries, and never a raw provider id', async () => {
    await open([
      entry({
        provider: 'codex-cli',
        dictionary: { isTerm: true, meanings: ['koşmak', 'işletmek'], synonyms: ['sprint'] }
      }),
      entry({ truncated: true, provider: 'gone' as HistoryEntry['provider'] })
    ]);
    showHistory();
    expect(cards()[0]).toContain('koşmak, işletmek');
    expect(cards()[0]).toContain('Codex');
    expect(cards()[1]).toContain('incomplete');
    expect(cards()[1]).toContain('Unknown provider');
  });

  it('deletes one entry and moves the focus to the next', async () => {
    const { data } = await open([
      entry({ translation: 'Bir' }),
      entry({ translation: 'İki' }),
      entry({ translation: 'Üç' })
    ]);
    showHistory();
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete translation' })[1]);
    await waitFor(() => expect(cards()).toHaveLength(2));
    expect((data.history as HistoryEntry[]).map(({ translation }) => translation)).toEqual([
      'Bir',
      'Üç'
    ]);
    expect(document.activeElement).toBe(
      screen.getAllByRole('button', { name: 'Delete translation' })[1]
    );
  });

  it('keeps the entries and says so when deleting fails', async () => {
    const { chrome } = await open([entry()]);
    showHistory();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    chrome.storage.local.set.mockImplementation((_items, callback) => {
      chrome.runtime.lastError = { message: 'disk full' };
      callback?.();
      chrome.runtime.lastError = undefined;
    });
    fireEvent.click(screen.getByRole('button', { name: 'Delete translation' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Couldn’t update the history');
    expect(cards()).toHaveLength(1);
  });

  it('clears everything only after asking', async () => {
    const { data } = await open([entry(), entry()]);
    showHistory();
    fireEvent.click(screen.getByRole('button', { name: 'Clear history' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByText(/^2 translations will be deleted/)).toBeTruthy();
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    expect(data.history).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Clear history' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Clear' }));
    expect(await screen.findByText('No translations yet')).toBeTruthy();
    expect(data.history).toEqual([]);
  });

  it('loads an entry back into the form', async () => {
    await open([entry({ originalText: 'Edit me.' })]);
    showHistory();
    fireEvent.click(screen.getByRole('button', { name: 'Edit and translate again' }));
    const field = screen.getByLabelText<HTMLTextAreaElement>('Text to translate');
    expect(field.value).toBe('Edit me.');
    await waitFor(() => expect(document.activeElement).toBe(field));
    expect(screen.getByRole('tab', { name: 'Translate' }).getAttribute('aria-selected')).toBe(
      'true'
    );
  });

  it('exports what is in the list as JSON', async () => {
    await open([entry({ translation: 'Dışa' })]);
    showHistory();
    let blob: Blob | undefined;
    URL.createObjectURL = vi.fn((given: Blob) => {
      blob = given;
      return 'blob:x';
    }) as typeof URL.createObjectURL;
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Export as JSON' }));
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsText(blob!);
    });
    expect(JSON.parse(text)).toMatchObject([{ translation: 'Dışa' }]);
  });

  it('says that history is off, and still lists what arrives', async () => {
    const { announce } = await open([], { saveHistory: false });
    showHistory();
    expect(screen.getByText('History is off')).toBeTruthy();
    expect(screen.queryByText('No translations yet')).toBeNull();
    await announce(entry({ translation: 'Geçici' }));
    expect(screen.getByText('History is off')).toBeTruthy();
    expect(cards()[0]).toContain('Geçici');
    fireEvent.click(screen.getByRole('button', { name: 'Delete translation' }));
    await waitFor(() => expect(cards()).toHaveLength(0));
  });

  it('explains private windows', async () => {
    await open([], {}, true);
    showHistory();
    expect(screen.getByText('Private window')).toBeTruthy();
  });

  it('does not bring back an entry that was deleted in another window', async () => {
    const { announce, chrome } = await open();
    const item = entry({ translation: 'Silinen' });
    const change = (oldValue: HistoryEntry[], newValue: HistoryEntry[]) =>
      act(() => void chrome.storage.onChanged.emit({ history: { oldValue, newValue } }, 'local'));
    await announce(item);
    change([], [item]);
    showHistory();
    expect(cards()).toHaveLength(1);
    change([item], []);
    expect(cards()).toHaveLength(0);
  });

  it('reports copying, and failing to copy', async () => {
    await open([entry({ translation: 'Kopya' })]);
    showHistory();
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    fireEvent.click(screen.getByRole('button', { name: 'Copy translation' }));
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith('Kopya');
    writeText.mockRejectedValue(new Error('denied'));
    fireEvent.click(screen.getByRole('button', { name: 'Copied' }));
    expect(await screen.findByRole('button', { name: 'Couldn’t copy' })).toBeTruthy();
  });
});

describe('side panel: tabs', () => {
  it('moves between tabs with the arrow keys', async () => {
    await open([entry()]);
    const [translate, history] = screen.getAllByRole('tab');
    translate.focus();
    fireEvent.keyDown(translate, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(history);
    expect(history.getAttribute('aria-selected')).toBe('true');
    expect(translate.tabIndex).toBe(-1);
    expect(screen.getByRole('tabpanel').id).toBe(history.getAttribute('aria-controls'));
    fireEvent.keyDown(history, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(translate);
  });
});
