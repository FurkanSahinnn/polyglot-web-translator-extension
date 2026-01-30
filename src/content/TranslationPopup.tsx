/**
 * Translation Popup Component
 * A modern card-style popup to display translations without modifying the original text
 */

import { useState, useEffect } from 'react';

// Simple translations for the popup (inline to avoid module issues in shadow DOM)
const popupTranslations = {
  en: {
    title: 'AI Translator',
    copy: 'Copy',
    copied: 'Copied!',
    translationError: 'Translation Error',
  },
  tr: {
    title: 'AI Çevirmen',
    copy: 'Kopyala',
    copied: 'Kopyalandı!',
    translationError: 'Çeviri Hatası',
  }
};

interface TranslationPopupProps {
  originalText: string;
  translation?: string;
  isLoading: boolean;
  error?: string;
  provider?: string;
  model?: string;
  onClose: () => void;
  position: { x: number; y: number };
  theme?: 'light' | 'dark' | 'auto';
  language?: 'en' | 'tr';
}

export default function TranslationPopup({
  translation,
  isLoading,
  error,
  provider,
  onClose,
  position,
  theme = 'auto',
  language = 'en'
}: TranslationPopupProps) {
  const t = popupTranslations[language] || popupTranslations.en;
  const [copied, setCopied] = useState(false);
  const [popupPosition, setPopupPosition] = useState(position);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');

  // Resolve theme based on preference and system setting
  useEffect(() => {
    const resolveTheme = () => {
      if (theme === 'auto') {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        setResolvedTheme(isDark ? 'dark' : 'light');
      } else {
        setResolvedTheme(theme);
      }
    };

    resolveTheme();

    // Listen for system theme changes when in auto mode
    if (theme === 'auto') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handler = () => resolveTheme();
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    }
  }, [theme]);

  useEffect(() => {
    // Adjust position to keep popup within viewport
    const adjustPosition = () => {
      const popup = document.getElementById('ai-translator-popup-content');
      if (!popup) return;

      const rect = popup.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      let { x, y } = position;

      // Adjust horizontal position
      if (x + rect.width > viewportWidth - 20) {
        x = viewportWidth - rect.width - 20;
      }
      if (x < 20) {
        x = 20;
      }

      // Adjust vertical position
      if (y + rect.height > viewportHeight - 20) {
        y = viewportHeight - rect.height - 20;
      }
      if (y < 20) {
        y = 20;
      }

      setPopupPosition({ x, y });
    };

    adjustPosition();
    window.addEventListener('resize', adjustPosition);
    return () => window.removeEventListener('resize', adjustPosition);
  }, [position]);

  const handleCopy = async () => {
    if (translation) {
      try {
        await navigator.clipboard.writeText(translation);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.error('Failed to copy:', err);
      }
    }
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - popupPosition.x,
      y: e.clientY - popupPosition.y
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const newX = e.clientX - dragOffset.x;
        const newY = e.clientY - dragOffset.y;
        
        // Keep popup within viewport
        const maxX = window.innerWidth - 450;
        const maxY = window.innerHeight - 200;
        
        setPopupPosition({
          x: Math.max(0, Math.min(newX, maxX)),
          y: Math.max(0, Math.min(newY, maxY))
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  const isDark = resolvedTheme === 'dark';

  return (
    <div
      id="ai-translator-popup-content"
      style={{
        position: 'fixed',
        top: `${popupPosition.y}px`,
        left: `${popupPosition.x}px`,
        zIndex: 2147483647,
        maxWidth: '450px',
        minWidth: '300px',
        width: '400px'
      }}
      className={`ai-translator-popup ${isDark ? 'dark' : ''}`}
    >
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Header */}
        <div 
          className="bg-gradient-to-r from-blue-600 to-purple-600 px-4 py-3 flex items-center justify-between cursor-move select-none"
          onMouseDown={handleMouseDown}
        >
          <div className="flex items-center space-x-2">
            <svg
              className="w-5 h-5 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129"
              />
            </svg>
            <h3 className="text-white font-semibold text-sm">{t.title}</h3>
          </div>
          <button
            onClick={onClose}
            className="close-button bg-transparent border-0 text-white rounded-full p-1.5 cursor-pointer transition-all duration-200 hover:bg-white/15"
            aria-label="Close"
            style={{ 
              background: 'transparent', 
              border: 'none', 
              boxShadow: 'none',
              outline: 'none'
            }}
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              style={{ color: '#FFFFFF' }}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="p-3 max-h-[400px] overflow-y-auto">
          {/* Translation Result */}
          <div>
            
            {isLoading && (
              <div className="flex items-center justify-center py-8">
                <div className="relative">
                  <div className="w-12 h-12 border-4 border-blue-200 dark:border-blue-800 rounded-full animate-spin border-t-blue-600 dark:border-t-blue-400"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-8 h-8 border-4 border-transparent rounded-full border-t-purple-600 dark:border-t-purple-400 animate-spin animation-delay-150"></div>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-3">
                <div className="flex items-start">
                  <svg
                    className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 mr-2 flex-shrink-0"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <div>
                    <p className="text-sm font-medium text-red-800 dark:text-red-200">{t.translationError}</p>
                    <p className="text-sm text-red-700 dark:text-red-300 mt-1">{error}</p>
                  </div>
                </div>
              </div>
            )}

            {!isLoading && !error && translation && (
              <div className="bg-white dark:bg-gray-900/50 rounded-md p-3 border border-gray-200 dark:border-gray-700">
                <p className="text-sm text-gray-900 dark:text-gray-100 leading-relaxed whitespace-pre-wrap">
                  {translation}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        {!isLoading && !error && translation && (
          <div className="bg-gray-50 dark:bg-gray-900/50 px-3 py-2 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
            {/* Provider info - subtle */}
            <div className="text-xs text-gray-400 dark:text-gray-500">
              {provider && <span className="capitalize">{provider}</span>}
            </div>
            
            {/* Copy button */}
            <button
              onClick={handleCopy}
              className="inline-flex items-center whitespace-nowrap px-2.5 py-1 text-xs font-medium rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
            >
              {copied ? (
                <>
                  <svg
                    className="w-3.5 h-3.5 mr-1 text-green-600 dark:text-green-400"
                    fill="currentColor"
                    viewBox="0 0 20 20"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                      clipRule="evenodd"
                    />
                  </svg>
                  {t.copied}
                </>
              ) : (
                <>
                  <svg
                    className="w-3.5 h-3.5 mr-1"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
                    />
                  </svg>
                  {t.copy}
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

