/**
 * Theme Hook
 * Manages theme state and applies dark/light mode classes
 */

import { useState, useEffect, useCallback } from 'react';
import { storage } from './browser-api';
import { STORAGE_KEYS, DEFAULT_PREFERENCES } from './constants';
import type { UserPreferences } from './types';

type ThemeMode = 'light' | 'dark' | 'auto';
type ResolvedTheme = 'light' | 'dark';

interface UseThemeReturn {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemeMode) => Promise<void>;
  isDark: boolean;
}

/**
 * Hook to manage theme state
 * - Reads theme preference from storage
 * - Listens for system theme changes (auto mode)
 * - Applies dark class to document element
 */
export function useTheme(): UseThemeReturn {
  const [theme, setThemeState] = useState<ThemeMode>('auto');
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>('light');

  // Get system theme preference
  const getSystemTheme = useCallback((): ResolvedTheme => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  }, []);

  // Resolve the actual theme based on preference
  const resolveTheme = useCallback((preference: ThemeMode): ResolvedTheme => {
    if (preference === 'auto') {
      return getSystemTheme();
    }
    return preference;
  }, [getSystemTheme]);

  // Apply theme to document
  const applyTheme = useCallback((resolved: ResolvedTheme) => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (resolved === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    }
  }, []);

  // Load theme from storage on mount
  useEffect(() => {
    const loadTheme = async () => {
      try {
        const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
        const savedTheme = data.preferences?.theme || DEFAULT_PREFERENCES.theme;
        setThemeState(savedTheme);
        const resolved = resolveTheme(savedTheme);
        setResolvedTheme(resolved);
        applyTheme(resolved);
      } catch (error) {
        console.error('Failed to load theme:', error);
        // Apply default
        const resolved = resolveTheme('auto');
        setResolvedTheme(resolved);
        applyTheme(resolved);
      }
    };

    loadTheme();
  }, [resolveTheme, applyTheme]);

  // Listen for system theme changes when in auto mode
  useEffect(() => {
    if (theme !== 'auto') return;

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      const resolved = resolveTheme('auto');
      setResolvedTheme(resolved);
      applyTheme(resolved);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme, resolveTheme, applyTheme]);

  // Listen for storage changes (theme changed from another page)
  useEffect(() => {
    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes[STORAGE_KEYS.PREFERENCES]) {
        const newPrefs = changes[STORAGE_KEYS.PREFERENCES].newValue as UserPreferences | undefined;
        if (newPrefs?.theme) {
          setThemeState(newPrefs.theme);
          const resolved = resolveTheme(newPrefs.theme);
          setResolvedTheme(resolved);
          applyTheme(resolved);
        }
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, [resolveTheme, applyTheme]);

  // Set theme function
  const setTheme = useCallback(async (newTheme: ThemeMode) => {
    try {
      const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
      const currentPrefs = data.preferences || DEFAULT_PREFERENCES;
      
      await storage.set({
        [STORAGE_KEYS.PREFERENCES]: {
          ...currentPrefs,
          theme: newTheme
        }
      });

      setThemeState(newTheme);
      const resolved = resolveTheme(newTheme);
      setResolvedTheme(resolved);
      applyTheme(resolved);
    } catch (error) {
      console.error('Failed to save theme:', error);
    }
  }, [resolveTheme, applyTheme]);

  return {
    theme,
    resolvedTheme,
    setTheme,
    isDark: resolvedTheme === 'dark'
  };
}

/**
 * Apply theme class immediately (for initial render)
 * Call this in your entry point before React renders
 */
export async function initializeTheme(): Promise<void> {
  try {
    const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
    const theme = data.preferences?.theme || 'auto';
    
    let resolved: ResolvedTheme = 'light';
    if (theme === 'auto') {
      resolved = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } else {
      resolved = theme;
    }

    if (resolved === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (error) {
    console.error('Failed to initialize theme:', error);
  }
}
