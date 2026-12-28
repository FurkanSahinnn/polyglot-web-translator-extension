import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakePort, installChromeFake } from '../support/chrome-fake';
import { DEFAULT_PREFERENCES, MAX_SELECTION_LENGTH } from '@/shared/constants';
import { TRANSLATE_PORT, type TranslatePortRequest } from '@/shared/translate-client';
import type { PublicSettings, TranslationResponsePayload, UserPreferences } from '@/shared/types';

/* ----------------------------------------------------------------- harness */

/** Closed shadow roots, in creation order. The page has no such access. */
let roots: ShadowRoot[] = [];
let ports: Array<{ port: FakePort; text: string }> = [];
let settings: PublicSettings;
let answerSettings = true;
let fake: ReturnType<typeof installChromeFake>['chrome'];
let stop: () => void;

const attachShadow = Element.prototype.attachShadow;

async function start(preferences: Partial<UserPreferences> = {}, sidePanelOpen = false) {
  settings = { preferences: { ...DEFAULT_PREFERENCES, ...preferences }, sidePanelOpen };
  vi.resetModules();
  const { startApp } = await import('@/content/app');
  stop = startApp();
  await flush();
}

async function flush() {
  await vi.advanceTimersByTimeAsync(0);
}

const liveRoot = (selector: string) =>
  roots.find((root) => root.host.isConnected && root.querySelector(selector)) ?? null;
const card = () => liveRoot('.card')?.querySelector<HTMLElement>('.card') ?? null;
const trigger = () => liveRoot('.trigger')?.querySelector<HTMLButtonElement>('.trigger') ?? null;
const notice = () => liveRoot('.notice')?.querySelector('.notice')?.textContent ?? null;
const inCard = (selector: string) => card()?.querySelector<HTMLElement>(selector) ?? null;
/** Model output is painted as generated content, see private-text.ts. */
const shown = (selector: string) => {
  const node = inCard(selector)!;
  return node.dataset.text ?? node.textContent;
};
const cardButton = (label: string) =>
  [...(card()?.querySelectorAll('button') ?? [])].find((b) => b.textContent === label) as HTMLButtonElement;

/** jsdom only lets the "browser" itself send trusted events, so go through its internals. */
function trusted(target: EventTarget, event: Event): void {
  const impl = (wrapper: object) => {
    const symbol = Object.getOwnPropertySymbols(wrapper).find((s) => s.description === 'impl')!;
    return (wrapper as Record<symbol, { isTrusted: boolean; _dispatch(e: unknown): void }>)[symbol];
  };
  impl(event).isTrusted = true;
  impl(target)._dispatch(impl(event));
}
const click = (target: EventTarget) =>
  trusted(target, new MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
const mouse = (type: string, target: EventTarget, at = { clientX: 50, clientY: 50 }) =>
  trusted(target, new MouseEvent(type, { bubbles: true, composed: true, ...at }));
const key = (type: string, init: KeyboardEventInit, target: EventTarget = document.body) =>
  trusted(target, new KeyboardEvent(type, { bubbles: true, cancelable: true, composed: true, ...init }));

function select(id: string) {
  const range = document.createRange();
  range.selectNodeContents(document.getElementById(id)!);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
}

async function offerButton(id = 'a') {
  select(id);
  mouse('mouseup', document.getElementById(id)!);
  await vi.advanceTimersByTimeAsync(180);
}

async function send(type: string, payload: unknown = {}) {
  const sendResponse = vi.fn();
  fake.runtime.onMessage.emit({ type, payload }, {}, sendResponse);
  await flush();
  return sendResponse;
}
const translate = (text: string) => send('SHOW_TRANSLATION_UI', { text });

async function finish(index: number, response: TranslationResponsePayload) {
  ports[index].port.postMessage({ type: 'finish', response });
  await flush();
}
const success = (translation: string, extra = {}): TranslationResponsePayload => ({
  success: true,
  provider: 'claude-cli',
  result: { translation, provider: 'claude-cli', model: 'haiku', timestamp: 1, ...extra }
});

beforeEach(() => {
  vi.useFakeTimers();
  fake = installChromeFake().chrome;
  roots = [];
  ports = [];
  answerSettings = true;

  vi.spyOn(Element.prototype, 'attachShadow').mockImplementation(function (this: Element, init) {
    expect(init.mode).toBe('closed');
    const root = attachShadow.call(this, init);
    roots.push(root);
    return root;
  });
  // jsdom has no layout; any size will do.
  Range.prototype.getBoundingClientRect = () => new DOMRect(100, 100, 80, 20);

  fake.runtime.sendMessage.mockImplementation((message: unknown, callback?: (r: unknown) => void) => {
    if (!answerSettings) return;
    const { type } = message as { type: string };
    callback?.(type === 'GET_PUBLIC_SETTINGS' ? structuredClone(settings) : undefined);
  });
  fake.runtime.onConnect.addListener(((port: FakePort) => {
    expect(port.name).toBe(TRANSLATE_PORT);
    port.onMessage.addListener(((message: TranslatePortRequest) => {
      // The worker chooses provider, model and language from the saved preferences.
      expect(Object.keys(message.payload)).toEqual(['text']);
      ports.push({ port, text: message.payload.text });
    }) as never);
  }) as never);

  document.body.innerHTML =
    '<p id="a">Hello world</p><p id="b">Second text</p>' +
    '<textarea id="t">one two three</textarea><input id="p" type="password" value="hunter2">';
  window.getSelection()?.removeAllRanges();
});

afterEach(() => {
  stop?.();
  vi.useRealTimers();
});

/* ------------------------------------------------------------------- tests */

describe('page isolation', () => {
  it('ignores events the page made up', async () => {
    await start();
    select('a');
    document.body.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    document.body.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', shiftKey: true, bubbles: true }));
    await vi.advanceTimersByTimeAsync(1000);
    expect(trigger()).toBeNull();

    await offerButton();
    await vi.advanceTimersByTimeAsync(1000);
    trigger()!.click();
    await flush();
    expect(ports).toHaveLength(0);

    click(trigger()!);
    await flush();
    expect(ports).toHaveLength(1);
    await finish(0, { success: false, errorCode: 'timeout', provider: 'codex-cli' });
    cardButton('Try again').click();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    await flush();
    expect(ports).toHaveLength(1);
    expect(card()).not.toBeNull();
  });

  it('gives the page nothing to find or read', async () => {
    await start();
    await translate('Hello');
    await finish(0, success('Merhaba'));
    const host = document.documentElement.lastElementChild!;
    expect(host.shadowRoot).toBeNull();
    expect(host.id + host.className + host.textContent).toBe('');
  });

  it('ignores a click on a button that has only just slid into place', async () => {
    await start();
    await offerButton();
    click(trigger()!);
    await flush();
    expect(ports).toHaveLength(0);
  });

  it('ignores clicks while the surface is see-through', async () => {
    await start();
    await offerButton();
    await vi.advanceTimersByTimeAsync(1000);
    document.documentElement.style.opacity = '0.01';
    click(trigger()!);
    await flush();
    document.documentElement.style.opacity = '';
    expect(ports).toHaveLength(0);
  });

  it('keeps clicks and keys inside the card away from the page', async () => {
    await start();
    await translate('Hello');
    const seen = vi.fn();
    for (const type of ['mousedown', 'click', 'keydown']) document.addEventListener(type, seen);
    mouse('mousedown', inCard('.body')!);
    click(inCard('.body')!);
    key('keydown', { key: 'j' }, card()!);
    expect(seen).not.toHaveBeenCalled();
    for (const type of ['mousedown', 'click', 'keydown']) document.removeEventListener(type, seen);
  });

  it('keeps model output out of the DOM text until the user starts selecting it', async () => {
    await start();
    await translate('Hello');
    await finish(0, success('Merhaba'));
    expect(card()!.textContent).not.toContain('Merhaba');
    inCard('.result-text')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    expect(card()!.textContent).not.toContain('Merhaba');
    mouse('pointerdown', inCard('.result-text')!);
    expect(inCard('.result-text')!.textContent).toBe('Merhaba');
  });

  it('renders model output as text', async () => {
    await start();
    await translate('Hello');
    await finish(0, success('<img src=x onerror=alert(1)>'));
    expect(shown('.result-text')).toBe('<img src=x onerror=alert(1)>');
    expect(inCard('img')).toBeNull();
  });
});

describe('requests', () => {
  it('streams into one paragraph and then shows the result', async () => {
    await start();
    await translate('Hello world');
    expect(inCard('.skeleton')).not.toBeNull();

    ports[0].port.postMessage({ type: 'progress', text: 'Mer' });
    await flush();
    const paragraph = inCard('.result-text')!;
    ports[0].port.postMessage({ type: 'progress', text: 'Merhaba' });
    await flush();
    expect(inCard('.result-text')).toBe(paragraph);
    expect(shown('.result-text')).toBe('Merhaba');
    expect(cardButton('Cancel')).toBeTruthy();

    await finish(0, success('Merhaba dünya'));
    expect(shown('.result-text')).toBe('Merhaba dünya');
    expect(shown('.meta')).toBe('Claude Code · haiku');
    expect(shown('.announcer')).toBe('Merhaba dünya');
    expect(cardButton('Cancel')).toBeUndefined();
  });

  it('shows elapsed seconds only once the wait gets long', async () => {
    await start();
    await translate('Hello');
    await vi.advanceTimersByTimeAsync(2000);
    expect(inCard('.elapsed')!.textContent).toBe('');
    await vi.advanceTimersByTimeAsync(2000);
    expect(inCard('.elapsed')!.textContent).toBe('4 s');
  });

  it('lets a newer request win over an older one', async () => {
    await start();
    await translate('first');
    await translate('second');
    expect(ports[0].port.closed).toBe(true);
    await finish(1, success('ikinci'));
    ports[0].port.closed = false;
    ports[0].port.peer.closed = false;
    await finish(0, success('birinci'));
    expect(shown('.result-text')).toBe('ikinci');
    expect(roots.filter((root) => root.host.isConnected)).toHaveLength(1);
  });

  it('does not restart a request that is already on screen', async () => {
    await start();
    await translate('same');
    await translate('same');
    expect(ports).toHaveLength(1);
  });

  it.each([
    ['Escape', () => key('keydown', { key: 'Escape' })],
    ['Cancel', () => click(cardButton('Cancel'))],
    ['the close button', () => click(inCard('.close')!)]
  ])('%s cancels, and the card stays away', async (_name, act) => {
    await start();
    await translate('Hello');
    act();
    await flush();
    expect(card()).toBeNull();
    expect(ports[0].port.closed).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(card()).toBeNull();
  });

  it('can be cancelled before the settings have arrived', async () => {
    await start();
    answerSettings = false;
    await translate('Hello');
    expect(card()).toBeNull();
    key('keydown', { key: 'Escape' });
    await vi.advanceTimersByTimeAsync(5000);
    expect(card()).toBeNull();
    expect(ports[0].port.closed).toBe(true);
  });

  it('dismisses on an outside click, except while loading', async () => {
    await start();
    await translate('Hello');
    mouse('mousedown', document.body);
    expect(card()).not.toBeNull();
    await finish(0, success('Merhaba'));
    mouse('mousedown', inCard('.body')!);
    expect(card()).not.toBeNull();
    mouse('mousedown', document.body);
    expect(card()).toBeNull();
  });

  it('comes back when the page removed it mid-request', async () => {
    await start();
    await translate('Hello');
    liveRoot('.card')!.host.remove();
    document.documentElement.replaceChild(document.createElement('body'), document.body);
    await finish(0, success('Merhaba'));
    expect(shown('.result-text')).toBe('Merhaba');
  });

  it('rejects oversized text without sending it', async () => {
    await start();
    await translate('x'.repeat(MAX_SELECTION_LENGTH + 1));
    expect(ports).toHaveLength(0);
    expect(inCard('.error-title')!.textContent).toBe('That text is too long');
  });
});

describe('errors', () => {
  it('explains the problem, hides the detail, and retries', async () => {
    await start({ language: 'tr' });
    await translate('Hello');
    await finish(0, {
      success: false,
      errorCode: 'cli-signed-out',
      provider: 'claude-cli',
      error: 'exit code 1'
    });
    expect(inCard('.error-title')!.textContent).toBe('Claude Code oturumu açık değil');
    expect(inCard('.error-hint')!.textContent).toContain('claude auth login');
    const detail = inCard('.error-detail')!;
    expect(detail.hidden).toBe(true);
    click(cardButton('Ayrıntılar'));
    expect(detail.hidden).toBe(false);
    expect(shown('.error-detail')).toBe('exit code 1');

    click(cardButton('Tekrar dene'));
    await flush();
    expect(ports).toHaveLength(2);
    expect(inCard('.skeleton')).not.toBeNull();
    await finish(1, success('Merhaba'));
    expect(shown('.result-text')).toBe('Merhaba');
  });

  it('opens Settings when that is the fix, then offers a retry', async () => {
    await start();
    await translate('Hello');
    await finish(0, { success: false, errorCode: 'bridge-missing', provider: 'codex-cli' });
    expect(cardButton('Details')).toBeUndefined();
    click(cardButton('Open settings'));
    expect(fake.runtime.sendMessage).toHaveBeenLastCalledWith(
      expect.objectContaining({ type: 'OPEN_OPTIONS_PAGE' }),
      expect.any(Function)
    );
    expect(cardButton('Try again')).toBeTruthy();
  });

  it('says to reload the page once the extension is gone', async () => {
    await start();
    Object.assign(fake.runtime, { id: undefined });
    const gone = () => {
      throw new Error('Extension context invalidated.');
    };
    fake.runtime.connect.mockImplementation(gone);
    fake.runtime.sendMessage.mockImplementation(gone);
    await translate('Hello');
    expect(inCard('.error-title')!.textContent).toBe('Polyglot was updated');
    expect(cardButton('Reload page')).toBeTruthy();
  });
});

describe('side panel delivery', () => {
  it('stays out of the way on success but shows errors', async () => {
    await start({ displayMode: 'sidepanel' }, true);
    await translate('Hello');
    expect(card()).toBeNull();
    await finish(0, success('Merhaba'));
    expect(card()).toBeNull();

    await translate('Hello again');
    await finish(1, { success: false, errorCode: 'network', provider: 'gemini' });
    expect(inCard('.error-title')!.textContent).toContain('Google Gemini');
  });

  it('uses the card when the panel is closed, before or during the request', async () => {
    await start({ displayMode: 'sidepanel' }, false);
    await translate('one');
    expect(card()).not.toBeNull();

    settings.sidePanelOpen = true;
    await translate('two');
    expect(card()).toBeNull();
    settings.sidePanelOpen = false;
    await finish(1, success('iki'));
    expect(shown('.result-text')).toBe('iki');
  });
});

describe('settings', () => {
  it('applies changes pushed by the worker', async () => {
    await start();
    await offerButton();
    expect(trigger()).not.toBeNull();
    settings.preferences = { ...settings.preferences, enableFloatingButton: false, language: 'tr' };
    await send('PUBLIC_SETTINGS_CHANGED', settings);
    expect(trigger()).toBeNull();
    await offerButton('b');
    expect(trigger()).toBeNull();
    await translate('Hello');
    expect(cardButton('Vazgeç')).toBeTruthy();
  });

  it('falls back to the cached copy when the worker is silent', async () => {
    await start({ language: 'tr' });
    answerSettings = false;
    await translate('Hello');
    await vi.advanceTimersByTimeAsync(1000);
    expect(card()!.lang).toBe('tr');
  });

  it('never touches storage', async () => {
    await start();
    await translate('Hello');
    expect(fake.storage.local.get).not.toHaveBeenCalled();
    expect(fake.storage.onChanged.listeners.size).toBe(0);
  });
});

describe('selections', () => {
  it('reads text fields but never passwords', async () => {
    await start();
    const area = document.getElementById('t') as HTMLTextAreaElement;
    area.focus();
    area.setSelectionRange(4, 7);
    mouse('mouseup', area);
    await vi.advanceTimersByTimeAsync(500);
    click(trigger()!);
    await flush();
    expect(ports[0].text).toBe('two');
    key('keydown', { key: 'Escape' });

    const secret = document.getElementById('p') as HTMLInputElement;
    for (const type of ['password', 'text']) {
      // A "show password" switch turns the field into plain text.
      secret.type = type;
      secret.autocomplete = 'current-password';
      secret.focus();
      secret.setSelectionRange(0, 7);
      mouse('mouseup', secret);
      await vi.advanceTimersByTimeAsync(500);
      expect(trigger()).toBeNull();
    }
  });

  it('answers the shortcut when nothing is selected', async () => {
    await start();
    const sendResponse = await send('TRANSLATE_SELECTION_COMMAND');
    expect(sendResponse).toHaveBeenCalled();
    expect(notice()).toContain('Select some text first');
    await vi.advanceTimersByTimeAsync(5000);
    expect(notice()).toBeNull();
    expect(ports).toHaveLength(0);
  });

  it('prefers the selection on the page, which still has its line breaks', async () => {
    await start();
    document.getElementById('a')!.textContent = 'one\ntwo';
    select('a');
    await translate('one two');
    expect(ports[0].text).toBe('one\ntwo');
    await translate('something in a frame');
    expect(ports[1].text).toBe('something in a frame');
  });

  it('moves focus into the card for keyboard users and gives it back', async () => {
    await start();
    const area = document.getElementById('t') as HTMLTextAreaElement;
    area.focus();
    area.setSelectionRange(0, 3);
    await send('TRANSLATE_SELECTION_COMMAND');
    expect(liveRoot('.card')!.activeElement).toBe(card());
    inCard('.button')!.focus();
    await finish(0, success('bir'));
    expect(liveRoot('.card')!.activeElement).toBe(card());
    key('keydown', { key: 'Escape' }, card()!);
    expect(document.activeElement).toBe(area);
  });
});

describe('text direction and language', () => {
  it('lets each text decide its direction and names its language', async () => {
    await start({ defaultTargetLang: 'ar', language: 'tr' });
    await translate('Hello');
    await finish(0, success('مرحبا', { detectedSourceLang: 'en' }));
    const result = inCard('.result-text')!;
    expect([result.dir, result.lang]).toEqual(['rtl', 'ar']);
    expect([inCard('.source-text')!.dir, inCard('.source-text')!.lang]).toEqual(['auto', 'en']);
    expect(card()!.lang).toBe('tr');
    expect(inCard('.chip')!.textContent).toBe('Arapça');
  });

  it('lays out a dictionary entry, skipping what the model left out', async () => {
    await start({ defaultTargetLang: 'fa' });
    await translate('book');
    await finish(
      0,
      success('کتاب', {
        dictionary: {
          isTerm: true,
          meanings: ['کتاب', 'دفتر'],
          partsOfSpeech: [{ pos: 'noun', forms: 'books' }, { pos: 'verb' }],
          synonyms: []
        }
      })
    );
    const rows = [...card()!.querySelectorAll('.dictionary-row')].map(
      (row) => row.textContent + row.querySelector<HTMLElement>('[data-text]')!.dataset.text
    );
    expect(rows).toEqual(['Meaning:کتاب, دفتر', 'Part of speech:Noun: books; Verb']);
    expect(inCard('.strong')!.dir).toBe('rtl');
  });
});

describe('copying', () => {
  it('falls back to the copy command and says when neither works', async () => {
    await start();
    await translate('Hello');
    await finish(0, success('Merhaba'));
    const setData = vi.fn();
    document.execCommand = vi.fn(() => {
      const event = new Event('copy', { bubbles: true, cancelable: true });
      Object.assign(event, { clipboardData: { setData } });
      trusted(document.body, event);
      return true;
    });
    click(cardButton('Copy'));
    await flush();
    expect(setData).toHaveBeenCalledWith('text/plain', 'Merhaba');
    expect(cardButton('Copied')).toBeTruthy();

    await vi.advanceTimersByTimeAsync(2000);
    document.execCommand = vi.fn(() => false);
    click(cardButton('Copy'));
    await flush();
    expect(cardButton('Couldn’t copy')).toBeTruthy();
  });
});

describe('injection', () => {
  it('runs once per page, and takes over from a copy whose extension is gone', async () => {
    const world = globalThis as typeof globalThis & { __polyglotRunning?: unknown };
    const inject = async () => {
      vi.resetModules();
      await import('@/content/content-script');
    };
    const running = () => fake.runtime.onMessage.listeners.size;
    settings = { preferences: DEFAULT_PREFERENCES, sidePanelOpen: false };

    await inject();
    // Ready as soon as the script ran: the worker sends its message right after.
    expect(running()).toBe(1);
    await inject();
    window.dispatchEvent(new Event('polyglot-takeover'));
    expect(running()).toBe(1);

    // After an update the new copy gets an isolated world of its own.
    const { id } = fake.runtime;
    Object.assign(fake.runtime, { id: undefined });
    delete world.__polyglotRunning;
    await inject();
    expect(running()).toBe(1);

    window.dispatchEvent(new Event('polyglot-takeover'));
    expect(running()).toBe(0);
    Object.assign(fake.runtime, { id });
    delete world.__polyglotRunning;
  });
});
