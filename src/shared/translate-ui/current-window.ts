import { useEffect, useState } from 'react';

export interface CurrentWindow {
  id: number;
  incognito: boolean;
}

/** The browser window this popup or side panel belongs to. */
export function currentWindow(): Promise<CurrentWindow | undefined> {
  return new Promise((resolve) => {
    chrome.windows.getCurrent((window) => {
      void chrome.runtime.lastError;
      resolve(
        window?.id === undefined ? undefined : { id: window.id, incognito: window.incognito }
      );
    });
  });
}

export function useCurrentWindow(): CurrentWindow | undefined {
  const [window, setWindow] = useState<CurrentWindow>();
  useEffect(() => {
    void currentWindow().then(setWindow);
  }, []);
  return window;
}
