import { test as base, chromium, expect, type BrowserContext, type Page, type Worker } from '@playwright/test';
import type { ApiKeys, HistoryEntry, UserPreferences } from '../../../src/shared/types';
import { Computer } from './computer';
import { Overlay } from './overlay';
import { PERMITTED } from './paths';

export { expect };

export const SENTENCE = 'The quick brown fox jumps over the lazy dog.';
const SITE = 'http://news.test';

const ARTICLE = `<!doctype html><title>News</title><meta charset="utf-8">
<body style="font: 18px sans-serif; margin: 80px">
<p id="text">${SENTENCE}</p>
<p id="other">Every good story deserves another reader.</p>`;

interface Stored extends Record<string, unknown> {
  apiKeys?: ApiKeys;
  history?: HistoryEntry[];
  preferences?: Partial<UserPreferences>;
}

/** The browser with the extension in it. */
export interface Polyglot {
  context: BrowserContext;
  worker: Worker;
  id: string;
  /** The settings page, which the extension opens by itself when it is installed. */
  welcome: Page;
  /** Open one of the extension's own pages in a tab. */
  open(page: 'options' | 'popup' | 'sidepanel', hash?: string): Promise<Page>;
  /** Open a web page. `script` is code of the site's own. */
  visit(script?: string): Promise<{ page: Page; overlay: Overlay }>;
  storage(): Promise<Stored>;
  preferences(patch: Partial<UserPreferences>): Promise<void>;
}

interface Fixtures {
  chromiumPath: string | undefined;
  extension: string;
  computer: Computer;
  polyglot: Polyglot;
  /** The bridge is installed and Claude Code is the default, translating into Turkish. */
  ready: void;
}

export const test = base.extend<Fixtures>({
  chromiumPath: [undefined, { option: true }],
  extension: [PERMITTED, { option: true }],

  // eslint-disable-next-line no-empty-pattern
  computer: async ({}, use) => {
    const computer = new Computer();
    await use(computer);
    computer.dispose();
  },

  polyglot: async ({ chromiumPath, extension, computer }, use) => {
    const context = await chromium.launchPersistentContext(computer.profile, {
      ...(chromiumPath ? { executablePath: chromiumPath } : { channel: 'chromium' }),
      headless: !process.env.HEADED,
      env: computer.desktopEnv,
      viewport: { width: 1000, height: 700 },
      args: [
        `--disable-extensions-except=${extension}`,
        `--load-extension=${extension}`,
        '--lang=en-US',
        '--no-proxy-server'
      ]
    });
    // Nothing in here may reach the internet. Later routes take precedence.
    await context.route(/^https?:/, (route) => route.abort());

    const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
    const id = new URL(worker.url()).host;
    const findSettings = () => context.pages().find((page) => page.url().includes('/options/'));
    await expect.poll(() => findSettings() !== undefined).toBe(true);
    const welcome = findSettings()!;

    await use({
      context,
      worker,
      id,
      welcome,
      async open(name, hash = '') {
        const page = await context.newPage();
        await page.goto(`chrome-extension://${id}/src/${name}/index.html${hash}`);
        return page;
      },
      async visit(script = '') {
        const page = await context.newPage();
        await page.route(`${SITE}/**`, (route) =>
          route.fulfill({ contentType: 'text/html', body: `${ARTICLE}<script>${script}</script>` })
        );
        await page.goto(SITE);
        return { page, overlay: new Overlay(page, id) };
      },
      storage: () => worker.evaluate(() => chrome.storage.local.get()),
      preferences: (patch) =>
        worker.evaluate(async (changes) => {
          const { preferences } = await chrome.storage.local.get('preferences');
          await chrome.storage.local.set({ preferences: { ...preferences, ...changes } });
        }, patch)
    });
    await context.close();
  },

  ready: async ({ computer, polyglot }, use) => {
    // Closing the only tab would close the browser.
    await polyglot.context.newPage();
    await polyglot.welcome.close();
    await computer.installBridge(polyglot.id);
    await polyglot.preferences({ defaultProvider: 'claude-cli', defaultTargetLang: 'tr' });
    await use();
  }
});

/** Select a paragraph the way people do. */
export async function selectParagraph(page: Page, selector = '#text'): Promise<void> {
  await page.locator(selector).click({ clickCount: 3 });
}

export async function activeTab({ worker }: Polyglot): Promise<chrome.tabs.Tab> {
  const [tab] = await worker.evaluate(() =>
    chrome.tabs.query({ active: true, lastFocusedWindow: true })
  );
  return tab;
}
