/**
 * Language Hook
 * Manages UI language state
 */

import { useState, useEffect, useCallback } from 'react';
import { storage } from './browser-api';
import { STORAGE_KEYS } from './constants';
import { 
  getTranslations, 
  interpolate, 
  defaultLanguage,
  type LanguageCode, 
  type TranslationKeys 
} from './i18n';
import type { UserPreferences } from './types';

interface UseLanguageReturn {
  language: LanguageCode;
  t: TranslationKeys;
  setLanguage: (lang: LanguageCode) => Promise<void>;
  formatMessage: (template: string, params?: Record<string, string | number>) => string;
}

/**
 * Hook to manage UI language
 */
export function useLanguage(): UseLanguageReturn {
  const [language, setLanguageState] = useState<LanguageCode>(defaultLanguage);
  const [translations, setTranslations] = useState<TranslationKeys>(getTranslations(defaultLanguage));

  // Load language from storage on mount
  useEffect(() => {
    const loadLanguage = async () => {
      try {
        const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
        const savedLang = (data.preferences?.language as LanguageCode) || defaultLanguage;
        setLanguageState(savedLang);
        setTranslations(getTranslations(savedLang));
      } catch (error) {
        console.error('Failed to load language:', error);
      }
    };

    loadLanguage();
  }, []);

  // Listen for storage changes (language changed from another page)
  useEffect(() => {
    const handleStorageChange = (changes: { [key: string]: chrome.storage.StorageChange }) => {
      if (changes[STORAGE_KEYS.PREFERENCES]) {
        const newPrefs = changes[STORAGE_KEYS.PREFERENCES].newValue as UserPreferences | undefined;
        if (newPrefs?.language) {
          const newLang = newPrefs.language as LanguageCode;
          setLanguageState(newLang);
          setTranslations(getTranslations(newLang));
        }
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => chrome.storage.onChanged.removeListener(handleStorageChange);
  }, []);

  // Set language function
  const setLanguage = useCallback(async (newLang: LanguageCode) => {
    try {
      const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
      const currentPrefs = data.preferences || {};
      
      await storage.set({
        [STORAGE_KEYS.PREFERENCES]: {
          ...currentPrefs,
          language: newLang
        }
      });

      setLanguageState(newLang);
      setTranslations(getTranslations(newLang));
    } catch (error) {
      console.error('Failed to save language:', error);
    }
  }, []);

  // Format message with interpolation
  const formatMessage = useCallback((template: string, params?: Record<string, string | number>) => {
    if (!params) return template;
    return interpolate(template, params);
  }, []);

  return {
    language,
    t: translations,
    setLanguage,
    formatMessage,
  };
}

/**
 * Get current language synchronously (for initial render)
 */
export async function getStoredLanguage(): Promise<LanguageCode> {
  try {
    const data = await storage.get<{ preferences: UserPreferences }>([STORAGE_KEYS.PREFERENCES]);
    return (data.preferences?.language as LanguageCode) || defaultLanguage;
  } catch {
    return defaultLanguage;
  }
}
