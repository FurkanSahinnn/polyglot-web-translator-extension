/**
 * Cross-browser compatibility layer for Chrome/Firefox extensions
 */

// Use chrome API if available, otherwise fall back to browser API (Firefox)
export const browserAPI = typeof chrome !== 'undefined' ? chrome : (window as any).browser;

/**
 * Type-safe storage API wrapper
 * Uses chrome.storage.local for all extension data
 */
export const storage = {
  async get<T>(keys: string | string[]): Promise<T> {
    return new Promise((resolve, reject) => {
      browserAPI.storage.local.get(keys, (result: any) => {
        if (browserAPI.runtime.lastError) {
          reject(browserAPI.runtime.lastError);
        } else {
          resolve(result as T);
        }
      });
    });
  },

  async set(items: Record<string, unknown>): Promise<void> {
    return new Promise((resolve, reject) => {
      browserAPI.storage.local.set(items, () => {
        if (browserAPI.runtime.lastError) {
          reject(browserAPI.runtime.lastError);
        } else {
          resolve();
        }
      });
    });
  },

  async remove(keys: string | string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      browserAPI.storage.local.remove(keys, () => {
        if (browserAPI.runtime.lastError) {
          reject(browserAPI.runtime.lastError);
        } else {
          resolve();
        }
      });
    });
  }
};

/**
 * Type-safe runtime messaging API wrapper
 */
export const runtime = {
  sendMessage<T = unknown>(message: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      browserAPI.runtime.sendMessage(message, (response: T) => {
        if (browserAPI.runtime.lastError) {
          reject(browserAPI.runtime.lastError);
        } else {
          resolve(response);
        }
      });
    });
  },

  onMessage: browserAPI.runtime.onMessage
};

/**
 * Type-safe tabs API wrapper
 */
export const tabs = {
  async query(queryInfo: chrome.tabs.QueryInfo): Promise<chrome.tabs.Tab[]> {
    return new Promise((resolve, reject) => {
      browserAPI.tabs.query(queryInfo, (tabs: chrome.tabs.Tab[]) => {
        if (browserAPI.runtime.lastError) {
          reject(browserAPI.runtime.lastError);
        } else {
          resolve(tabs);
        }
      });
    });
  },

  async sendMessage<T = unknown>(tabId: number, message: unknown): Promise<T> {
    return new Promise((resolve, reject) => {
      browserAPI.tabs.sendMessage(tabId, message, (response: T) => {
        if (browserAPI.runtime.lastError) {
          reject(browserAPI.runtime.lastError);
        } else {
          resolve(response);
        }
      });
    });
  }
};
