import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MODEL_PROBE_TEXT } from '@/shared/constants';
import type { LocalStatusSnapshot, UserPreferences } from '@/shared/types';
import { installChromeFake } from '../support/chrome-fake';

type Fake = ReturnType<typeof installChromeFake>;

const status = (snapshot: Partial<LocalStatusSnapshot>): LocalStatusSnapshot => ({
  bridge: 'ready',
  engines: {},
  checkedAt: Date.now(),
  ...snapshot
});

let fake: Fake;
let Options: () => JSX.Element;
/** What the worker would find on this computer right now. */
let computer: LocalStatusSnapshot;
let asked: Array<{ type: string; payload: Record<string, unknown> }>;
let testReply: Record<string, unknown>;

async function openPage(initial: Record<string, unknown> = {}, hash = '') {
  history.replaceState(null, '', `/${hash}`);
  fake = installChromeFake({ preferences: { language: 'en' }, ...initial });
  Object.assign(fake.chrome.permissions, { remove: vi.fn((_p: unknown, done: () => void) => done()) });
  fake.chrome.runtime.sendMessage.mockImplementation(((
    message: (typeof asked)[number],
    callback: (response: unknown) => void
  ) => {
    asked.push(message);
    const replies: Record<string, unknown> = {
      GET_LOCAL_STATUS: computer,
      GET_LOCAL_MODELS: { models: [{ value: 'sonnet', label: 'Sonnet' }], defaultModel: 'sonnet' },
      VALIDATE_MODEL: testReply,
      VALIDATE_API_KEY: { valid: true }
    };
    if (message.type === 'GET_LOCAL_STATUS') fake.chrome.storage.local.set({ localStatus: computer });
    setTimeout(() => callback(replies[message.type]), 0);
  }) as never);
  // The page's modules hold on to the `chrome` they were loaded with.
  vi.resetModules();
  ({ default: Options } = await import('@/options/Options'));
  render(<Options />);
}

const button = (name: string | RegExp) => screen.findByRole('button', { name });
const heading = (name: string) => screen.findByRole('heading', { name });
const preferences = () => fake.data.preferences as UserPreferences;
const readyClaude = { 'claude-cli': { state: 'ready', version: '2.1.0' } } as const;

beforeEach(() => {
  asked = [];
  computer = status({ bridge: 'permission-needed' });
  testReply = { ok: true, sample: 'Merhaba, bugün nasılsın?' };
  localStorage.clear();
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('first run with a local tool', () => {
  it('goes from the permission to a real translation without any reload by the user', async () => {
    await openPage();
    fireEvent.click(await button(/Use a tool on this computer/));

    fake.chrome.permissions.request.mockImplementation(((
      _p: unknown,
      done: (granted: boolean) => void
    ) => {
      computer = status({ bridge: 'missing', detail: 'Specified native messaging host not found.' });
      done(true);
    }) as never);
    fireEvent.click(await button('Allow connection'));

    await heading('Install the bridge');
    expect(
      screen.getByText(`npx polyglot-bridge@latest install --extension-id ${chrome.runtime.id}`)
    ).toBeTruthy();

    // The command has run. Coming back to the window is all it takes.
    computer = status({ engines: { ...readyClaude, 'codex-cli': { state: 'signed-out' } } });
    fireEvent.focus(window);

    await heading('Choose a tool');
    expect(screen.getByText('codex login')).toBeTruthy();
    expect(screen.getByText('npm install -g opencode-ai')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Use Codex' })).toBeNull();

    fireEvent.click(await button('Use Claude Code'));
    await heading('You’re ready to translate');
    expect(screen.getByText(MODEL_PROBE_TEXT)).toBeTruthy();
    expect(screen.getByText('Merhaba, bugün nasılsın?')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Set this up later' })).toBeNull();
    await waitFor(() => expect(preferences().defaultProvider).toBe('claude-cli'));

    fireEvent.click(await button('Finish setup'));
    await heading('Polyglot settings');
  });

  it('says plainly that the connection was not allowed, and lets the user try again', async () => {
    await openPage();
    fireEvent.click(await button(/Use a tool on this computer/));
    fireEvent.click(await button('Allow connection'));
    await screen.findByText('The connection wasn’t allowed');
    expect(await button('Allow connection')).toHaveProperty('disabled', false);
    expect(asked.some((message) => message.payload.refresh)).toBe(false);
  });

  it('asks the browser before anything else happens in the click', async () => {
    await openPage();
    fireEvent.click(await button(/Use a tool on this computer/));
    const allow = await button('Allow connection');
    fake.chrome.permissions.request.mockImplementation((() => {
      expect(localStorage.length).toBe(0);
    }) as never);
    fireEvent.click(allow);
    expect(fake.chrome.permissions.request).toHaveBeenCalledOnce();
    expect(localStorage.length).toBe(1);
  });

  it('continues where it was after Chrome reloaded the extension', async () => {
    localStorage.setItem('polyglot:localSetupIn', 'setup');
    computer = status({ engines: readyClaude });
    await openPage({ localStatus: computer }, '#local');
    await heading('Choose a tool');
  });

  it('keeps looking while the bridge is missing, and stops once it is there', async () => {
    computer = status({ bridge: 'missing' });
    localStorage.setItem('polyglot:localSetupIn', 'setup');
    await openPage({ localStatus: computer }, '#local');
    await heading('Install the bridge');

    vi.useFakeTimers();
    cleanup();
    const refreshes = () => asked.filter((message) => message.payload.refresh).length;
    render(<Options />);
    // Once for the page and once for what it loads after it is on screen.
    await act(() => vi.advanceTimersByTimeAsync(50));
    await act(() => vi.advanceTimersByTimeAsync(50));
    const before = refreshes();
    await act(() => vi.advanceTimersByTimeAsync(3_600));
    expect(refreshes()).toBe(before + 1);

    computer = status({ engines: readyClaude });
    await act(() => vi.advanceTimersByTimeAsync(3_600));
    expect(screen.getByRole('heading', { name: 'Choose a tool' })).toBeTruthy();
    const after = refreshes();
    await act(() => vi.advanceTimersByTimeAsync(12_000));
    expect(refreshes()).toBe(after);
  });

  it('shows why a test failed and stays on the step', async () => {
    testReply = { ok: false, errorCode: 'cli-signed-out', error: 'Not logged in' };
    localStorage.setItem('polyglot:localSetupIn', 'setup');
    computer = status({ engines: readyClaude });
    await openPage({ localStatus: computer }, '#local');
    fireEvent.click(await button('Use Claude Code'));
    await screen.findByText('Claude Code isn’t signed in');
    expect(preferences().defaultProvider ?? 'gemini').toBe('gemini');
  });
});

describe('settings', () => {
  it('opens instead of setup for someone who came from there, even with nothing set up', async () => {
    localStorage.setItem('polyglot:localSetupIn', 'settings');
    computer = status({ bridge: 'missing' });
    await openPage({ localStatus: computer }, '#local');
    await heading('On this computer');
    expect(document.activeElement?.textContent).toBe('On this computer');
    expect(localStorage.length).toBe(0);
  });

  it('changes one preference and leaves the rest alone', async () => {
    await openPage(
      {
        apiKeys: { gemini: 'AIza-000001' },
        preferences: { language: 'en', selectedModels: { gemini: 'g', openai: 'o' }, displayMode: 'both' }
      },
      '#preferences'
    );
    fireEvent.click(await screen.findByRole('radio', { name: 'Dark' }));
    await waitFor(() => expect(preferences().theme).toBe('dark'));
    expect(preferences()).toMatchObject({
      displayMode: 'both',
      selectedModels: { gemini: 'g', openai: 'o' }
    });
  });

  it('moves a segmented choice with the arrow keys', async () => {
    await openPage({ apiKeys: { gemini: 'AIza-000001' } }, '#preferences');
    const system = await screen.findByRole('radio', { name: 'System' });
    fireEvent.keyDown(system, { key: 'ArrowRight' });
    const light = screen.getByRole('radio', { name: 'Light' });
    expect(light.getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement).toBe(light);
  });

  it('turns history off and clears it after asking', async () => {
    await openPage(
      { apiKeys: { gemini: 'AIza-000001' }, history: [{ id: '1' }, { id: '2' }] },
      '#preferences'
    );
    fireEvent.click(await screen.findByRole('switch', { name: /Save translation history/ }));
    await waitFor(() => expect(preferences().saveHistory).toBe(false));

    await screen.findByText('Saved translations: 2');
    const opener = await button('Clear history');
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Clear history' }));
    await screen.findByText('History cleared');
    expect(fake.data.history).toEqual([]);
  });

  it('keeps the focus in a dialog and gives it back', async () => {
    await openPage({ apiKeys: { gemini: 'AIza-000001' } }, '#preferences');
    const opener = await button('Privacy and terms');
    opener.focus();
    fireEvent.click(opener);
    const dialog = await screen.findByRole('dialog');
    const [first, last] = within(dialog).getAllByRole('button', { name: 'Close' });
    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(opener);
  });

  it('shows the real shortcut', async () => {
    await openPage({ apiKeys: { gemini: 'AIza-000001' } }, '#preferences');
    fake.chrome.commands.getAll.mockImplementation((done) =>
      done([{ name: 'translate-selection', shortcut: 'Ctrl+Shift+9' }])
    );
    fireEvent.focus(window);
    await screen.findByText('Ctrl+Shift+9');
  });

  it('offers another provider, but does not switch, when the default is not ready', async () => {
    computer = status({ engines: readyClaude });
    await openPage({ localStatus: computer, preferences: { language: 'en', defaultProvider: 'codex-cli' } });
    await screen.findByText('Your default, Codex, isn’t ready');
    expect(preferences().defaultProvider).toBe('codex-cli');
    fireEvent.click(await button('Use Claude Code instead'));
    await waitFor(() => expect(preferences().defaultProvider).toBe('claude-cli'));
  });

  it('sets the page language', async () => {
    await openPage({ preferences: { language: 'tr' }, apiKeys: { gemini: 'AIza-000001' } });
    await heading('Polyglot ayarları');
    expect(document.documentElement.lang).toBe('tr');
  });
});
