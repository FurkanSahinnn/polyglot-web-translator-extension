/**
 * Floating translate trigger.
 *
 * Rendered as plain DOM inside a shadow root rather than through React: it is a
 * single button that has to follow the selection on every scroll frame, so
 * mounting a React root for it would mean tearing down and rebuilding a tree
 * dozens of times a second.
 */

const HOST_ID = 'polyglot-trigger-root';
const BUTTON_SIZE = 30;
const GAP = 8;
const EDGE_PADDING = 8;

let host: HTMLDivElement | null = null;
let button: HTMLButtonElement | null = null;
let clickHandler: (() => void) | null = null;

const STYLES = `
  :host { all: initial; }

  .trigger {
    position: fixed;
    display: flex;
    align-items: center;
    justify-content: center;
    width: ${BUTTON_SIZE}px;
    height: ${BUTTON_SIZE}px;
    padding: 0;
    margin: 0;
    border: none;
    border-radius: 9px;
    background: linear-gradient(135deg, #4f46e5 0%, #9333ea 100%);
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.25), 0 6px 18px rgba(79, 70, 229, 0.35);
    color: #ffffff;
    cursor: pointer;
    z-index: 2147483646;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
    animation: trigger-in 0.14s cubic-bezier(0.16, 1, 0.3, 1);
    -webkit-font-smoothing: antialiased;
  }

  .trigger:hover {
    transform: scale(1.08);
    box-shadow: 0 3px 8px rgba(15, 23, 42, 0.28), 0 8px 22px rgba(79, 70, 229, 0.45);
  }

  .trigger:active { transform: scale(0.94); }

  .trigger:focus-visible {
    outline: 2px solid #ffffff;
    outline-offset: 2px;
  }

  .trigger svg {
    width: 17px;
    height: 17px;
    display: block;
    pointer-events: none;
  }

  @keyframes trigger-in {
    from { opacity: 0; transform: scale(0.7); }
    to   { opacity: 1; transform: scale(1); }
  }

  @media (prefers-reduced-motion: reduce) {
    .trigger { animation: none; transition: none; }
  }
`;

const GLYPH = `
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
       stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 0 1 6.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129"/>
  </svg>
`;

/**
 * Sit the trigger just past the end of the selection, flipping to the other
 * side or below it when that would land outside the viewport.
 */
function placeAt(rect: DOMRect): { x: number; y: number } {
  let x = rect.right + GAP;
  let y = rect.top - GAP;

  if (x + BUTTON_SIZE + EDGE_PADDING > window.innerWidth) {
    x = rect.left - BUTTON_SIZE - GAP;
  }
  if (y < EDGE_PADDING) {
    y = rect.bottom + GAP;
  }

  x = Math.min(Math.max(EDGE_PADDING, x), window.innerWidth - BUTTON_SIZE - EDGE_PADDING);
  y = Math.min(Math.max(EDGE_PADDING, y), window.innerHeight - BUTTON_SIZE - EDGE_PADDING);

  return { x, y };
}

function ensureMounted(): void {
  if (host) return;

  host = document.createElement('div');
  host.id = HOST_ID;
  // The host itself must never participate in the page's layout.
  host.setAttribute(
    'style',
    'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483646;'
  );

  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = STYLES;
  shadow.appendChild(style);

  button = document.createElement('button');
  button.type = 'button';
  button.className = 'trigger';
  button.setAttribute('aria-label', 'Translate selection');
  button.title = 'Translate selection';
  button.innerHTML = GLYPH;

  // Keep the page's own mouseup/selection handling from reacting to our click,
  // and stop the browser from collapsing the selection before we read it.
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    clickHandler?.();
  });

  shadow.appendChild(button);
  document.body.appendChild(host);
}

export function showFloatingButton(rect: DOMRect, onClick: () => void): void {
  ensureMounted();
  clickHandler = onClick;
  repositionFloatingButton(rect);
}

export function repositionFloatingButton(rect: DOMRect): void {
  if (!button) return;
  const { x, y } = placeAt(rect);
  button.style.left = `${Math.round(x)}px`;
  button.style.top = `${Math.round(y)}px`;
}

export function hideFloatingButton(): void {
  host?.remove();
  host = null;
  button = null;
  clickHandler = null;
}

export function isFloatingButtonShown(): boolean {
  return host !== null && document.body.contains(host);
}
