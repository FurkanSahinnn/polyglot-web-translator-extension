import { COMMON_LANGUAGES } from '@/shared/constants';
import { Field, Select } from '@/shared/ui';
import { useTexts } from '../i18n';

/** What to translate into. */
export function LanguageSelect({
  value,
  onChange
}: {
  value: string;
  onChange: (code: string) => void;
}) {
  const { t } = useTexts();
  return (
    <Field label={t.options.targetLanguage}>
      <Select value={value} onChange={(event) => onChange(event.target.value)}>
        {COMMON_LANGUAGES.map(({ code }) => (
          <option key={code} value={code}>
            {t.languages[code]}
          </option>
        ))}
      </Select>
    </Field>
  );
}
