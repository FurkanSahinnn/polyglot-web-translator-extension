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
 * Format a timestamp for the history list, in the browser's own locale unless given.
 * Today's entries show a clock, this week shows a weekday, older shows a date.
 */
export function formatHistoryTimestamp(timestamp: number, locale?: string): string {
  const date = new Date(timestamp);
  const now = new Date();
  const WEEK = 7 * 86_400_000;

  if (date.toDateString() === now.toDateString()) {
    return date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  }
  if (now.getTime() - timestamp < WEEK) {
    return date.toLocaleDateString(locale, {
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' });
}
