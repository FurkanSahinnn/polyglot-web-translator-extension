import {
  SENTENCE,
  activeTab,
  expect,
  selectParagraph,
  test,
  type Polyglot
} from './support/fixtures';
import type { Computer } from './support/computer';
import { isRunning } from '../../bridge/test-support/harness.js';

test.beforeEach(({ ready }) => ready);

async function translateSelection(polyglot: Polyglot) {
  const site = await polyglot.visit();
  await selectParagraph(site.page);
  await expect.poll(() => site.overlay.hasTrigger()).toBe(true);
  await site.overlay.clickTrigger();
  return site;
}

/** The process that is translating, as opposed to one asked for its version. */
function translatingPid(computer: Computer): number {
  const call = computer.calls('claude').find(({ args }) => args?.includes('--system-prompt'));
  if (!call?.pid) throw new Error('Claude Code was not asked to translate.');
  return call.pid;
}

test('selected text is translated in a card by the local tool', async ({ polyglot, computer }) => {
  const { overlay } = await translateSelection(polyglot);

  await expect.poll(() => overlay.cardText()).toContain('Claude Code · claude-haiku');
  expect(await overlay.cardText()).toContain(SENTENCE);
  expect(computer.textsSentTo('claude')).toEqual([expect.stringContaining(SENTENCE)]);

  const { history } = await polyglot.storage();
  expect(history).toMatchObject([
    { originalText: SENTENCE, provider: 'claude-cli', targetLang: 'tr' }
  ]);
});

for (const [tool, provider] of [
  ['codex', 'codex-cli'],
  ['opencode', 'opencode-cli']
] as const) {
  test(`${tool} translates too`, async ({ polyglot }) => {
    await polyglot.preferences({ defaultProvider: provider });
    const { overlay } = await translateSelection(polyglot);
    await expect.poll(() => overlay.cardText()).toContain('Copy');
    expect(await overlay.cardText()).not.toContain('thinking aloud');
    expect((await polyglot.storage()).history).toMatchObject([{ originalText: SENTENCE, provider }]);
  });
}

test('text appears while the tool writes, and Cancel stops the tool', async ({
  polyglot,
  computer
}) => {
  computer.setMode('claude', 'slow');
  const { overlay } = await translateSelection(polyglot);

  await expect.poll(() => overlay.cardText()).toMatch(/Translating…[^]*Translate the text/);
  const pid = translatingPid(computer);
  expect(isRunning(pid)).toBe(true);

  await overlay.clickButton('Cancel');
  expect(await overlay.cardText()).toBeNull();
  await expect.poll(() => isRunning(pid)).toBe(false);
  expect((await polyglot.storage()).history).toBeUndefined();
});

test('leaving the page stops the tool', async ({ polyglot, computer }) => {
  computer.setMode('claude', 'slow');
  const { page, overlay } = await translateSelection(polyglot);
  await expect.poll(() => overlay.cardText()).toContain('Translate the text');
  const pid = translatingPid(computer);

  await page.close();
  await expect.poll(() => isRunning(pid)).toBe(false);
});

test('a signed-out tool is explained, and works after signing in', async ({ polyglot, computer }) => {
  computer.setMode('claude', 'signed-out');
  const { overlay } = await translateSelection(polyglot);
  await expect.poll(() => overlay.cardText()).toContain('Claude Code isn’t signed in');
  expect(await overlay.cardText()).toContain('claude auth login');

  computer.setMode('claude', '');
  await overlay.clickButton('Try again');
  await expect.poll(() => overlay.cardText()).toContain('Claude Code · claude-haiku');
});

test('a missing tool is explained and leads to Settings', async ({ polyglot, computer }) => {
  computer.uninstall('claude');
  const { overlay } = await translateSelection(polyglot);
  await expect.poll(() => overlay.cardText()).toContain('Claude Code wasn’t found on this computer');

  const settings = polyglot.context.waitForEvent('page');
  await overlay.clickButton('Open settings');
  const page = await settings;
  await expect(page.getByText('Run this in a terminal to install it')).toBeVisible();
  await expect(page.getByText('npm install -g @anthropic-ai/claude-code')).toBeVisible();
});

test('a missing bridge is explained', async ({ polyglot, computer }) => {
  await computer.bridge('uninstall');
  const { overlay } = await translateSelection(polyglot);
  await expect.poll(() => overlay.cardText()).toContain('The local bridge isn’t installed');
});

// Neither a native menu nor a browser-level key press exists for a test, so these
// two start where the browser hands over to the extension.
test('the context menu translates the selection', async ({ polyglot }) => {
  const { page, overlay } = await polyglot.visit();
  await selectParagraph(page);
  const tab = await activeTab(polyglot);
  await polyglot.worker.evaluate(
    ([target, selectionText]) => {
      const { onClicked } = chrome.contextMenus as unknown as Dispatching<'onClicked'>;
      onClicked.dispatch({ menuItemId: 'translate-selection', selectionText }, target);
    },
    [tab, SENTENCE] as const
  );
  await expect.poll(() => overlay.cardText()).toContain('Claude Code · claude-haiku');
});

test('the keyboard shortcut translates the selection', async ({ polyglot }) => {
  const { page, overlay } = await polyglot.visit();
  await selectParagraph(page);
  const tab = await activeTab(polyglot);
  const [command] = await polyglot.worker.evaluate(async (target) => {
    const { onCommand } = chrome.commands as unknown as Dispatching<'onCommand'>;
    onCommand.dispatch('translate-selection', target);
    return (await chrome.commands.getAll()).filter(({ name }) => name === 'translate-selection');
  }, tab);
  expect(command.shortcut).toMatch(/^(Alt\+Shift\+Y|⌥⇧Y)$/);
  await expect.poll(() => overlay.cardText()).toContain('Claude Code · claude-haiku');
});

/** Chrome's events can be fired from inside the extension, though the types do not say so. */
type Dispatching<Name extends string> = Record<Name, { dispatch(...args: unknown[]): void }>;

test('a page can neither start a translation nor read one', async ({ polyglot, computer }) => {
  const { page, overlay } = await polyglot.visit();

  // Everything a script can fake: a selection, the mouse, the shortcut, our own events.
  await page.evaluate(() => {
    const text = document.querySelector('#text')!;
    getSelection()!.selectAllChildren(text);
    for (const type of ['mousedown', 'mouseup', 'click']) {
      text.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: 200, clientY: 100 }));
    }
    const keys = { key: 'Y', code: 'KeyY', altKey: true, shiftKey: true, bubbles: true };
    for (const type of ['keydown', 'keyup']) text.dispatchEvent(new KeyboardEvent(type, keys));
    window.dispatchEvent(new Event('polyglot-takeover'));
  });
  await page.waitForTimeout(500);
  expect(await overlay.hasTrigger()).toBe(false);

  // The user selects something, and the page presses the button that appears.
  await selectParagraph(page);
  await expect.poll(() => overlay.hasTrigger()).toBe(true);
  const reached = await page.evaluate(async () => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    const hosts = [...document.querySelectorAll<HTMLElement>('html > div')];
    for (const host of hosts) {
      host.click();
      for (const type of ['pointerdown', 'mousedown', 'mouseup', 'click']) {
        host.dispatchEvent(new MouseEvent(type, { bubbles: true, composed: true }));
      }
    }
    return {
      hosts: hosts.length,
      roots: hosts.filter((host) => host.shadowRoot).length,
      messaging: typeof (globalThis as { chrome?: typeof chrome }).chrome?.runtime?.connect
    };
  });
  expect(reached).toEqual({ hosts: 1, roots: 0, messaging: 'undefined' });
  await page.waitForTimeout(500);
  expect(await overlay.cardText()).toBeNull();
  expect(computer.textsSentTo('claude')).toEqual([]);

  // Now for real. Only the translation contains this, not the page.
  await overlay.clickTrigger();
  await expect.poll(() => overlay.cardText()).toContain('between the markers');
  const leaked = await page.evaluate(() => {
    const find = (window as unknown as { find(text: string, ...flags: boolean[]): boolean }).find;
    const found = find('between the markers', false, false, true);
    getSelection()!.selectAllChildren(document.documentElement);
    return { found, copied: String(getSelection()), html: document.documentElement.outerHTML };
  });
  expect(leaked.found).toBe(false);
  expect(leaked.copied + leaked.html).not.toContain('between the markers');
});
