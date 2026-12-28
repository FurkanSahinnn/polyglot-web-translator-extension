import { useEffect, useId, type KeyboardEvent, type MouseEvent } from 'react';
import { COMMON_LANGUAGES, MAX_SELECTION_LENGTH } from '../constants';
import { cn } from '../cn';
import { describeError } from '../i18n';
import { CloseIcon } from '../icons';
import { Button, IconButton, Select } from '../ui';
import { openSettings } from './open-settings';
import { ProviderPicker } from './ProviderPicker';
import type { Translator } from './useTranslator';

/** Length from which the counter is worth its space. */
const COUNTER_FROM = MAX_SELECTION_LENGTH * 0.8;
const IS_MAC = /mac/i.test(navigator.platform);

interface ComposerProps {
  translator: Translator;
  /** Id of the message that explains why the provider cannot be used. */
  problemId?: string;
  rows: number;
}

/** The translate form: text, target language, provider, and one button. */
export function Composer({ translator, problemId, rows }: ComposerProps) {
  const { settings, draft, inputRef, tooLong, blocked } = translator;
  const { t, language } = settings;
  const id = useId();
  const running = translator.state.phase === 'running';
  const length = draft.text.trim().length;
  const limitId = `${id}-limit`;

  useEffect(() => {
    // Text kept from last time is selected, so that typing replaces it.
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [inputRef]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      translator.translate();
    }
  };

  const onSubmitClick = (event: MouseEvent) => {
    // The second half of a double click would cancel what the first one started.
    if (event.detail > 1) return;
    if (running) translator.cancel();
    else translator.translate();
  };

  const clear = () => {
    draft.setText('');
    inputRef.current?.focus();
  };

  return (
    <section
      className="surface-card transition-shadow has-[textarea:focus]:border-brand-500 has-[textarea:focus]:ring-2 has-[textarea:focus]:ring-brand-500/30 dark:has-[textarea:focus]:border-brand-400"
      onKeyDown={onKeyDown}
    >
      <div className="relative">
        <textarea
          ref={inputRef}
          dir="auto"
          rows={rows}
          value={draft.text}
          aria-label={t.translator.textLabel}
          aria-invalid={tooLong || undefined}
          aria-describedby={tooLong ? limitId : undefined}
          placeholder={t.translator.placeholder}
          onChange={(event) => draft.setText(event.target.value)}
          className="scrollbar-thin block w-full resize-none rounded-t-xl border-0 bg-transparent py-3 pe-10 ps-3.5 text-[15px] leading-relaxed text-slate-900 outline-none focus-visible:ring-0 focus-visible:ring-offset-0 placeholder:text-slate-500 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        {draft.text && (
          <IconButton
            label={t.translator.clearText}
            onClick={clear}
            className="absolute right-1.5 top-1.5"
          >
            <CloseIcon className="h-4 w-4" />
          </IconButton>
        )}
      </div>

      {length > COUNTER_FROM && (
        <p
          id={limitId}
          className={cn(
            'px-3.5 py-2 text-xs',
            tooLong ? 'text-red-700 dark:text-red-300' : 'text-slate-600 dark:text-slate-400'
          )}
        >
          <span className="tabular-nums">
            {length.toLocaleString(language)} / {MAX_SELECTION_LENGTH.toLocaleString(language)}
          </span>
          {tooLong && ` · ${describeError(language, 'too-long').hint}`}
        </p>
      )}

      <div className="space-y-3 border-t border-slate-200 p-3 dark:border-slate-700/70">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(10rem,1fr))] gap-x-2 gap-y-2.5">
          <div>
            <label htmlFor={`${id}-language`} className={LABEL}>
              {t.translator.targetLanguage}
            </label>
            <Select
              id={`${id}-language`}
              value={translator.targetLang}
              onChange={(event) => translator.setTargetLang(event.target.value)}
              className="h-9 text-ellipsis py-0"
            >
              {COMMON_LANGUAGES.map(({ code }) => (
                <option key={code} value={code}>
                  {t.languages[code]}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <div className="flex items-baseline justify-between gap-2">
              <label htmlFor={`${id}-provider`} className={LABEL}>
                {t.translator.provider}
              </label>
              <button
                type="button"
                onClick={() => openSettings()}
                className="rounded text-xs font-medium text-brand-700 hover:underline dark:text-brand-300"
              >
                {t.translator.manageProviders}
              </button>
            </div>
            <ProviderPicker
              id={`${id}-provider`}
              value={translator.provider}
              readiness={settings.readiness}
              describedBy={problemId}
              onChange={translator.setProvider}
              t={t}
            />
          </div>
        </div>

        {/* One button for both, so that focus stays put when it changes role. */}
        <Button
          fullWidth
          variant={running ? 'secondary' : 'primary'}
          disabled={!running && blocked}
          aria-describedby={problemId}
          aria-keyshortcuts={running ? undefined : IS_MAC ? 'Meta+Enter' : 'Control+Enter'}
          onClick={onSubmitClick}
        >
          {running ? t.common.cancel : t.translator.translate}
          {!running && (
            <kbd className="font-sans text-xs font-normal opacity-80" aria-hidden="true">
              {IS_MAC ? '⌘ ↵' : 'Ctrl ↵'}
            </kbd>
          )}
        </Button>
      </div>
    </section>
  );
}

const LABEL = 'mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400';
