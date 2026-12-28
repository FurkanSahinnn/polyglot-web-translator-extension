import type { HistoryEntry } from '@/shared/types';

/** Offers the entries as a JSON download. */
export function exportHistory(entries: HistoryEntry[]): void {
  const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `polyglot-history-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoking straight away can cancel the download in some builds.
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
