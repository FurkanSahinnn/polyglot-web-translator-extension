/**
 * Utility functions shared across the extension surfaces.
 */

/**
 * Generate a unique ID for a history entry.
 */
export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Truncate text to specified length.
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.substring(0, maxLength).trimEnd()}…`;
}

/**
 * Copy text to clipboard. Returns false instead of throwing so callers can show
 * a "copy failed" state rather than crashing a render.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Format a timestamp for the history list, in the browser's own locale.
 * Same-day entries show a clock, this week shows a weekday, older shows a date.
 */
export function formatHistoryTimestamp(timestamp: number, locale?: string): string {
  const date = new Date(timestamp);
  const elapsed = Date.now() - timestamp;

  const DAY = 86_400_000;
  const WEEK = 7 * DAY;

  if (elapsed < DAY) {
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  }
  if (elapsed < WEEK) {
    return date.toLocaleDateString(locale, {
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Debounce a function call.
 */
export function debounce<Args extends unknown[]>(
  func: (...args: Args) => void,
  wait: number
): (...args: Args) => void {
  let timeout: ReturnType<typeof setTimeout> | null = null;

  return (...args: Args) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
}
