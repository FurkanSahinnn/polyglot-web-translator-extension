import type { CDPSession, Page } from '@playwright/test';

/**
 * What the content script shows on a web page.
 *
 * It lives in closed shadow roots, which hide it from the page and from locators
 * alike. The content script's own world may look inside, and the debugger can run
 * code there. Clicks go through the mouse, because the card ignores anything else.
 */
export class Overlay {
  #session: Promise<CDPSession> | undefined;
  readonly #worlds = new Map<number, string>();

  constructor(
    private readonly page: Page,
    private readonly extensionId: string
  ) {}

  /** The card's text, or null when there is none. Includes text painted as generated content. */
  cardText(): Promise<string | null> {
    return this.#inCard((card) => {
      const painted = [...card.querySelectorAll<HTMLElement>('[data-text]')]
        .filter((node) => !node.hidden)
        .map((node) => node.dataset.text);
      return [card.innerText, ...painted].join('\n');
    });
  }

  /** Whether the button next to the selection is on screen. */
  async hasTrigger(): Promise<boolean> {
    return (await this.#middleOf('.trigger')) !== null;
  }

  async clickTrigger(): Promise<void> {
    await this.#click('.trigger');
  }

  /** Click a button in the card by its label. */
  async clickButton(label: string): Promise<void> {
    await this.#click('.card button', label);
  }

  async #click(selector: string, label?: string): Promise<void> {
    // Things move while they appear, and the trigger refuses clicks at first.
    await this.page.waitForTimeout(300);
    const point = await this.#middleOf(selector, label);
    if (!point) throw new Error(`Nothing to click: ${selector} ${label ?? ''}`);
    await this.page.mouse.click(point.x, point.y);
  }

  #middleOf(selector: string, label?: string): Promise<{ x: number; y: number } | null> {
    return this.#run(
      (roots, [wanted, text]) => {
        for (const root of roots) {
          for (const node of root.querySelectorAll<HTMLElement>(wanted)) {
            if (text && node.innerText.trim() !== text && node.ariaLabel !== text) continue;
            const box = node.getBoundingClientRect();
            if (box.width > 0) return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
          }
        }
        return null;
      },
      [selector, label ?? '']
    );
  }

  #inCard<T>(read: (card: HTMLElement) => T): Promise<T | null> {
    return this.#run(
      `(roots) => {
        const card = roots.map((root) => root.querySelector('.card')).find(Boolean);
        return card ? (${read})(card) : null;
      }`,
      []
    );
  }

  async #run<T>(
    work: string | ((roots: ShadowRoot[], args: string[]) => T),
    args: string[]
  ): Promise<T> {
    const session = await (this.#session ??= this.#connect());
    const world = [...this.#worlds].find(([, origin]) => origin.includes(this.extensionId));
    if (!world) return null as T;
    const { result, exceptionDetails } = await session.send('Runtime.evaluate', {
      contextId: world[0],
      returnByValue: true,
      expression: `(${work})(
        [...document.querySelectorAll('html > div, dialog > div')]
          .map((host) => chrome.dom.openOrClosedShadowRoot(host))
          .filter(Boolean),
        ${JSON.stringify(args)}
      )`
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description);
    return result.value as T;
  }

  async #connect(): Promise<CDPSession> {
    const session = await this.page.context().newCDPSession(this.page);
    session.on('Runtime.executionContextCreated', ({ context }) => {
      this.#worlds.set(context.id, context.origin);
    });
    session.on('Runtime.executionContextDestroyed', (event) => {
      this.#worlds.delete(event.executionContextId);
    });
    session.on('Runtime.executionContextsCleared', () => this.#worlds.clear());
    await session.send('Runtime.enable');
    return session;
  }
}
