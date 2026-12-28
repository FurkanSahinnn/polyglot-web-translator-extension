/**
 * Small DOM helpers for the content script. Everything is built with
 * `createElement` and `textContent`: model output and page text never pass
 * through an HTML parser, and pages with a strict CSP or Trusted Types work.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

type Child = Node | string | null | undefined | false;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children.filter((child): child is Node | string => Boolean(child)));
  return node;
}

const GLYPHS = {
  logo: 'M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 0 1 6.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'm4.5 12.5 5 5 10-11',
  copy: 'M11.5 9h7A2.5 2.5 0 0 1 21 11.5v7a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 9 18.5v-7A2.5 2.5 0 0 1 11.5 9ZM6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1',
  alert: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 8v5M12 16.5v.01',
  book:
    'M12 7.2C10.6 5.7 8.6 5 6 5H3v12h3.5c2.3 0 4.2.6 5.5 1.8 ' +
    'M12 7.2C13.4 5.7 15.4 5 18 5h3v12h-3.5c-2.3 0-4.2.6-5.5 1.8 M12 7.2v11.6',
  sound:
    'M4 9.5h3L11.5 6v12L7 14.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1ZM15 9.5a3.6 3.6 0 0 1 0 5M17.8 7a7.2 7.2 0 0 1 0 10',
  tag: 'M3.5 11.6V4.5a1 1 0 0 1 1-1h7.1a2 2 0 0 1 1.4.6l7 7a2 2 0 0 1 0 2.8l-6.1 6.1a2 2 0 0 1-2.8 0l-7-7a2 2 0 0 1-.6-1.4Z',
  synonym: 'M4 8h13M13 4l4 4-4 4M20 16H7m4 4-4-4 4-4',
  antonym: 'M3 12h6M9 8l-4 4 4 4M21 12h-6m0-4 4 4-4 4'
} as const;

export type GlyphName = keyof typeof GLYPHS;

export function glyph(name: GlyphName, className = 'icon'): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  const path = document.createElementNS(SVG_NS, 'path');
  const attributes = {
    class: className,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': '2',
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true'
  };
  for (const [key, value] of Object.entries(attributes)) svg.setAttribute(key, value);
  path.setAttribute('d', GLYPHS[name]);
  svg.append(path);
  return svg;
}
