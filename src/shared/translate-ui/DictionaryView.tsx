import type { TranslationKeys } from '../i18n';
import type { DictionaryEntry } from '../types';

interface DictionaryViewProps {
  entry: DictionaryEntry;
  sourceLang?: string;
  targetLang: string;
  labels: TranslationKeys['dictionary'];
}

/**
 * A looked-up word. Meanings are in the target language, everything else in the
 * source language. Rows the model left out are not shown.
 */
export function DictionaryView({ entry, sourceLang, targetLang, labels }: DictionaryViewProps) {
  const classes = entry.partsOfSpeech
    ?.map(({ pos, forms }) => {
      const name = labels.pos[pos] ?? labels.pos.other;
      return forms ? `${name} (${forms})` : name;
    })
    .join(', ');

  const rows = [
    { label: labels.pronunciation, value: entry.pronunciation },
    { label: labels.partOfSpeech, value: classes },
    { label: labels.synonyms, value: entry.synonyms?.join(', '), lang: sourceLang },
    { label: labels.antonyms, value: entry.antonyms?.join(', '), lang: sourceLang }
  ].filter((row) => row.value);

  return (
    <div className="space-y-2">
      <p
        dir="auto"
        lang={targetLang}
        className="break-anywhere text-[15px] font-medium leading-relaxed text-slate-900 dark:text-slate-100"
      >
        {entry.meanings.join(', ')}
      </p>
      {rows.length > 0 && (
        <dl className="space-y-1.5 text-[13px] leading-relaxed">
          {rows.map((row) => (
            <div key={row.label}>
              <dt className="text-xs text-slate-600 dark:text-slate-400">{row.label}</dt>
              <dd
                dir="auto"
                lang={row.lang}
                className="break-anywhere text-slate-800 dark:text-slate-200"
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
