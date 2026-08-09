/**
 * Debug logging.
 *
 * Production builds must stay quiet: the content script runs on every page the
 * user visits and previously logged fragments of the selected text plus a full
 * stack trace on every popup close. Errors are always reported; everything else
 * is compiled out of release builds.
 */

/**
 * Must stay written exactly as `import.meta.env.DEV` so Vite substitutes a
 * boolean literal at build time.
 *
 * Guarding it with `typeof import.meta` instead makes Rollup emit its
 * `import.meta` shim for the IIFE bundles, and that shim reads
 * `document.baseURI` — which does not exist in a service worker, so the
 * background script threw `ReferenceError: document is not defined` on its
 * very first line and the worker never started.
 */
const DEBUG: boolean = import.meta.env.DEV;

const PREFIX = '[Polyglot]';

export function debug(...args: unknown[]): void {
  if (DEBUG) console.log(PREFIX, ...args);
}

export function debugWarn(...args: unknown[]): void {
  if (DEBUG) console.warn(PREFIX, ...args);
}

export function reportError(context: string, error: unknown): void {
  console.error(`${PREFIX} ${context}:`, error);
}

/**
 * Narrow an unknown thrown value to a human-readable message.
 */
export function errorMessage(error: unknown, fallback = 'Unexpected error'): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === 'string' && message) return message;
  }
  return fallback;
}
