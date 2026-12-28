import { useEffect, useState } from 'react';

/** The keys that translate a selection right now; the user may have changed or removed them. */
export function useShortcut(): string {
  const [shortcut, setShortcut] = useState('');
  useEffect(() => {
    chrome.commands.getAll((commands) => {
      void chrome.runtime.lastError;
      setShortcut(commands?.find(({ name }) => name === 'translate-selection')?.shortcut ?? '');
    });
  }, []);
  return shortcut;
}
