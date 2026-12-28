import { useMemo, useState } from 'react';
import { SearchIcon } from '@/shared/icons';
import { Field, Select, TextInput } from '@/shared/ui';
import type { DynamicModelItem } from '@/shared/types';
import { useTexts } from '../i18n';

/** Above this many models a plain list is hard to use. */
const FILTER_FROM = 12;

/** A list of models, with a filter once it gets long. */
export function ModelSelect({
  models,
  value,
  recommended,
  emptyLabel,
  invalid,
  hint,
  onChange
}: {
  models: DynamicModelItem[];
  value: string;
  recommended?: string;
  /** Label of the entry for "no model chosen"; without it there is no such entry to pick. */
  emptyLabel?: string;
  invalid?: boolean;
  hint?: string;
  onChange: (value: string) => void;
}) {
  const { t, format } = useTexts();
  const [filter, setFilter] = useState('');
  const query = filter.trim().toLowerCase();

  const visible = useMemo(
    () =>
      models.filter(
        ({ label, value: id }) =>
          !query || label.toLowerCase().includes(query) || id.toLowerCase().includes(query)
      ),
    [models, query]
  );

  // The choice stays listed even when the filter or the provider no longer has it;
  // otherwise the browser would show another model as if it were selected.
  const missing = value !== '' && !visible.some((model) => model.value === value);
  const label = models.find((model) => model.value === value)?.label ?? value;

  return (
    <div className="space-y-2">
      {models.length > FILTER_FROM && (
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
          <TextInput
            type="search"
            value={filter}
            aria-label={t.options.modelFilter}
            placeholder={t.options.modelFilter}
            onChange={(event) => setFilter(event.target.value)}
            className="pl-9"
          />
          <span role="status" className="sr-only">
            {query && format(t.options.modelsFound, { count: visible.length })}
          </span>
        </div>
      )}

      <Field label={t.options.modelLabel} hint={hint}>
        <Select
          value={value}
          invalid={invalid}
          disabled={models.length === 0 && !missing && !emptyLabel}
          onChange={(event) => onChange(event.target.value)}
        >
          {emptyLabel !== undefined ? (
            <option value="">{emptyLabel}</option>
          ) : (
            !value && <option value="">{t.options.selectModel}</option>
          )}
          {missing && <option value={value}>{label}</option>}
          {visible.map((model) => (
            <option key={model.value} value={model.value}>
              {model.label}
              {model.value === recommended ? ` (${t.options.recommended})` : ''}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}
