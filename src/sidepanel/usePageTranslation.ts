import { useEffect, useState } from 'react';
import { TRANSLATION_MAX_MS } from '@/shared/constants';
import type { ExtensionMessage, PageTranslationPayload } from '@/shared/types';

/** The translation a web page in this window is waiting for, if any. */
export function usePageTranslation(windowId: number | undefined) {
  const [running, setRunning] = useState<PageTranslationPayload>();

  useEffect(() => {
    const onMessage = (message: ExtensionMessage) => {
      if (message?.type !== 'PAGE_TRANSLATION') return;
      const payload = message.payload as PageTranslationPayload;
      if (windowId === undefined || payload.windowId !== windowId) return;
      // A newer one may have started before the older one ended.
      setRunning((current) =>
        payload.running ? payload : current?.id === payload.id ? undefined : current
      );
    };
    chrome.runtime.onMessage.addListener(onMessage);
    return () => chrome.runtime.onMessage.removeListener(onMessage);
  }, [windowId]);

  useEffect(() => {
    if (!running) return;
    // A worker that was stopped never says that it is over.
    const timer = setTimeout(() => setRunning(undefined), TRANSLATION_MAX_MS);
    return () => clearTimeout(timer);
  }, [running]);

  return running;
}
