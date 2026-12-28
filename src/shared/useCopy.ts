/** Copy to the clipboard, with a short-lived "copied" state for the button. */

import { useCallback, useEffect, useRef, useState } from 'react';
import { copyToClipboard } from './utils';

const FEEDBACK_MS = 1800;

export function useCopy(): { copied: boolean; copy: (text: string) => Promise<boolean> } {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = useCallback(async (text: string) => {
    const ok = await copyToClipboard(text);
    clearTimeout(timer.current);
    setCopied(ok);
    if (ok) timer.current = setTimeout(() => setCopied(false), FEEDBACK_MS);
    return ok;
  }, []);

  return { copied, copy };
}
