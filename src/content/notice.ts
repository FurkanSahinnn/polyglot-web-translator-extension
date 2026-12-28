/**
 * A short message that goes away by itself, for when there is nothing to put in a card.
 */

import { el, glyph } from './dom';
import { createSurface, type Surface } from './surface';

const VISIBLE_MS = 3500;

const STYLES = `
  .notice {
    position: fixed;
    left: 50%;
    bottom: 28px;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 9px;
    width: max-content;
    max-width: min(420px, calc(100vw - 24px));
    padding: 10px 16px 10px 12px;
    border-radius: 12px;
    background: linear-gradient(135deg, #4f46e5 0%, #9333ea 100%);
    box-shadow: 0 10px 28px rgba(15, 23, 42, 0.35);
    color: #ffffff;
    font: 500 13.5px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
          "Helvetica Neue", Arial, "Noto Sans", sans-serif;
    animation: notice-in 0.18s ease-out;
  }
  .icon { width: 18px; height: 18px; flex: 0 0 auto; }

  @keyframes notice-in {
    from { opacity: 0; transform: translate(-50%, 8px); }
    to   { opacity: 1; transform: translate(-50%, 0); }
  }
  @media (prefers-reduced-motion: reduce) { .notice { animation: none; } }
`;

let surface: Surface | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

export function showNotice(message: string, language: string): void {
  hideNotice();
  surface = createSurface(STYLES);
  const text = el('span', { role: 'status', lang: language });
  surface.root.append(el('div', { class: 'notice' }, glyph('logo'), text));
  surface.mount(document.activeElement);
  // Set after mounting: screen readers announce changes to a live region.
  text.textContent = message;
  timer = setTimeout(hideNotice, VISIBLE_MS);
}

export function hideNotice(): void {
  clearTimeout(timer);
  surface?.remove();
  surface = null;
}
