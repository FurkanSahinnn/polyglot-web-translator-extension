/**
 * Cross-browser compatibility layer for Chrome/Firefox extensions.
 *
 * Firefox exposes a callback-compatible `chrome` namespace alongside its
 * promise-based `browser` namespace, so preferring `chrome` keeps a single
 * callback style across both engines.
 */

interface BrowserNamespaceHost {
  browser?: typeof chrome;
}

export const browserAPI: typeof chrome =
  typeof chrome !== 'undefined'
    ? chrome
    : ((globalThis as unknown as BrowserNamespaceHost).browser as typeof chrome);

/**
 * Reject with whatever `runtime.lastError` holds, or resolve.
 * Reading `lastError` is mandatory — leaving it unread logs a console error.
 */
function settle<T>(
  resolve: (value: T) => void,
  reject: (reason: Error) => void,
  value: T
): void {
  const lastError = browserAPI.runtime.lastError;
  if (lastError) {
    reject(new Error(lastError.message ?? 'Extension API error'));
  } else {
    resolve(value);
  }
}

/**
 * Type-safe storage API wrapper.
 * Uses chrome.storage.local for all extension data.
 */
export const storage = {
  get<T>(keys: string | string[]): Promise<Partial<T>> {
    return new Promise((resolve, reject) => {
      browserAPI.storage.local.get(keys, (result) => {
        settle(resolve, reject, result as Partial<T>);
      });
    });
  },

  set(items: Record<string, unknown>): Promise<void> {
    return new Promise((resolve, reject) => {
      browserAPI.storage.local.set(items, () => {
        settle(resolve, reject, undefined);
      });
    });
  },

  remove(keys: string | string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      browserAPI.storage.local.remove(keys, () => {
        settle(resolve, reject, undefined);
      });
    });
  }
};

/**
 * Type-safe runtime messaging API wrapper
 */
/**
 * Longer than the 60s provider timeout, so a slow translation is never cut
 * short — this only catches a worker that died without answering.
 */
const DEFAULT_MESSAGE_TIMEOUT_MS = 75_000;

export const runtime = {
  /**
   * A service worker that is torn down mid-request never invokes its callback,
   * which would leave the caller's promise pending forever and its spinner
   * running. The timeout turns that into a reportable error.
   */
  sendMessage<T = unknown>(
    message: unknown,
    timeoutMs: number = DEFAULT_MESSAGE_TIMEOUT_MS
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      let settled = false;

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error('The extension did not respond. Try again or reload the extension.'));
      }, timeoutMs);

      browserAPI.runtime.sendMessage(message, (response: T) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        settle(resolve, reject, response);
      });
    });
  },

  /**
   * Fire-and-forget variant for broadcasts. "Receiving end does not exist" is
   * the normal case when no extension page is open and must not surface as an
   * unhandled rejection.
   */
  broadcast(message: unknown): void {
    try {
      browserAPI.runtime.sendMessage(message, () => {
        void browserAPI.runtime.lastError;
      });
    } catch {
      /* no receiver — nothing to do */
    }
  },

  onMessage: browserAPI.runtime.onMessage
};

/**
 * Type-safe tabs API wrapper
 */
export const tabs = {
  query(queryInfo: chrome.tabs.QueryInfo): Promise<chrome.tabs.Tab[]> {
    return new Promise((resolve, reject) => {
      browserAPI.tabs.query(queryInfo, (result) => {
        settle(resolve, reject, result);
      });
    });
  },

  sendMessage<T = unknown>(tabId: number, message: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      browserAPI.tabs.sendMessage(tabId, message, (response: T) => {
        settle(resolve, reject, response);
      });
    });
  }
};

/**
 * True when this build runs on a browser that supports `chrome.sidePanel`
 * (Chrome/Edge 114+). Firefox uses `sidebar_action` instead.
 */
export function supportsSidePanel(): boolean {
  return typeof chrome !== 'undefined' && typeof chrome.sidePanel !== 'undefined';
}

/**
 * True when this build runs on Firefox, which exposes `sidebarAction`.
 */
export function supportsSidebarAction(): boolean {
  const host = browserAPI as unknown as { sidebarAction?: { open?: () => void } };
  return typeof host.sidebarAction?.open === 'function';
}
