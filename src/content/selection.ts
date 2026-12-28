/**
 * Reads what the user selected, in the page or inside a text field.
 */

export interface Selected {
  text: string;
  /** Where the selection is now; null when that cannot be told. */
  rect: () => DOMRect | null;
  node: Node | null;
}

const TEXT_INPUT_TYPES = new Set(['text', 'search', 'url', 'tel']);
/** Fields that hold secrets even when a "show password" switch made them plain text. */
const SECRET_AUTOCOMPLETE = /password|one-time-code|(^|\s)cc-/i;

/** `pointer` is where the mouse was released, if that is what ended the selection. */
export function readSelection(pointer?: { x: number; y: number }): Selected | null {
  const field = focusedField();
  if (field) {
    const inField = readField(field, pointer);
    if (inField || !isTextField(field)) return inField;
  }

  const selection = window.getSelection();
  const text = selection?.toString().trim();
  if (!selection || !text) return null;

  const range = selection.rangeCount > 0 ? selection.getRangeAt(0).cloneRange() : null;
  return {
    text,
    node: range?.commonAncestorContainer ?? null,
    rect: () => {
      const rect = range?.getBoundingClientRect();
      if (rect && (rect.width > 0 || rect.height > 0)) return rect;
      // Selections inside a web component report an empty range here.
      return pointer && range?.collapsed ? pointRect(pointer.x, pointer.y) : null;
    }
  };
}

function focusedField(): HTMLInputElement | HTMLTextAreaElement | null {
  let active = document.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement ? active : null;
}

function isTextField(field: HTMLInputElement | HTMLTextAreaElement): boolean {
  if (SECRET_AUTOCOMPLETE.test(field.getAttribute('autocomplete') ?? '')) return false;
  return field instanceof HTMLTextAreaElement || TEXT_INPUT_TYPES.has(field.type);
}

function readField(
  field: HTMLInputElement | HTMLTextAreaElement,
  pointer?: { x: number; y: number }
): Selected | null {
  if (!isTextField(field)) return null;
  const text = field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0).trim();
  if (!text) return null;

  // The browser does not say where text inside a field is drawn, so anchor to
  // the spot the mouse was released, or else to the field's top edge.
  const box = field.getBoundingClientRect();
  const near =
    pointer &&
    pointer.x >= box.left - 40 &&
    pointer.x <= box.right + 40 &&
    pointer.y >= box.top - 40 &&
    pointer.y <= box.bottom + 40;
  const offset = near
    ? { x: clamp(pointer.x - box.left, 0, box.width), y: clamp(pointer.y - box.top, 0, box.height) }
    : null;

  return {
    text,
    node: field,
    rect: () => {
      const now = field.getBoundingClientRect();
      if (!field.isConnected) return null;
      if (offset) return pointRect(now.left + offset.x, now.top + offset.y);
      return new DOMRect(now.left, now.top, now.width, Math.min(now.height, 40));
    }
  };
}

/** A line-height sized box, so UI placed "above" or "below" clears the text. */
function pointRect(x: number, y: number): DOMRect {
  return new DOMRect(x, y - 10, 1, 20);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(min, value), Math.max(min, max));
}
