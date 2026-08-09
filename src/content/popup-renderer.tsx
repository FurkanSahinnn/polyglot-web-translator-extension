/**
 * Mounts the translation card into a shadow root so page styles cannot reach
 * it and its styles cannot reach the page.
 *
 * The stylesheet below is hand-written on purpose. The previous version pasted
 * a subset of Tailwind utility classes in here, which silently rotted: several
 * selectors (`.py-1\.5`, `.px-2\.5`, `.w-3\.5`, …) lost their escape when the
 * template literal was parsed and became invalid CSS, so that spacing never
 * applied. Semantic class names cannot drift the same way.
 */

import ReactDOM from 'react-dom/client';
import { runtime } from '@/shared/browser-api';
import type { LanguageCode } from '@/shared/i18n';
import type { DictionaryEntry, TranslationErrorCode } from '@/shared/types';
import TranslationPopup from './TranslationPopup';

const HOST_ID = 'polyglot-popup-root';

let host: HTMLDivElement | null = null;
let reactRoot: ReactDOM.Root | null = null;

export interface PopupState {
  originalText: string;
  translation?: string;
  dictionary?: DictionaryEntry;
  truncated?: boolean;
  isLoading: boolean;
  error?: string;
  errorCode?: TranslationErrorCode;
  provider?: string;
  model?: string;
  targetLang?: string;
  position: { x: number; y: number };
  theme?: 'light' | 'dark' | 'auto';
  language?: LanguageCode;
  onRetry?: () => void;
}

const STYLES = `
  :host { all: initial; }

  *, *::before, *::after { box-sizing: border-box; }

  .pg-card {
    /* Light theme tokens; the dark variant overrides them below. */
    --pg-surface: #ffffff;
    --pg-surface-sunken: #f8fafc;
    --pg-border: #e2e8f0;
    --pg-text: #0f172a;
    --pg-text-muted: #64748b;
    --pg-text-faint: #94a3b8;
    --pg-brand: #4f46e5;
    --pg-brand-soft: #eef2ff;
    --pg-danger: #dc2626;
    --pg-danger-soft: #fef2f2;
    --pg-danger-border: #fecaca;
    --pg-success: #059669;
    --pg-shadow: 0 10px 15px -3px rgba(15, 23, 42, 0.12), 0 24px 48px -12px rgba(15, 23, 42, 0.28);

    position: fixed;
    width: 400px;
    max-width: calc(100vw - 24px);
    z-index: 2147483647;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    border: 1px solid var(--pg-border);
    border-radius: 14px;
    background: var(--pg-surface);
    box-shadow: var(--pg-shadow);
    color: var(--pg-text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
                 "Helvetica Neue", Arial, "Noto Sans", sans-serif;
    font-size: 14px;
    line-height: 1.5;
    text-align: left;
    direction: ltr;
    animation: pg-in 0.16s cubic-bezier(0.16, 1, 0.3, 1);
  }

  .pg-theme-dark {
    --pg-surface: #0f172a;
    --pg-surface-sunken: #1e293b;
    --pg-border: #334155;
    --pg-text: #f1f5f9;
    --pg-text-muted: #94a3b8;
    --pg-text-faint: #64748b;
    --pg-brand: #818cf8;
    --pg-brand-soft: rgba(99, 102, 241, 0.14);
    --pg-danger: #f87171;
    --pg-danger-soft: rgba(127, 29, 29, 0.22);
    --pg-danger-border: rgba(248, 113, 113, 0.35);
    --pg-success: #34d399;
    --pg-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 24px 48px -12px rgba(0, 0, 0, 0.6);
  }

  @keyframes pg-in {
    from { opacity: 0; transform: translateY(-6px) scale(0.985); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }

  /* ---------------------------------------------------------------- header */

  .pg-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 10px 10px 10px 14px;
    background: linear-gradient(135deg, #4f46e5 0%, #9333ea 100%);
    color: #ffffff;
    cursor: grab;
    user-select: none;
    touch-action: none;
  }

  .pg-header:active { cursor: grabbing; }

  .pg-header-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    font-weight: 600;
    letter-spacing: 0.01em;
  }

  .pg-logo { width: 17px; height: 17px; display: block; }

  .pg-header-actions { display: flex; align-items: center; gap: 6px; }

  .pg-chip {
    display: inline-flex;
    align-items: center;
    height: 21px;
    padding: 0 8px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.18);
    color: #ffffff;
    font-size: 11px;
    font-weight: 600;
    white-space: nowrap;
  }

  .pg-icon-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    padding: 0;
    border: none;
    border-radius: 7px;
    background: transparent;
    color: rgba(255, 255, 255, 0.85);
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease;
  }

  .pg-icon-button:hover { background: rgba(255, 255, 255, 0.18); color: #ffffff; }
  .pg-icon-button:focus-visible { outline: 2px solid #ffffff; outline-offset: 1px; }
  .pg-icon-button svg { width: 15px; height: 15px; display: block; }

  /* ------------------------------------------------------------------ body */

  .pg-body {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px;
    max-height: 420px;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
  }

  .pg-body::-webkit-scrollbar { width: 8px; }
  .pg-body::-webkit-scrollbar-thumb {
    background: var(--pg-border);
    border-radius: 999px;
  }

  .pg-eyebrow {
    display: block;
    margin-bottom: 5px;
    color: var(--pg-text-faint);
    font-size: 10px;
    font-weight: 700;
    letter-spacing: 0.07em;
    text-transform: uppercase;
  }

  .pg-source {
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--pg-surface-sunken);
    border: 1px solid var(--pg-border);
  }

  .pg-source-text {
    margin: 0;
    color: var(--pg-text-muted);
    font-size: 13px;
    line-height: 1.55;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .pg-link {
    margin-top: 6px;
    padding: 0;
    border: none;
    background: none;
    color: var(--pg-brand);
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
  }

  .pg-link:hover { text-decoration: underline; }

  .pg-result-text {
    margin: 0;
    color: var(--pg-text);
    font-size: 15px;
    line-height: 1.62;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    user-select: text;
  }

  /* ------------------------------------------------------------ dictionary */

  .pg-dict { display: grid; gap: 7px; margin: 0; }

  .pg-dict-row {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin: 0;
    font-size: 13px;
    line-height: 1.55;
  }

  .pg-dict-term {
    display: inline-flex;
    align-items: baseline;
    flex: 0 0 auto;
    gap: 6px;
    margin: 0;
    font-weight: 600;
    color: var(--pg-text);
  }

  .pg-dict-term svg {
    width: 13px;
    height: 13px;
    flex: 0 0 auto;
    transform: translateY(2px);
    color: var(--pg-text-faint);
  }

  .pg-dict-value {
    min-width: 0;
    margin: 0;
    color: var(--pg-text-muted);
    overflow-wrap: anywhere;
  }

  .pg-dict-strong { color: var(--pg-text); font-weight: 500; }

  .pg-dict-mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
  }

  .pg-truncated {
    margin: 10px 0 0;
    padding-top: 8px;
    border-top: 1px dashed var(--pg-border);
    color: #b45309;
    font-size: 11.5px;
    line-height: 1.5;
  }

  .pg-theme-dark .pg-truncated { color: #fbbf24; }

  /* --------------------------------------------------------------- loading */

  .pg-loading { display: flex; flex-direction: column; gap: 9px; padding: 4px 0 2px; }

  .pg-skeleton {
    display: block;
    height: 11px;
    border-radius: 999px;
    background: linear-gradient(
      90deg,
      var(--pg-surface-sunken) 0%,
      var(--pg-border) 50%,
      var(--pg-surface-sunken) 100%
    );
    background-size: 200% 100%;
    animation: pg-shimmer 1.3s ease-in-out infinite;
  }

  .pg-skeleton-lg { width: 100%; }
  .pg-skeleton-md { width: 84%; }
  .pg-skeleton-sm { width: 56%; }

  .pg-loading-label {
    margin-top: 2px;
    color: var(--pg-text-faint);
    font-size: 12px;
  }

  @keyframes pg-shimmer {
    0%   { background-position: 200% 0; }
    100% { background-position: -200% 0; }
  }

  /* ----------------------------------------------------------------- error */

  .pg-error {
    display: flex;
    gap: 10px;
    padding: 12px;
    border: 1px solid var(--pg-danger-border);
    border-radius: 10px;
    background: var(--pg-danger-soft);
  }

  .pg-error-icon { width: 18px; height: 18px; flex: 0 0 auto; margin-top: 1px; color: var(--pg-danger); }
  .pg-error-body { min-width: 0; }

  .pg-error-title {
    margin: 0;
    color: var(--pg-danger);
    font-size: 13px;
    font-weight: 600;
  }

  .pg-error-message {
    margin: 4px 0 0;
    color: var(--pg-text-muted);
    font-size: 12.5px;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }

  .pg-error-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }

  /* ---------------------------------------------------------------- footer */

  .pg-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 9px 12px;
    border-top: 1px solid var(--pg-border);
    background: var(--pg-surface-sunken);
  }

  .pg-meta {
    min-width: 0;
    color: var(--pg-text-faint);
    font-size: 11px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* Only the provider name is title-cased — model ids are literal. */
  .pg-meta-provider { text-transform: capitalize; }

  /* --------------------------------------------------------------- buttons */

  .pg-button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 28px;
    padding: 0 10px;
    border: 1px solid var(--pg-border);
    border-radius: 8px;
    background: var(--pg-surface);
    color: var(--pg-text);
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
    transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .pg-button:hover { background: var(--pg-brand-soft); border-color: var(--pg-brand); }
  .pg-button:focus-visible { outline: 2px solid var(--pg-brand); outline-offset: 1px; }
  .pg-button svg { width: 13px; height: 13px; display: block; }

  .pg-button-primary {
    border-color: transparent;
    background: var(--pg-brand);
    color: #ffffff;
  }

  .pg-button-primary:hover { filter: brightness(1.08); background: var(--pg-brand); }

  .pg-button-success { color: var(--pg-success); border-color: var(--pg-success); }
  .pg-button-success:hover { background: var(--pg-surface); border-color: var(--pg-success); }

  @media (prefers-reduced-motion: reduce) {
    .pg-card, .pg-skeleton { animation: none; }
  }
`;

function ensureMounted(): void {
  if (host) return;

  host = document.createElement('div');
  host.id = HOST_ID;
  // Keep the host out of the page's layout entirely.
  host.setAttribute(
    'style',
    'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647;'
  );

  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = STYLES;
  shadow.appendChild(style);

  const mountPoint = document.createElement('div');
  shadow.appendChild(mountPoint);

  reactRoot = ReactDOM.createRoot(mountPoint);
  document.body.appendChild(host);
}

function openSettings(): void {
  runtime.broadcast({ type: 'OPEN_OPTIONS_PAGE', payload: {} });
  hideTranslationPopup();
}

export function showTranslationPopup(state: PopupState): void {
  ensureMounted();
  if (!reactRoot) return;

  reactRoot.render(
    <TranslationPopup
      originalText={state.originalText}
      translation={state.translation}
      dictionary={state.dictionary}
      truncated={state.truncated}
      isLoading={state.isLoading}
      error={state.error}
      errorCode={state.errorCode}
      provider={state.provider}
      model={state.model}
      targetLang={state.targetLang}
      position={state.position}
      theme={state.theme}
      language={state.language}
      onClose={hideTranslationPopup}
      onRetry={state.onRetry}
      onOpenSettings={openSettings}
    />
  );
}

export function hideTranslationPopup(): void {
  const rootToUnmount = reactRoot;
  const hostToRemove = host;

  reactRoot = null;
  host = null;

  // React refuses to unmount a root synchronously from inside its own event
  // handler, which is exactly what the close button does — defer by a task.
  setTimeout(() => {
    rootToUnmount?.unmount();
    hostToRemove?.remove();
  }, 0);
}

export function isPopupShown(): boolean {
  return host !== null && document.body.contains(host);
}
