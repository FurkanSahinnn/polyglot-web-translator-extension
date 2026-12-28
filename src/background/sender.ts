/** Who is asking, and from where. */

/**
 * Extension pages may check keys, probe models and start the local bridge;
 * content scripts may not.
 *
 * Judged by origin alone. `sender.tab` says nothing: the options page opens in an
 * ordinary tab, so it carries one just like a content script does. A content
 * script's `url` is the web page it runs in, which never has our origin.
 */
export function isExtensionPage(sender: chrome.runtime.MessageSender | undefined): boolean {
  return isOwnSender(sender) && Boolean(sender?.url?.startsWith(chrome.runtime.getURL('')));
}

export function isOwnSender(sender: chrome.runtime.MessageSender | undefined): boolean {
  return sender?.id === chrome.runtime.id;
}

export interface RequestOrigin {
  windowId?: number;
  incognito: boolean;
}

/**
 * The window a translation was asked for in.
 *
 * The popup and side panel have no tab, so they are placed by the window in
 * front. Without that, an incognito popup would write to the saved history.
 */
export function resolveOrigin(
  sender: chrome.runtime.MessageSender | undefined
): Promise<RequestOrigin> {
  const tab = sender?.tab;
  if (tab) return Promise.resolve({ windowId: tab.windowId, incognito: tab.incognito });

  return new Promise((resolve) => {
    chrome.windows.getLastFocused((window) => {
      void chrome.runtime.lastError;
      resolve({ windowId: window?.id, incognito: window?.incognito ?? false });
    });
  });
}

