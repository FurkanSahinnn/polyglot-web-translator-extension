/**
 * Tells screen readers what changed. It has to exist before its text does, so it
 * is rendered once per page, outside anything that comes and goes.
 */
export function Announcer({ text, lang }: { text: string; lang?: string }) {
  return (
    <p role="status" lang={lang} className="sr-only">
      {text}
    </p>
  );
}
