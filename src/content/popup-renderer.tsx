/**
 * Popup Renderer
 * Handles rendering React components in Shadow DOM for content script isolation
 */

import ReactDOM from 'react-dom/client';
import TranslationPopup from './TranslationPopup';

// Global popup state
let popupContainer: HTMLDivElement | null = null;
let shadowRoot: ShadowRoot | null = null;
let reactRoot: ReactDOM.Root | null = null;

interface PopupState {
  originalText: string;
  translation?: string;
  isLoading: boolean;
  error?: string;
  provider?: string;
  model?: string;
  position: { x: number; y: number };
  theme?: 'light' | 'dark' | 'auto';
  language?: 'en' | 'tr';
}

/**
 * Initialize popup container with Shadow DOM
 */
function initializePopupContainer() {
  if (popupContainer) return;

  // Create container
  popupContainer = document.createElement('div');
  popupContainer.id = 'ai-translator-popup-root';
  
  // Attach Shadow DOM for style isolation
  shadowRoot = popupContainer.attachShadow({ mode: 'open' });
  
  // Add Tailwind CSS and custom styles to Shadow DOM
  const style = document.createElement('style');
  style.textContent = `
    /* Tailwind CSS base */
    *, ::before, ::after {
      box-sizing: border-box;
      border-width: 0;
      border-style: solid;
      border-color: #e5e7eb;
    }

    /* Tailwind utility classes - inline for Shadow DOM */
    .bg-white { background-color: #fff; }
    .bg-gray-50 { background-color: #f9fafb; }
    .bg-gray-800 { background-color: #1f2937; }
    .bg-gray-900 { background-color: #111827; }
    .bg-red-50 { background-color: #fef2f2; }
    .bg-blue-50 { background-color: #eff6ff; }
    .bg-gray-800 { background-color: #1f2937; }
    .bg-gradient-to-r { background-image: linear-gradient(to right, var(--tw-gradient-stops)); }
    .bg-gradient-to-br { background-image: linear-gradient(to bottom right, var(--tw-gradient-stops)); }
    .from-blue-600 { --tw-gradient-from: #2563eb; --tw-gradient-stops: var(--tw-gradient-from), var(--tw-gradient-to, rgba(37, 99, 235, 0)); }
    .to-purple-600 { --tw-gradient-to: #9333ea; }
    .from-blue-50 { --tw-gradient-from: #eff6ff; --tw-gradient-stops: var(--tw-gradient-from), var(--tw-gradient-to, rgba(239, 246, 255, 0)); }
    .to-purple-50 { --tw-gradient-to: #faf5ff; }
    
    .text-white { color: #fff; }
    .text-gray-300 { color: #d1d5db; }
    .text-gray-400 { color: #9ca3af; }
    .text-gray-500 { color: #6b7280; }
    .text-gray-700 { color: #374151; }
    .text-gray-900 { color: #111827; }
    .text-red-600 { color: #dc2626; }
    .text-red-700 { color: #b91c1c; }
    .text-red-800 { color: #991b1b; }
    .text-blue-600 { color: #2563eb; }
    .text-green-600 { color: #16a34a; }
    .text-green-400 { color: #4ade80; }
    
    .border { border-width: 1px; }
    .border-t { border-top-width: 1px; }
    .border-gray-200 { border-color: #e5e7eb; }
    .border-gray-300 { border-color: #d1d5db; }
    .border-gray-600 { border-color: #4b5563; }
    .border-gray-700 { border-color: #374151; }
    .border-red-200 { border-color: #fecaca; }
    .border-red-800 { border-color: #991b1b; }
    .border-blue-200 { border-color: #bfdbfe; }
    .border-blue-800 { border-color: #1e40af; }
    
    .rounded-lg { border-radius: 0.5rem; }
    .rounded-md { border-radius: 0.375rem; }
    .rounded-full { border-radius: 9999px; }
    
    .shadow-2xl { box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25); }
    
    .p-1 { padding: 0.25rem; }
    .p-3 { padding: 0.75rem; }
    .p-4 { padding: 1rem; }
    .px-3 { padding-left: 0.75rem; padding-right: 0.75rem; }
    .px-4 { padding-left: 1rem; padding-right: 1rem; }
    .py-1 { padding-top: 0.25rem; padding-bottom: 0.25rem; }
    .py-1\.5 { padding-top: 0.375rem; padding-bottom: 0.375rem; }
    .py-2 { padding-top: 0.5rem; padding-bottom: 0.5rem; }
    .py-3 { padding-top: 0.75rem; padding-bottom: 0.75rem; }
    .py-8 { padding-top: 2rem; padding-bottom: 2rem; }
    .px-2\.5 { padding-left: 0.625rem; padding-right: 0.625rem; }
    .pt-0\.5 { padding-top: 0.125rem; }
    .mr-1 { margin-right: 0.25rem; }
    .mr-1\.5 { margin-right: 0.375rem; }
    .mr-2 { margin-right: 0.5rem; }
    .mt-0\.5 { margin-top: 0.125rem; }
    .mt-1 { margin-top: 0.25rem; }
    .mt-3 { margin-top: 0.75rem; }
    .mb-1 { margin-bottom: 0.25rem; }
    .mb-4 { margin-bottom: 1rem; }
    
    .flex { display: flex; }
    .inline-flex { display: inline-flex; }
    .items-center { align-items: center; }
    .items-start { align-items: flex-start; }
    .justify-center { justify-content: center; }
    .justify-between { justify-content: space-between; }
    .justify-end { justify-content: flex-end; }
    .space-x-1 > * + * { margin-left: 0.25rem; }
    .space-x-2 > * + * { margin-left: 0.5rem; }
    
    .w-3 { width: 0.75rem; }
    .w-3\.5 { width: 0.875rem; }
    .w-4 { width: 1rem; }
    .w-5 { width: 1.25rem; }
    .w-8 { width: 2rem; }
    .w-12 { width: 3rem; }
    .h-3 { height: 0.75rem; }
    .h-3\.5 { height: 0.875rem; }
    .h-4 { height: 1rem; }
    .h-5 { height: 1.25rem; }
    .h-8 { height: 2rem; }
    .h-12 { height: 3rem; }
    .max-h-\\[400px\\] { max-height: 400px; }
    
    .overflow-hidden { overflow: hidden; }
    .overflow-y-auto { overflow-y: auto; }
    
    .font-semibold { font-weight: 600; }
    .font-medium { font-weight: 500; }
    .text-xs { font-size: 0.75rem; line-height: 1rem; }
    .text-sm { font-size: 0.875rem; line-height: 1.25rem; }
    .leading-relaxed { line-height: 1.625; }
    .uppercase { text-transform: uppercase; }
    .capitalize { text-transform: capitalize; }
    .tracking-wide { letter-spacing: 0.025em; }
    .whitespace-pre-wrap { white-space: pre-wrap; }
    .whitespace-nowrap { white-space: nowrap; }
    
    .cursor-pointer { cursor: pointer; }
    .cursor-move { cursor: move; }
    .select-none { user-select: none; }
    .flex-shrink-0 { flex-shrink: 0; }
    
    .transition-colors { transition-property: background-color, border-color, color, fill, stroke; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); transition-duration: 150ms; }
    
    .hover\\:bg-white\\/20:hover { background-color: rgba(255, 255, 255, 0.2); }
    .hover\\:bg-white\\/10:hover { background-color: rgba(255, 255, 255, 0.1); }
    .hover\\:bg-gray-100:hover { background-color: #f3f4f6; }
    .hover\\:bg-gray-700:hover { background-color: #374151; }
    .text-white\\/30 { color: rgba(255, 255, 255, 0.3); }
    .text-white\\/70 { color: rgba(255, 255, 255, 0.7); }
    .hover\\:text-white:hover { color: #fff; }
    .hover\\:bg-white\\/20:hover { background-color: rgba(255, 255, 255, 0.2); }
    .hover\\:bg-white\\/15:hover { background-color: rgba(255, 255, 255, 0.15); }
    .transition-all { transition-property: all; transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1); transition-duration: 150ms; }
    
    /* Close button styles */
    .close-button {
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      outline: none !important;
      cursor: pointer;
    }
    .close-button:hover {
      background: rgba(255, 255, 255, 0.15) !important;
    }
    .close-button:focus {
      outline: none !important;
      box-shadow: none !important;
    }
    .duration-200 { transition-duration: 200ms; }
    .p-1\\.5 { padding: 0.375rem; }
    
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    
    .animate-spin {
      animation: spin 1s linear infinite;
    }
    
    .animation-delay-150 {
      animation-delay: 150ms;
    }
    
    .relative { position: relative; }
    .absolute { position: absolute; }
    .inset-0 { top: 0; right: 0; bottom: 0; left: 0; }
    
    .border-4 { border-width: 4px; }
    .border-transparent { border-color: transparent; }
    .border-t-blue-600 { border-top-color: #2563eb; }
    .border-t-purple-600 { border-top-color: #9333ea; }
    .border-blue-200 { border-color: #bfdbfe; }
    .border-blue-800 { border-color: #1e40af; }
    
    /* Dark mode support - class based */
    .dark .dark\\:bg-gray-800 { background-color: #1f2937; }
    .dark .dark\\:bg-gray-900\\/50 { background-color: rgba(17, 24, 39, 0.5); }
    .dark .dark\\:bg-gray-900\\/20 { background-color: rgba(17, 24, 39, 0.2); }
    .dark .dark\\:bg-blue-900\\/20 { background-color: rgba(30, 58, 138, 0.2); }
    .dark .dark\\:bg-purple-900\\/20 { background-color: rgba(88, 28, 135, 0.2); }
    .dark .dark\\:bg-red-900\\/20 { background-color: rgba(127, 29, 29, 0.2); }
    .dark .dark\\:text-gray-100 { color: #f3f4f6; }
    .dark .dark\\:text-gray-300 { color: #d1d5db; }
    .dark .dark\\:text-gray-400 { color: #9ca3af; }
    .dark .dark\\:text-gray-500 { color: #6b7280; }
    .dark .dark\\:text-red-200 { color: #fecaca; }
    .dark .dark\\:text-red-300 { color: #fca5a5; }
    .dark .dark\\:text-red-400 { color: #f87171; }
    .dark .dark\\:text-blue-200 { color: #bfdbfe; }
    .dark .dark\\:text-green-400 { color: #4ade80; }
    .dark .dark\\:border-gray-700 { border-color: #374151; }
    .dark .dark\\:border-gray-600 { border-color: #4b5563; }
    .dark .dark\\:border-red-800 { border-color: #991b1b; }
    .dark .dark\\:border-blue-800 { border-color: #1e40af; }
    .dark .dark\\:from-blue-900\\/20 { --tw-gradient-from: rgba(30, 58, 138, 0.2); }
    .dark .dark\\:to-purple-900\\/20 { --tw-gradient-to: rgba(88, 28, 135, 0.2); }
    .dark .dark\\:hover\\:bg-gray-700:hover { background-color: #374151; }
    .dark .dark\\:border-t-blue-400 { border-top-color: #60a5fa; }
    .dark .dark\\:border-t-purple-400 { border-top-color: #c084fc; }
    
    /* Custom animations */
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(-10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    
    .ai-translator-popup {
      animation: fadeIn 0.2s ease-out;
    }
  `;
  
  shadowRoot.appendChild(style);
  
  // Create React root container
  const reactContainer = document.createElement('div');
  shadowRoot.appendChild(reactContainer);
  
  // Create React root
  reactRoot = ReactDOM.createRoot(reactContainer);
  
  // Append to body
  document.body.appendChild(popupContainer);
}

/**
 * Show translation popup
 */
export function showTranslationPopup(state: PopupState) {
  console.log('showTranslationPopup called:', {
    isLoading: state.isLoading,
    hasTranslation: !!state.translation,
    hasError: !!state.error,
    position: state.position
  });

  initializePopupContainer();

  if (reactRoot) {
    console.log('Rendering popup with React...');
    reactRoot.render(
      <TranslationPopup
        originalText={state.originalText}
        translation={state.translation}
        isLoading={state.isLoading}
        error={state.error}
        provider={state.provider}
        model={state.model}
        position={state.position}
        theme={state.theme}
        language={state.language}
        onClose={hideTranslationPopup}
      />
    );
    console.log('React render complete');
  } else {
    console.error('reactRoot is null! Cannot render popup');
  }
}

/**
 * Hide translation popup
 */
export function hideTranslationPopup() {
  console.log('hideTranslationPopup called');
  console.trace('Stack trace for hide:');

  if (reactRoot) {
    reactRoot.unmount();
    reactRoot = null;
  }

  if (popupContainer && popupContainer.parentNode) {
    popupContainer.parentNode.removeChild(popupContainer);
  }

  popupContainer = null;
  shadowRoot = null;
}

/**
 * Check if popup is currently shown
 */
export function isPopupShown(): boolean {
  return popupContainer !== null && document.body.contains(popupContainer);
}

