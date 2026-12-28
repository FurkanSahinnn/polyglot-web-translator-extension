/** Keeps the `dark` class on <html> in step with the saved theme and the system's. */

import { useCallback, useEffect, useState } from 'react';
import { STORAGE_KEYS } from './constants';
import { reportError } from './logger';
import { normalizePreferences, onStoreChange, patchPreferences, readPreferences } from './store';
import type { UserPreferences } from './types';

type ThemeMode = UserPreferences['theme'];
type ResolvedTheme = 'light' | 'dark';

const SYSTEM_DARK = '(prefers-color-scheme: dark)';

function resolveTheme(theme: ThemeMode): ResolvedTheme {
  if (theme !== 'auto') return theme;
  return window.matchMedia?.(SYSTEM_DARK).matches ? 'dark' : 'light';
}

function applyTheme(resolved: ResolvedTheme): void {
  document.documentElement.classList.toggle('dark', resolved === 'dark');
}

interface UseThemeReturn {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemeMode) => Promise<void>;
  isDark: boolean;
}

export function useTheme(): UseThemeReturn {
  const [theme, setThemeState] = useState<ThemeMode>('auto');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  );

  const show = useCallback((next: ThemeMode) => {
    const resolved = resolveTheme(next);
    setThemeState(next);
    setResolvedTheme(resolved);
    applyTheme(resolved);
  }, []);

  useEffect(() => {
    let active = true;
    readPreferences()
      .then((preferences) => active && show(preferences.theme))
      .catch((error: unknown) => reportError('load theme', error));

    const stop = onStoreChange([STORAGE_KEYS.PREFERENCES], (changes) =>
      show(normalizePreferences(changes[STORAGE_KEYS.PREFERENCES].newValue).theme)
    );
    return () => {
      active = false;
      stop();
    };
  }, [show]);

  useEffect(() => {
    if (theme !== 'auto') return;
    const query = window.matchMedia?.(SYSTEM_DARK);
    const onChange = () => show('auto');
    query?.addEventListener('change', onChange);
    return () => query?.removeEventListener('change', onChange);
  }, [theme, show]);

  const setTheme = useCallback(
    async (next: ThemeMode) => {
      show(next);
      try {
        await patchPreferences({ theme: next });
      } catch (error) {
        reportError('save theme', error);
      }
    },
    [show]
  );

  return { theme, resolvedTheme, setTheme, isDark: resolvedTheme === 'dark' };
}

/** Call before React renders, so a dark page never flashes white. */
export async function initializeTheme(): Promise<void> {
  try {
    applyTheme(resolveTheme((await readPreferences()).theme));
  } catch (error) {
    reportError('initialize theme', error);
  }
}
