import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_PREFERENCES } from '@/shared/constants';
import type { LocalStatusSnapshot, UserPreferences } from '@/shared/types';
import { installPageFake, renderPage, result } from '../support/page-fake';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const GEMINI = { apiKeys: { gemini: 'key' }, selectedModels: { gemini: 'flash' } };

const show = () => renderPage(async () => (await import('@/popup/Popup')).default);

async function open({
  preferences = {},
  apiKeys = {},
  localStatus
}: {
  preferences?: Partial<UserPreferences>;
  apiKeys?: Record<string, string>;
  localStatus?: LocalStatusSnapshot;
} = {}) {
  const page = installPageFake({
    preferences: { ...DEFAULT_PREFERENCES, ...preferences },
    apiKeys,
    ...(localStatus && { localStatus })
  });
  await show();
  return page;
}

const openReady = () =>
  open({ apiKeys: GEMINI.apiKeys, preferences: { selectedModels: GEMINI.selectedModels } });

const field = () => screen.getByLabelText<HTMLTextAreaElement>('Text to translate');
const submit = (text: string) => {
  fireEvent.change(field(), { target: { value: text } });
  fireEvent.keyDown(field(), { key: 'Enter', ctrlKey: true });
};
const status = (engines: LocalStatusSnapshot['engines']): LocalStatusSnapshot => ({
  bridge: 'ready',
  engines,
  checkedAt: Date.now()
});

describe('popup: what can translate', () => {
  it('offers both ways to get started when nothing is set up', async () => {
    const { chrome } = await open();
    expect(screen.queryByLabelText('Text to translate')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Connect a tool' }));
    expect(chrome.tabs.create).toHaveBeenCalledWith({
      url: expect.stringMatching(/src\/options\/index\.html#local$/)
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add a key' }));
    expect(chrome.runtime.openOptionsPage).toHaveBeenCalledOnce();
  });

  it('groups the providers and says why some cannot be picked', async () => {
    await open({
      apiKeys: { ...GEMINI.apiKeys, openai: 'key' },
      preferences: { selectedModels: GEMINI.selectedModels },
      localStatus: status({
        'claude-cli': { state: 'ready' },
        'codex-cli': { state: 'signed-out' }
      })
    });
    const option = (name: string) => screen.getByRole<HTMLOptionElement>('option', { name });

    const local = within(screen.getByRole('group', { name: 'On this computer' }));
    expect(local.getAllByRole('option')).toHaveLength(3);
    expect(option('Claude Code').disabled).toBe(false);
    expect(option('Codex (signed out)').disabled).toBe(true);
    expect(option('OpenCode (not installed)').disabled).toBe(true);
    expect(option('OpenAI (no model)').disabled).toBe(true);
    expect(option('Anthropic Claude (no key)').disabled).toBe(true);
  });

  it('never disables the button without saying why', async () => {
    const { chrome } = await open({ apiKeys: GEMINI.apiKeys });
    const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Translate' });
    expect(button.disabled).toBe(true);
    const reason = document.getElementById(button.getAttribute('aria-describedby')!);
    expect(reason?.textContent).toContain('No model chosen for Google Gemini');
    fireEvent.click(within(reason!).getByRole('button', { name: 'Open Settings' }));
    expect(chrome.runtime.openOptionsPage).toHaveBeenCalledOnce();
  });

  it('asks for the local status only when it matters, and lets the user ask again', async () => {
    const ready = await openReady();
    expect(ready.sent('GET_LOCAL_STATUS')).toEqual([]);
    cleanup();

    const { sent } = await open({
      preferences: { defaultProvider: 'codex-cli' },
      localStatus: status({ 'codex-cli': { state: 'signed-out' } })
    });
    fireEvent.click(await screen.findByRole('button', { name: 'Check again' }));
    expect(sent('GET_LOCAL_STATUS')).toEqual([{ refresh: false }, { refresh: true }]);
  });

  it('writes only the changed field when a picker is used', async () => {
    const { data } = await openReady();
    // Changed elsewhere, without this page having heard of it.
    (data.preferences as UserPreferences).displayMode = 'both';
    fireEvent.change(screen.getByLabelText('Translate into'), { target: { value: 'fa' } });
    await waitFor(() =>
      expect(data.preferences).toMatchObject({ defaultTargetLang: 'fa', displayMode: 'both' })
    );
  });
});

describe('popup: translating', () => {
  it('streams the text and then shows the result in its own language', async () => {
    const { translations } = await openReady();
    submit(' Hello there. ');
    expect(translations[0].payload).toEqual({
      text: 'Hello there.',
      provider: 'gemini',
      targetLang: 'en'
    });
    await translations[0].progress('Mer');
    expect(screen.getByText('Mer').getAttribute('lang')).toBe('en');
    await translations[0].finish(result({ translation: 'Merhaba.' }));

    const card = within(screen.getByRole('article'));
    expect(card.getByText('Merhaba.').getAttribute('dir')).toBe('auto');
    expect(card.getByText(/Google Gemini/)).toBeTruthy();
    expect(document.querySelector('p[role=status]')?.textContent).toBe('Merhaba.');
  });

  it('shows the elapsed time after three seconds', async () => {
    await openReady();
    vi.useFakeTimers();
    submit('Hello there.');
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.queryByText(/\d s$/)).toBeNull();
    act(() => void vi.advanceTimersByTime(2000));
    expect(screen.getByText('4 s')).toBeTruthy();
  });

  it('cancels without an error and keeps the text and the focus', async () => {
    const { translations } = await openReady();
    submit('Hello there.');
    const button = screen.getByRole('button', { name: 'Cancel' });
    button.focus();
    fireEvent.click(button);
    await waitFor(() => expect(translations[0].cancelled()).toBe(true));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(field().value).toBe('Hello there.');
    expect(document.activeElement?.textContent).toContain('Translate');
  });

  it('lets the newest request win', async () => {
    const { translations } = await openReady();
    submit('First.');
    submit('Second.');
    await waitFor(() => expect(translations[0].cancelled()).toBe(true));
    await translations[1].finish(result({ translation: 'İkinci.' }));
    expect(screen.getByRole('article').textContent).toContain('İkinci.');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('cancels when the popup closes', async () => {
    const { translations } = await openReady();
    submit('Hello there.');
    cleanup();
    await waitFor(() => expect(translations[0].cancelled()).toBe(true));
  });

  it('explains a failure, keeps the technical part folded, and retries', async () => {
    const { translations } = await openReady();
    submit('Hello there.');
    await translations[0].finish({
      success: false,
      provider: 'gemini',
      errorCode: 'network',
      error: 'TypeError: Failed to fetch'
    });
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Couldn’t reach Google Gemini');
    expect(alert.querySelector('details')?.open).toBe(false);
    expect(alert.querySelector('details')?.textContent).toContain('Failed to fetch');

    fireEvent.click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(translations).toHaveLength(2);
    expect(document.activeElement).toBe(field());
  });

  it('sends the user to the right part of Settings for a local problem, and clears it once fixed', async () => {
    const { chrome, translations, data } = await open({
      preferences: { defaultProvider: 'claude-cli' },
      localStatus: status({ 'claude-cli': { state: 'ready' } })
    });
    submit('Hello there.');
    data.localStatus = status({ 'claude-cli': { state: 'not-installed' } });
    chrome.storage.onChanged.emit({ localStatus: { newValue: data.localStatus } }, 'local');
    await translations[0].finish({
      success: false,
      provider: 'claude-cli',
      errorCode: 'cli-missing'
    });

    fireEvent.click(
      within(screen.getByRole('alert')).getByRole('button', { name: 'Open Settings' })
    );
    expect(chrome.tabs.create).toHaveBeenCalledWith({ url: expect.stringMatching(/#local$/) });

    act(() => {
      const fixed = status({ 'claude-cli': { state: 'ready' } });
      chrome.storage.onChanged.emit({ localStatus: { newValue: fixed } }, 'local');
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('refuses text over the limit instead of cutting it', async () => {
    const { translations } = await openReady();
    submit('x'.repeat(10_001));
    expect(translations).toHaveLength(0);
    expect(field().value).toHaveLength(10_001);
    const reason = document.getElementById(field().getAttribute('aria-describedby')!);
    expect(reason?.textContent).toContain('10,001 / 10,000');
  });
});

describe('popup: around the form', () => {
  it('keeps typed text for the session, except in private windows', async () => {
    const page = await openReady();
    fireEvent.change(field(), { target: { value: 'half a thou' } });
    cleanup();
    await show();
    await waitFor(() => expect(field().value).toBe('half a thou'));
    expect(JSON.stringify(page.data)).not.toContain('half a thou');
    cleanup();

    page.window.incognito = true;
    await show();
    await waitFor(() => expect(field().value).toBe(''));
    fireEvent.change(field(), { target: { value: 'secret' } });
    expect(JSON.stringify(page.session)).not.toContain('secret');
  });

  it('shows the assigned shortcut, and nothing when there is none', async () => {
    const { chrome } = await openReady();
    expect(screen.queryByText(/Select text on a page/)).toBeNull();
    cleanup();

    chrome.commands.getAll.mockImplementation((callback: (commands: unknown[]) => void) =>
      callback([{ name: 'translate-selection', shortcut: 'Alt+Shift+Y' }])
    );
    await show();
    expect((await screen.findByText('Alt+Shift+Y')).tagName).toBe('KBD');
  });

  it('asks for the side panel within the click, and says so when it stays closed', async () => {
    const { sent } = await openReady();
    fireEvent.click(await screen.findByRole('button', { name: 'History and side panel' }));
    expect(sent('OPEN_SIDE_PANEL')).toEqual([{ windowId: 7 }]);
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Couldn’t open the side panel'
    );
  });

  it('speaks Turkish and tells the browser so', async () => {
    await open({
      apiKeys: GEMINI.apiKeys,
      preferences: { selectedModels: GEMINI.selectedModels, language: 'tr' }
    });
    expect(screen.getByRole('button', { name: 'Çevir' })).toBeTruthy();
    expect(document.documentElement.lang).toBe('tr');
  });
});
