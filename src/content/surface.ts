/**
 * The element our UI lives in on somebody else's page.
 *
 * A translation can now start a coding agent on the user's computer, so the page
 * must be able to neither press our buttons nor read our output:
 *  - the shadow root is closed, and the host carries no id or class;
 *  - every action goes through `onActivate`, which wants a real click on a
 *    surface that is really visible;
 *  - `!important` rules in `:host` outrank anything the page can write, inline
 *    styles included, so the host cannot be made transparent or moved.
 */

import { el } from './dom';

const HOST_STYLES = `
  :host {
    all: initial !important;
    display: block !important;
    position: fixed !important;
    inset: 0 auto auto 0 !important;
    width: 0 !important;
    height: 0 !important;
    overflow: visible !important;
    direction: ltr !important;
    z-index: 2147483647 !important;
  }
  :host::backdrop { display: none !important; }
  *, *::before, *::after { box-sizing: border-box; }
`;

/** What stays inside: a page's shortcuts and "clicked outside" logic must not see our UI. */
const CONTAINED_EVENTS = [
  'click', 'dblclick', 'auxclick', 'contextmenu',
  'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend',
  'keydown', 'keyup', 'keypress', 'focusin', 'focusout', 'selectstart', 'copy'
];

export interface Surface {
  readonly root: ShadowRoot;
  /** Puts the host on the page, again if the page removed it in the meantime. */
  mount(near?: Node | null): void;
  remove(): void;
  owns(event: Event): boolean;
  /** Runs `action` for genuine clicks (keyboard activation included) only. */
  onActivate(target: HTMLElement, action: (event: MouseEvent) => void): void;
}

export function createSurface(styles: string): Surface {
  const host = el('div');
  const root = host.attachShadow({ mode: 'closed' });
  root.append(el('style', {}, HOST_STYLES + styles));
  for (const type of CONTAINED_EVENTS) {
    root.addEventListener(type, (event) => event.stopPropagation());
  }

  return {
    root,

    mount(near) {
      if (host.isConnected) return;
      // <html> rather than <body>: single-page apps replace the body, and a
      // transform or filter on it would break fixed positioning.
      (openModalAround(near) ?? document.documentElement).append(host);
      try {
        // The top layer keeps us above fullscreen elements and z-index contests.
        host.setAttribute('popover', 'manual');
        host.showPopover();
      } catch {
        /* older browser: the z-index has to do */
      }
    },

    remove: () => host.remove(),
    owns: (event) => event.composedPath().includes(host),

    onActivate(target, action) {
      target.addEventListener('click', (event) => {
        event.preventDefault();
        if (event.isTrusted && isPlainlyVisible(host)) action(event);
      });
    }
  };
}

/** Everything outside an open modal dialog is inert, so UI for text in one has to go inside it. */
function openModalAround(node?: Node | null): Element | null {
  const element = node instanceof Element ? node : node?.parentElement;
  try {
    return element?.closest('dialog:modal') ?? null;
  } catch {
    return null;
  }
}

/** False when the user could not have seen what they clicked. */
function isPlainlyVisible(host: Element): boolean {
  if (getComputedStyle(host).visibility === 'hidden') return false;
  // Nothing around an element in the top layer affects how it is painted.
  let node: Element | null = isInTopLayer(host) ? null : host;
  let opacity = 1;
  for (; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity || 1);
  return opacity > 0.5;
}

function isInTopLayer(host: Element): boolean {
  try {
    return host.matches(':popover-open');
  } catch {
    return false;
  }
}
