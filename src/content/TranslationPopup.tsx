/**
 * Translation card rendered on the page.
 *
 * Lives inside a shadow root, so it cannot use Tailwind — every class here is
 * defined in `popup-renderer.tsx`. It never touches the page's own DOM or the
 * user's selection; the original text is echoed back inside the card instead.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { getTranslations, type LanguageCode, type TranslationKeys } from '@/shared/i18n';
import type { DictionaryEntry, TranslationErrorCode } from '@/shared/types';

const EDGE_PADDING = 12;
const SOURCE_PREVIEW_LIMIT = 180;

/* -------------------------------------------------------------------------- */
/* Dictionary rows                                                             */
/* -------------------------------------------------------------------------- */

function Glyph({ path }: { path: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  );
}

const GLYPHS = {
  book:
    'M12 7.2C10.6 5.7 8.6 5 6 5H3v12h3.5c2.3 0 4.2.6 5.5 1.8 ' +
    'M12 7.2C13.4 5.7 15.4 5 18 5h3v12h-3.5c-2.3 0-4.2.6-5.5 1.8 M12 7.2v11.6',
  sound: 'M4 9.5h3L11.5 6v12L7 14.5H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1ZM15 9.5a3.6 3.6 0 0 1 0 5M17.8 7a7.2 7.2 0 0 1 0 10',
  tag: 'M3.5 11.6V4.5a1 1 0 0 1 1-1h7.1a2 2 0 0 1 1.4.6l7 7a2 2 0 0 1 0 2.8l-6.1 6.1a2 2 0 0 1-2.8 0l-7-7a2 2 0 0 1-.6-1.4Z',
  synonym: 'M4 8h13M13 4l4 4-4 4M20 16H7m4 4-4-4 4-4',
  antonym: 'M3 12h6M9 8l-4 4 4 4M21 12h-6m0-4 4 4-4 4'
};

/**
 * The word-lookup layout: meanings first, then only the extras the model was
 * willing to commit to. Missing fields render nothing rather than an empty row.
 */
function DictionaryRows({
  entry,
  labels
}: {
  entry: DictionaryEntry;
  labels: TranslationKeys['dictionary'];
}) {
  const rows: Array<{ key: string; glyph: string; label: string; value: ReactNode }> = [
    {
      key: 'meaning',
      glyph: GLYPHS.book,
      label: labels.meaning,
      value: <span className="pg-dict-strong">{entry.meanings.join(', ')}</span>
    }
  ];

  if (entry.pronunciation) {
    rows.push({
      key: 'ipa',
      glyph: GLYPHS.sound,
      label: labels.pronunciation,
      value: <span className="pg-dict-mono">{entry.pronunciation}</span>
    });
  }

  if (entry.partsOfSpeech?.length) {
    rows.push({
      key: 'pos',
      glyph: GLYPHS.tag,
      label: labels.partOfSpeech,
      value: entry.partsOfSpeech
        .map((item) => {
          const name = labels.pos[item.pos] ?? labels.pos.other;
          return item.forms ? `${name}: ${item.forms}` : name;
        })
        .join('; ')
    });
  }

  if (entry.synonyms?.length) {
    rows.push({
      key: 'syn',
      glyph: GLYPHS.synonym,
      label: labels.synonyms,
      value: entry.synonyms.join(', ')
    });
  }

  if (entry.antonyms?.length) {
    rows.push({
      key: 'ant',
      glyph: GLYPHS.antonym,
      label: labels.antonyms,
      value: entry.antonyms.join(', ')
    });
  }

  return (
    <dl className="pg-dict">
      {rows.map((row) => (
        <div key={row.key} className="pg-dict-row">
          <dt className="pg-dict-term">
            <Glyph path={row.glyph} />
            {row.label}:
          </dt>
          <dd className="pg-dict-value">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface TranslationPopupProps {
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
  onClose: () => void;
  onRetry?: () => void;
  onOpenSettings?: () => void;
}

export default function TranslationPopup({
  originalText,
  translation,
  dictionary,
  truncated,
  isLoading,
  error,
  errorCode,
  provider,
  model,
  targetLang,
  position,
  theme = 'auto',
  language = 'en',
  onClose,
  onRetry,
  onOpenSettings
}: TranslationPopupProps) {
  const t = getTranslations(language);
  const cardRef = useRef<HTMLDivElement>(null);

  const [copied, setCopied] = useState(false);
  const [sourceExpanded, setSourceExpanded] = useState(false);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>(
    theme === 'dark' ? 'dark' : 'light'
  );
  const [placement, setPlacement] = useState(position);

  const dragState = useRef<{ pointerId: number; offsetX: number; offsetY: number } | null>(null);

  /* ---------------------------------------------------------------------- */
  /* Theme                                                                   */
  /* ---------------------------------------------------------------------- */

  useEffect(() => {
    if (theme !== 'auto') {
      setResolvedTheme(theme);
      return;
    }

    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => setResolvedTheme(query.matches ? 'dark' : 'light');

    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, [theme]);

  /* ---------------------------------------------------------------------- */
  /* Viewport clamping                                                       */
  /* ---------------------------------------------------------------------- */

  /**
   * Measure through the ref rather than `document.getElementById` — the card
   * is inside a shadow root, so a document lookup never finds it and the card
   * used to be left hanging off the bottom of the viewport.
   */
  const clampIntoViewport = useCallback((desired: { x: number; y: number }) => {
    const card = cardRef.current;
    if (!card) return desired;

    const { width, height } = card.getBoundingClientRect();
    const maxX = Math.max(EDGE_PADDING, window.innerWidth - width - EDGE_PADDING);
    const maxY = Math.max(EDGE_PADDING, window.innerHeight - height - EDGE_PADDING);

    return {
      x: Math.min(Math.max(EDGE_PADDING, desired.x), maxX),
      y: Math.min(Math.max(EDGE_PADDING, desired.y), maxY)
    };
  }, []);

  // useLayoutEffect so the corrected position paints in the same frame.
  useLayoutEffect(() => {
    setPlacement(clampIntoViewport(position));
  }, [position, clampIntoViewport]);

  // Re-clamp when the card grows (loading → result) or the window resizes.
  useLayoutEffect(() => {
    setPlacement((current) => clampIntoViewport(current));
  }, [translation, error, isLoading, sourceExpanded, clampIntoViewport]);

  useEffect(() => {
    const onResize = () => setPlacement((current) => clampIntoViewport(current));
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [clampIntoViewport]);

  /* ---------------------------------------------------------------------- */
  /* Dragging                                                                */
  /* ---------------------------------------------------------------------- */

  const onDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;

    // A press that lands on a control must stay a click. Capturing the pointer
    // here would retarget the follow-up `click` to the header, so the close
    // button would never fire its handler.
    if ((event.target as HTMLElement | null)?.closest('button')) return;

    const card = cardRef.current;
    if (!card) return;

    const rect = card.getBoundingClientRect();
    dragState.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    event.preventDefault();
  };

  const onDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragState.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    setPlacement(
      clampIntoViewport({
        x: event.clientX - drag.offsetX,
        y: event.clientY - drag.offsetY
      })
    );
  };

  const onDragEnd = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragState.current?.pointerId !== event.pointerId) return;
    dragState.current = null;
    event.currentTarget.releasePointerCapture(event.pointerId);
  };

  /* ---------------------------------------------------------------------- */
  /* Actions                                                                 */
  /* ---------------------------------------------------------------------- */

  const handleCopy = async () => {
    if (!translation) return;
    try {
      await navigator.clipboard.writeText(translation);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const targetLabel = targetLang
    ? (t.languages as Record<string, string>)[targetLang] ?? targetLang.toUpperCase()
    : '';

  const needsSettings = errorCode === 'no-api-key' || errorCode === 'no-model';
  const sourceIsLong = originalText.length > SOURCE_PREVIEW_LIMIT;
  const sourcePreview =
    sourceExpanded || !sourceIsLong
      ? originalText
      : `${originalText.slice(0, SOURCE_PREVIEW_LIMIT).trimEnd()}…`;

  return (
    <div
      ref={cardRef}
      className={`pg-card pg-theme-${resolvedTheme}`}
      style={{ top: `${placement.y}px`, left: `${placement.x}px` }}
      role="dialog"
      aria-label={t.translationPopup.title}
      data-theme={resolvedTheme}
    >
      <div
        className="pg-header"
        onPointerDown={onDragStart}
        onPointerMove={onDragMove}
        onPointerUp={onDragEnd}
        onPointerCancel={onDragEnd}
      >
        <div className="pg-header-title">
          <svg
            className="pg-logo"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 0 1 6.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
          </svg>
          <span>{t.translationPopup.title}</span>
        </div>

        <div className="pg-header-actions">
          {targetLabel && <span className="pg-chip">{targetLabel}</span>}
          <button
            type="button"
            className="pg-icon-button"
            onClick={onClose}
            aria-label={t.common.close}
            title={t.common.close}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      </div>

      <div className="pg-body">
        {originalText && (
          <div className="pg-source">
            <span className="pg-eyebrow">{t.translationPopup.sourceLabel}</span>
            <p className="pg-source-text">{sourcePreview}</p>
            {sourceIsLong && (
              <button
                type="button"
                className="pg-link"
                onClick={() => setSourceExpanded((value) => !value)}
              >
                {sourceExpanded ? t.translationPopup.showLess : t.translationPopup.showMore}
              </button>
            )}
          </div>
        )}

        {isLoading && (
          <div className="pg-loading" role="status" aria-live="polite">
            <span className="pg-skeleton pg-skeleton-lg" />
            <span className="pg-skeleton pg-skeleton-md" />
            <span className="pg-skeleton pg-skeleton-sm" />
            <span className="pg-loading-label">{t.translationPopup.translating}</span>
          </div>
        )}

        {!isLoading && error && (
          <div className="pg-error" role="alert">
            <svg
              className="pg-error-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 8v5M12 16.5v.01" />
            </svg>
            <div className="pg-error-body">
              <p className="pg-error-title">{t.translationPopup.translationError}</p>
              <p className="pg-error-message">{error}</p>
              <div className="pg-error-actions">
                {needsSettings && onOpenSettings && (
                  <button type="button" className="pg-button pg-button-primary" onClick={onOpenSettings}>
                    {t.popup.openSettings}
                  </button>
                )}
                {onRetry && (
                  <button type="button" className="pg-button" onClick={onRetry}>
                    {t.translationPopup.retry}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {!isLoading && !error && translation && (
          <div className="pg-result">
            {dictionary ? (
              <DictionaryRows entry={dictionary} labels={t.dictionary} />
            ) : (
              <>
                <span className="pg-eyebrow">{t.translationPopup.translationLabel}</span>
                <p className="pg-result-text">{translation}</p>
              </>
            )}
            {truncated && <p className="pg-truncated">{t.dictionary.truncated}</p>}
          </div>
        )}
      </div>

      {!isLoading && !error && translation && (
        <div className="pg-footer">
          <span className="pg-meta" title={model}>
            <span className="pg-meta-provider">{provider}</span>
            {model ? ` · ${model}` : ''}
          </span>
          <button
            type="button"
            className={`pg-button${copied ? ' pg-button-success' : ''}`}
            onClick={handleCopy}
          >
            {copied ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m4.5 12.5 5 5 10-11" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="9" y="9" width="12" height="12" rx="2.5" />
                <path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" />
              </svg>
            )}
            {copied ? t.common.copied : t.common.copy}
          </button>
        </div>
      )}
    </div>
  );
}
