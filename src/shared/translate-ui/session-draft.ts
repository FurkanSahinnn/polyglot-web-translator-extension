/**
 * Keeps typed text until the browser closes, because a click outside the popup
 * closes it. In memory only, and never for private windows.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { reportError } from '../logger';
import { currentWindow } from './current-window';

export type Surface = 'popup' | 'sidepanel';

export interface Draft {
  loading: boolean;
  text: string;
  setText: (text: string) => void;
}

export function useSessionDraft(surface: Surface): Draft {
  const key = `draft:${surface}`;
  const [loading, setLoading] = useState(true);
  const [text, setTextState] = useState('');
  const allowed = useRef(false);

  useEffect(() => {
    let ignore = false;
    void (async () => {
      try {
        const window = await currentWindow();
        allowed.current = Boolean(chrome.storage.session) && window?.incognito === false;
        if (!allowed.current) return;
        const saved = (await chrome.storage.session.get(key))[key];
        if (!ignore && typeof saved === 'string') setTextState((typed) => typed || saved);
      } catch (error) {
        reportError('restore draft', error);
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => {
      ignore = true;
    };
  }, [key]);

  const setText = useCallback(
    (next: string) => {
      setTextState(next);
      if (!allowed.current) return;
      chrome.storage.session
        .set({ [key]: next })
        .catch((error: unknown) => reportError('keep draft', error));
    },
    [key]
  );

  return { loading, text, setText };
}
