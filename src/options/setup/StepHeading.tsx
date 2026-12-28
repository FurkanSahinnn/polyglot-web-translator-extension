import { useEffect, useRef, type ReactNode } from 'react';

/** Title of a setup step. Takes the focus, so that a screen reader reads the new step. */
export function StepHeading({
  title,
  children,
  keepFocus
}: {
  title: string;
  children?: ReactNode;
  /** For steps that focus something themselves. */
  keepFocus?: boolean;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!keepFocus) ref.current?.focus();
  }, [title, keepFocus]);

  return (
    <div className="mb-5">
      <h2
        ref={ref}
        tabIndex={-1}
        className="heading-target text-lg font-semibold text-slate-900 dark:text-slate-50"
      >
        {title}
      </h2>
      {children && (
        <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {children}
        </p>
      )}
    </div>
  );
}
