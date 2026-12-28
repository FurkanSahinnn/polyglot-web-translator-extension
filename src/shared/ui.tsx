/**
 * Shared UI primitives.
 *
 * The popup, options page and side panel all render from this set so that
 * spacing, radii, focus rings and dark-mode behaviour stay identical across
 * surfaces instead of being re-invented per file.
 */

import {
  createContext,
  forwardRef,
  useContext,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes
} from 'react';
import { cn } from './cn';
import {
  AntonymIcon,
  BookIcon,
  CheckIcon,
  CloseIcon,
  CopyIcon,
  SoundIcon,
  SpinnerIcon,
  SynonymIcon,
  TagIcon
} from './icons';
import { getTranslations, type LanguageCode, type TranslationKeys } from './i18n';
import type { DictionaryEntry } from './types';
import { useCopy } from './useCopy';

/* -------------------------------------------------------------------------- */
/* Button                                                                      */
/* -------------------------------------------------------------------------- */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'subtle';
type ButtonSize = 'sm' | 'md' | 'lg';

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    'brand-gradient text-white shadow-sm hover:brightness-110 active:brightness-95 disabled:hover:brightness-100',
  secondary:
    'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 active:bg-slate-100 ' +
    'dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/70',
  ghost:
    'text-slate-600 hover:bg-slate-100 hover:text-slate-900 ' +
    'dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100',
  danger:
    'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 ' +
    'dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70',
  subtle:
    'bg-brand-50 text-brand-700 hover:bg-brand-100 ' +
    'dark:bg-brand-500/10 dark:text-brand-300 dark:hover:bg-brand-500/20'
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'min-h-8 gap-1.5 px-2.5 py-1 text-xs',
  md: 'min-h-9 gap-2 px-3.5 py-1.5 text-sm',
  lg: 'min-h-11 gap-2 px-5 py-2 text-sm'
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', loading, fullWidth, className, children, disabled, ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center rounded-lg text-center font-medium leading-tight transition',
        'disabled:cursor-not-allowed disabled:opacity-60',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        fullWidth && 'w-full',
        className
      )}
      {...rest}
    >
      {loading && <SpinnerIcon className="h-4 w-4" />}
      {children}
    </button>
  );
});

/* -------------------------------------------------------------------------- */
/* IconButton                                                                  */
/* -------------------------------------------------------------------------- */

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  tone?: 'default' | 'onBrand' | 'danger';
}

const ICON_BUTTON_TONES: Record<NonNullable<IconButtonProps['tone']>, string> = {
  default:
    'text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100',
  onBrand: 'text-white/75 hover:bg-white/15 hover:text-white',
  danger:
    'text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40 dark:hover:text-red-400'
};

export function IconButton({ label, tone = 'default', className, children, ...rest }: IconButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={cn(
        'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition',
        'disabled:cursor-not-allowed disabled:opacity-50',
        ICON_BUTTON_TONES[tone],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Card                                                                        */
/* -------------------------------------------------------------------------- */

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn('surface-card', className)}>{children}</section>;
}

export function CardHeader({
  title,
  description,
  icon,
  action
}: {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-4 py-4 sm:px-5 dark:border-slate-700/70">
      <div className="flex min-w-0 items-start gap-3">
        {icon}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100">{title}</h2>
          {description && (
            <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
              {description}
            </p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Badge                                                                       */
/* -------------------------------------------------------------------------- */

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'brand';

const BADGE_TONES: Record<BadgeTone, string> = {
  neutral: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  success:
    'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-600/20 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-400/20',
  warning:
    'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-600/20 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-400/20',
  danger:
    'bg-red-50 text-red-700 ring-1 ring-inset ring-red-600/20 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-400/20',
  brand:
    'bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-600/20 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-400/20'
};

export function Badge({
  tone = 'neutral',
  className,
  children
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium leading-5',
        BADGE_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Form controls                                                               */
/* -------------------------------------------------------------------------- */

/** Lets a control inside a `Field` pick up its label, hint and error by itself. */
const FieldContext = createContext<{
  controlId: string;
  labelId: string;
  describedBy?: string;
} | null>(null);

/** Attributes that tie a control to the `Field` around it, unless it names its own. */
function useFieldProps(own: { id?: string; 'aria-describedby'?: string }) {
  const field = useContext(FieldContext);
  return {
    id: own.id ?? field?.controlId,
    'aria-describedby': own['aria-describedby'] ?? field?.describedBy
  };
}

export function Field({
  label,
  hint,
  error,
  action,
  htmlFor,
  children
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  action?: ReactNode;
  htmlFor?: string;
  children: ReactNode;
}) {
  const id = useId();
  const controlId = htmlFor ?? `${id}-control`;
  const labelId = `${id}-label`;
  const noteId = `${id}-note`;

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-end justify-between gap-x-3 gap-y-1">
        <label
          id={labelId}
          htmlFor={controlId}
          className="block text-sm font-medium text-slate-800 dark:text-slate-200"
        >
          {label}
        </label>
        {action}
      </div>
      <FieldContext.Provider
        value={{ controlId, labelId, describedBy: error || hint ? noteId : undefined }}
      >
        {children}
      </FieldContext.Provider>
      {error ? (
        <p
          id={noteId}
          className="break-anywhere mt-1.5 text-[13px] leading-relaxed text-red-700 dark:text-red-400"
        >
          {error}
        </p>
      ) : (
        hint && (
          <p id={noteId} className="field-hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { invalid, className, ...rest },
  ref
) {
  const field = useFieldProps(rest);
  return (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn('field-control', invalid && 'field-control-invalid', className)}
      {...rest}
      {...field}
    />
  );
});

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { invalid, className, children, ...rest },
  ref
) {
  const field = useFieldProps(rest);
  return (
    <select
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn('field-select', invalid && 'field-control-invalid', className)}
      {...rest}
      {...field}
    >
      {children}
    </select>
  );
});

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function TextArea({ className, ...rest }, ref) {
    const field = useFieldProps(rest);
    return (
      <textarea
        ref={ref}
        className={cn('field-control scrollbar-thin resize-none leading-relaxed', className)}
        {...rest}
        {...field}
      />
    );
  }
);

/**
 * Pick one of a few. A radio group for the keyboard and for screen readers: Tab
 * reaches the chosen option, the arrow keys move the choice.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  size = 'md',
  label
}: {
  value: T;
  onChange: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  /** `sm` shrinks to its content, for use inside a field rather than as one. */
  size?: 'sm' | 'md';
  /** Needed only outside a `Field`. */
  label?: string;
}) {
  const field = useContext(FieldContext);
  const groupRef = useRef<HTMLDivElement>(null);
  const small = size === 'sm';

  const move = (event: ReactKeyboardEvent, index: number) => {
    const last = options.length - 1;
    const target =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? index === last
          ? 0
          : index + 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? index === 0
            ? last
            : index - 1
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : undefined;
    if (target === undefined) return;
    event.preventDefault();
    onChange(options[target].value);
    groupRef.current?.querySelectorAll<HTMLElement>('[role="radio"]')[target]?.focus();
  };

  return (
    <div
      ref={groupRef}
      role="radiogroup"
      aria-label={label}
      aria-labelledby={label ? undefined : field?.labelId}
      aria-describedby={field?.describedBy}
      className={cn(
        'inline-flex max-w-full rounded-lg border border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800',
        small ? 'p-0.5' : 'w-full p-1'
      )}
    >
      {options.map((option, index) => {
        const checked = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={checked ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => move(event, index)}
            className={cn(
              'rounded-md font-medium leading-tight transition',
              small ? 'px-2.5 py-1.5 text-xs' : 'flex-1 px-2 py-2 text-sm',
              checked
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100'
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Switch-style boolean control. Renders a real checkbox so it stays keyboard
 * and screen-reader friendly; the visual track is drawn from sibling styles.
 */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const id = useId();

  return (
    <div className="flex items-start gap-3">
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={checked}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          className="peer h-6 w-11 cursor-pointer appearance-none rounded-full bg-slate-300 transition-colors
                     checked:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50
                     dark:bg-slate-700 dark:checked:bg-brand-500"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm
                     transition-transform peer-checked:translate-x-5"
        />
      </span>
      <label htmlFor={id} className="cursor-pointer select-none">
        <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[13px] leading-relaxed text-slate-600 dark:text-slate-400">
            {description}
          </span>
        )}
      </label>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Feedback                                                                    */
/* -------------------------------------------------------------------------- */

type CalloutTone = 'info' | 'success' | 'warning' | 'danger';

const CALLOUT_TONES: Record<CalloutTone, string> = {
  info: 'border-brand-200 bg-brand-50 text-brand-900 dark:border-brand-500/25 dark:bg-brand-500/10 dark:text-brand-100',
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-100',
  warning:
    'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-100',
  danger:
    'border-red-200 bg-red-50 text-red-900 dark:border-red-500/25 dark:bg-red-500/10 dark:text-red-100'
};

export function Callout({
  tone = 'info',
  icon,
  title,
  action,
  className,
  children
}: {
  tone?: CalloutTone;
  icon?: ReactNode;
  title?: string;
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn('flex items-start gap-3 rounded-xl border p-3.5', CALLOUT_TONES[tone], className)}>
      {icon && <span className="mt-0.5 shrink-0 opacity-80">{icon}</span>}
      <div className="min-w-0 flex-1">
        {title && <p className="text-sm font-semibold">{title}</p>}
        {children && (
          <div className={cn('break-anywhere text-[13px] leading-relaxed', title && 'mt-1')}>
            {children}
          </div>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
        {icon}
      </div>
      <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{title}</p>
      {description && (
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Three-dot loading indicator used while a translation is in flight. */
export function LoadingDots({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1', className)} role="status" aria-live="polite">
      {[0, 1, 2].map((index) => (
        <span
          key={index}
          className="h-1.5 w-1.5 animate-bounce rounded-full bg-current"
          style={{ animationDelay: `${index * 120}ms`, animationDuration: '900ms' }}
        />
      ))}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Dictionary                                                                  */
/* -------------------------------------------------------------------------- */

/**
 * Dictionary view for a looked-up word: meanings plus whatever extra detail the
 * model was confident about. Every row below "meaning" is conditional, because
 * the model is told to omit fields rather than invent them — an empty
 * "Synonyms:" line would be worse than no line at all.
 */
export function DictionaryDetails({
  entry,
  labels
}: {
  entry: DictionaryEntry;
  labels: TranslationKeys['dictionary'];
}) {
  const rows: Array<{ key: string; icon: ReactNode; label: string; value: ReactNode }> = [
    {
      key: 'meaning',
      icon: <BookIcon className="h-3.5 w-3.5" />,
      label: labels.meaning,
      value: (
        <span className="font-medium text-slate-900 dark:text-slate-100">
          {entry.meanings.join(', ')}
        </span>
      )
    }
  ];

  if (entry.pronunciation) {
    rows.push({
      key: 'pronunciation',
      icon: <SoundIcon className="h-3.5 w-3.5" />,
      label: labels.pronunciation,
      value: <span className="font-mono text-[12px]">{entry.pronunciation}</span>
    });
  }

  if (entry.partsOfSpeech?.length) {
    rows.push({
      key: 'pos',
      icon: <TagIcon className="h-3.5 w-3.5" />,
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
      key: 'synonyms',
      icon: <SynonymIcon className="h-3.5 w-3.5" />,
      label: labels.synonyms,
      value: entry.synonyms.join(', ')
    });
  }

  if (entry.antonyms?.length) {
    rows.push({
      key: 'antonyms',
      icon: <AntonymIcon className="h-3.5 w-3.5" />,
      label: labels.antonyms,
      value: entry.antonyms.join(', ')
    });
  }

  return (
    <dl className="space-y-1.5">
      {rows.map((row) => (
        <div key={row.key} className="flex items-baseline gap-2 text-[13px] leading-relaxed">
          <dt className="flex shrink-0 items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
            <span className="translate-y-[2px] text-slate-400 dark:text-slate-500">{row.icon}</span>
            {row.label}:
          </dt>
          <dd className="break-anywhere min-w-0 text-slate-600 dark:text-slate-300">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal                                                                       */
/* -------------------------------------------------------------------------- */

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/** Wrap Tab around at either end of the dialog. */
function keepFocusInside(panel: HTMLElement | null, event: KeyboardEvent): void {
  if (!panel) return;
  const stops = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = stops[0];
  const last = stops[stops.length - 1];
  const active = document.activeElement;

  if (!panel.contains(active)) {
    event.preventDefault();
    first?.focus();
  } else if (event.shiftKey && (active === first || active === panel)) {
    event.preventDefault();
    last?.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first?.focus();
  }
}

/**
 * Centred dialog with a scrim. Closes on Escape and on scrim click, locks
 * background scrolling, keeps the focus inside while open and gives it back
 * afterwards.
 */
export function Modal({
  open,
  onClose,
  title,
  icon,
  footer,
  size = 'md',
  closeLabel,
  children
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  icon?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  /** Defaults to "Close" in the language of the page. */
  closeLabel?: string;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  // Callers pass a new function on every render, and running the effect below
  // again would take the focus away from whatever is being used in the dialog.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;

    const openedFrom = document.activeElement as HTMLElement | null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeRef.current();
      if (event.key === 'Tab') keepFocusInside(panelRef.current, event);
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    panelRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
      if (openedFrom?.isConnected) openedFrom.focus();
    };
  }, [open]);

  if (!open) return null;

  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 animate-fade-in bg-slate-900/60 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'relative flex max-h-[85vh] w-full animate-scale-in flex-col overflow-hidden rounded-2xl',
          'bg-white shadow-pop outline-none dark:bg-slate-900',
          widths[size]
        )}
      >
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-700/70">
          <h2
            id={titleId}
            className="flex items-center gap-2.5 text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {icon && <span className="text-brand-600 dark:text-brand-400">{icon}</span>}
            {title}
          </h2>
          <IconButton
            label={
              closeLabel ??
              getTranslations(document.documentElement.lang as LanguageCode).common.close
            }
            onClick={onClose}
          >
            <CloseIcon className="h-4 w-4" />
          </IconButton>
        </header>

        <div className="scrollbar-thin flex-1 overflow-y-auto px-5 py-4">{children}</div>

        {footer && (
          <footer className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-slate-700/70 dark:bg-slate-800/50">
            {footer}
          </footer>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Copy button                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Copy affordance with a transient "copied" state, used in both the side panel
 * and the popup so the feedback timing is identical.
 */
export function CopyButton({
  copied,
  onCopy,
  labelCopy,
  labelCopied,
  compact
}: {
  copied: boolean;
  onCopy: () => void;
  labelCopy: string;
  labelCopied: string;
  compact?: boolean;
}) {
  if (compact) {
    return (
      <IconButton label={copied ? labelCopied : labelCopy} onClick={onCopy}>
        {copied ? <CheckIcon className="h-4 w-4 text-emerald-500" /> : <CopyIcon className="h-4 w-4" />}
      </IconButton>
    );
  }

  return (
    <Button size="sm" variant="secondary" onClick={onCopy}>
      {copied ? (
        <CheckIcon className="h-3.5 w-3.5 text-emerald-500" />
      ) : (
        <CopyIcon className="h-3.5 w-3.5" />
      )}
      {copied ? labelCopied : labelCopy}
    </Button>
  );
}

/** A terminal command, ready to copy. */
export function CommandLine({
  command,
  labelCopy,
  labelCopied,
  className
}: {
  command: string;
  labelCopy: string;
  labelCopied: string;
  className?: string;
}) {
  const codeRef = useRef<HTMLElement>(null);
  const { copied, copy } = useCopy();

  const onCopy = async () => {
    if (await copy(command)) return;
    // No clipboard access: select the text so that Ctrl+C works.
    if (codeRef.current) window.getSelection()?.selectAllChildren(codeRef.current);
  };

  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-50 py-1.5 pl-3 pr-1.5 dark:border-slate-700 dark:bg-slate-950/60',
        className
      )}
    >
      <code
        ref={codeRef}
        className="break-anywhere min-w-0 flex-1 select-all font-mono text-[13px] leading-relaxed text-slate-800 dark:text-slate-200"
      >
        {command}
      </code>
      <Button size="sm" onClick={() => void onCopy()} className="shrink-0">
        {copied ? (
          <CheckIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <CopyIcon className="h-3.5 w-3.5" />
        )}
        <span aria-live="polite">{copied ? labelCopied : labelCopy}</span>
      </Button>
    </div>
  );
}
