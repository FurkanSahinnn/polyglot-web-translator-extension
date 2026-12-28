import { API_PROVIDER_IDS, LOCAL_PROVIDER_IDS, PROVIDERS } from '../constants';
import { interpolate, type TranslationKeys } from '../i18n';
import type { Readiness } from '../readiness';
import type { ProviderType } from '../types';
import { Select } from '../ui';

interface ProviderPickerProps {
  id: string;
  value: ProviderType;
  readiness: Record<ProviderType, Readiness>;
  describedBy?: string;
  onChange: (provider: ProviderType) => void;
  t: TranslationKeys;
}

/** Every provider, grouped; the ones that cannot translate yet say why. */
export function ProviderPicker({
  id,
  value,
  readiness,
  describedBy,
  onChange,
  t
}: ProviderPickerProps) {
  const options = (providers: ProviderType[]) =>
    providers.map((provider) => (
      <option key={provider} value={provider} disabled={!readiness[provider].ready}>
        {/* The reason for the chosen one is spelled out below the form. */}
        {provider === value
          ? PROVIDERS[provider].displayName
          : optionLabel(provider, readiness[provider], t)}
      </option>
    ));

  return (
    <Select
      id={id}
      value={value}
      aria-describedby={describedBy}
      onChange={(event) => onChange(event.target.value as ProviderType)}
      className="h-9 text-ellipsis py-0"
    >
      <optgroup label={t.translator.groupLocal}>{options(LOCAL_PROVIDER_IDS)}</optgroup>
      <optgroup label={t.translator.groupApi}>{options(API_PROVIDER_IDS)}</optgroup>
    </Select>
  );
}

function optionLabel(provider: ProviderType, readiness: Readiness, t: TranslationKeys): string {
  const name = PROVIDERS[provider].displayName;
  if (readiness.ready) return name;
  const reasons: Record<string, string> = t.translator.reasons;
  return interpolate(t.translator.unavailableOption, {
    provider: name,
    reason: reasons[readiness.reason ?? ''] ?? t.translator.reasonOther
  });
}
