/**
 * Text on the page that the page cannot read.
 *
 * A closed shadow root hides nodes, not text: `Selection.modify()` walks into it
 * and `window.find()` answers "does this text exist?", which is enough to spell
 * out a whole translation. Generated content is out of reach of both, while the
 * user, and their screen reader, still get it. So model output is painted by
 * `[data-text]::before` and becomes real text only when the user starts to
 * select it.
 */

export function setPrivateText<T extends HTMLElement>(node: T, text: string): T {
  node.dataset.text = text;
  node.dir = directionOf(text);
  return node;
}

/** Turns generated content into real, selectable text. */
export function revealPrivateText(container: HTMLElement): void {
  for (const node of container.querySelectorAll<HTMLElement>('[data-text]')) {
    node.textContent = node.dataset.text ?? '';
    delete node.dataset.text;
  }
}

/**
 * The browser looked for text to select before `revealPrivateText` made any, so
 * the first press has to be turned into a selection by hand.
 */
export function selectWhilePressed(root: ShadowRoot, press: PointerEvent): void {
  const caretAt = (event: PointerEvent) =>
    (document as CaretDocument).caretPositionFromPoint?.(event.clientX, event.clientY, {
      shadowRoots: [root]
    });
  const start = caretAt(press);
  // Browsers without this start selecting at the second press.
  if (!start || !root.contains(start.offsetNode)) return;

  const extend = (event: PointerEvent) => {
    const end = caretAt(event);
    if (!end || !root.contains(end.offsetNode)) return;
    window.getSelection()?.setBaseAndExtent(start.offsetNode, start.offset, end.offsetNode, end.offset);
  };
  const finished = new AbortController();
  const options = { capture: true, signal: finished.signal };
  extend(press);
  window.addEventListener('pointermove', extend, options);
  window.addEventListener('pointerup', () => finished.abort(), options);
  window.addEventListener('pointercancel', () => finished.abort(), options);
}

interface CaretDocument {
  caretPositionFromPoint?: (
    x: number,
    y: number,
    options: { shadowRoots: ShadowRoot[] }
  ) => { offsetNode: Node; offset: number } | null;
}

const RTL_LETTER =
  /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;

/** What `dir="auto"` does, which does not look at generated content. */
function directionOf(text: string): 'ltr' | 'rtl' {
  const firstLetter = /\p{L}/u.exec(text)?.[0];
  return firstLetter && RTL_LETTER.test(firstLetter) ? 'rtl' : 'ltr';
}
