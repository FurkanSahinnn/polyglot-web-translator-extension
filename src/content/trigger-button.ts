/**
 * The small button offered next to a selection.
 */

import { el, glyph } from './dom';
import { clamp } from './selection';
import { createSurface, type Surface } from './surface';

const SIZE = 30;
const GAP = 8;
const EDGE = 8;

/**
 * A page decides where its own selection is, so it could slide the button under
 * a click meant for something else. A click only counts once the button has been
 * in its place for this long.
 */
const SETTLE_MS = 250;

const STYLES = `
  .trigger {
    position: fixed;
    display: flex;
    align-items: center;
    justify-content: center;
    width: ${SIZE}px;
    height: ${SIZE}px;
    padding: 0;
    margin: 0;
    border: none;
    border-radius: 9px;
    background: linear-gradient(135deg, #4f46e5 0%, #9333ea 100%);
    box-shadow: 0 2px 6px rgba(15, 23, 42, 0.25), 0 6px 18px rgba(79, 70, 229, 0.35);
    color: #ffffff;
    cursor: pointer;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
    animation: trigger-in 0.14s cubic-bezier(0.16, 1, 0.3, 1);
  }
  .trigger:hover {
    transform: scale(1.08);
    box-shadow: 0 3px 8px rgba(15, 23, 42, 0.28), 0 8px 22px rgba(79, 70, 229, 0.45);
  }
  .trigger:active { transform: scale(0.94); }
  .trigger:focus-visible { outline: 2px solid #ffffff; box-shadow: 0 0 0 4px #4f46e5; }
  .icon { width: 17px; height: 17px; display: block; pointer-events: none; }

  @keyframes trigger-in {
    from { opacity: 0; transform: scale(0.7); }
    to   { opacity: 1; transform: scale(1); }
  }
  @media (prefers-reduced-motion: reduce) {
    .trigger { animation: none; transition: none; }
  }
`;

let surface: Surface | null = null;
let button: HTMLButtonElement | null = null;
let place = { x: NaN, y: NaN };
let settledAt = 0;

export interface TriggerOptions {
  rect: DOMRect;
  near: Node | null;
  label: string;
  language: string;
  /** `byKeyboard` when the button was pressed with Enter or Space. */
  onTrigger: (byKeyboard: boolean) => void;
}

export function showTriggerButton(options: TriggerOptions): void {
  hideTriggerButton();

  surface = createSurface(STYLES);
  button = el(
    'button',
    {
      type: 'button',
      class: 'trigger',
      lang: options.language,
      title: options.label,
      'aria-label': options.label
    },
    glyph('logo')
  );
  // Pressing the button must not collapse the selection it belongs to.
  button.addEventListener('mousedown', (event) => event.preventDefault());
  surface.onActivate(button, (event) => {
    if (performance.now() - settledAt >= SETTLE_MS) options.onTrigger(event.detail === 0);
  });

  surface.root.append(button);
  surface.mount(options.near);
  moveTriggerButton(options.rect);
}

export function moveTriggerButton(rect: DOMRect): void {
  if (!button) return;
  const next = placeBeside(rect);
  if (next.x === place.x && next.y === place.y) return;
  place = next;
  settledAt = performance.now();
  button.style.left = `${next.x}px`;
  button.style.top = `${next.y}px`;
}

export function hideTriggerButton(): void {
  surface?.remove();
  surface = null;
  button = null;
  place = { x: NaN, y: NaN };
}

export function isTriggerButtonShown(): boolean {
  return surface !== null;
}

export function triggerButtonOwns(event: Event): boolean {
  return surface?.owns(event) ?? false;
}

/** Just past the end of the selection, or on its other side when that is off screen. */
function placeBeside(rect: DOMRect): { x: number; y: number } {
  let x = rect.right + GAP;
  let y = rect.top - GAP;
  if (x + SIZE + EDGE > window.innerWidth) x = rect.left - SIZE - GAP;
  if (y < EDGE) y = rect.bottom + GAP;
  return {
    x: Math.round(clamp(x, EDGE, window.innerWidth - SIZE - EDGE)),
    y: Math.round(clamp(y, EDGE, window.innerHeight - SIZE - EDGE))
  };
}
