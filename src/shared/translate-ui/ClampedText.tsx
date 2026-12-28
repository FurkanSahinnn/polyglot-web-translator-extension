import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '../cn';
import type { TranslationKeys } from '../i18n';

const CLAMP = { 3: 'line-clamp-3', 6: 'line-clamp-6' };

interface ClampedTextProps {
  text: string;
  lang?: string;
  /** Lines shown until the reader asks for more; everything when absent. */
  lines?: keyof typeof CLAMP;
  className?: string;
  t: TranslationKeys;
}

/** User text in its own direction and language, with "Show more" only if it is cut. */
export function ClampedText({ text, lang, lines, className, t }: ClampedTextProps) {
  const id = useId();
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [cut, setCut] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!lines || expanded || !element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() =>
      setCut(element.scrollHeight > element.clientHeight + 1)
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [lines, expanded, text]);

  return (
    <>
      <p
        ref={ref}
        id={id}
        dir="auto"
        lang={lang}
        className={cn(
          'break-anywhere whitespace-pre-wrap',
          lines && !expanded && CLAMP[lines],
          className
        )}
      >
        {text}
      </p>
      {lines && (cut || expanded) && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded((value) => !value)}
          className="mt-1 rounded text-xs font-medium text-brand-700 hover:underline dark:text-brand-300"
        >
          {expanded ? t.translator.showLess : t.translator.showMore}
        </button>
      )}
    </>
  );
}
