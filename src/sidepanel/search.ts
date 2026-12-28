import type { HistoryEntry } from '@/shared/types';

/**
 * Lower case without accents, the same in every interface language: a plain
 * `toLowerCase` never matches "IĞDIR" with "ığdır", and searching for "cafe"
 * should find "café".
 */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}

export function searchHistory(entries: HistoryEntry[], query: string): HistoryEntry[] {
  const wanted = fold(query.trim());
  if (!wanted) return entries;
  return entries.filter(
    (entry) => fold(entry.originalText).includes(wanted) || fold(entry.translation).includes(wanted)
  );
}
