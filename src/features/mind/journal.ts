import type { VentEntry } from '../../lib/db/entities.ts';

export const JOURNAL_SHOWN = 7;

/** Live entries, newest first; `needle` filters by text. */
export function journalList(items: readonly VentEntry[], needle: string): VentEntry[] {
  const n = needle.trim().toLowerCase();
  return items.filter((e) => !e.deletedAt && e.kind !== 'vent' && (!n || e.text.toLowerCase().includes(n))).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
}

/** The newest few shown on the card; a search shows every match. `more` says whether "Show all" is needed. */
export function journalShown(list: readonly VentEntry[], searching: boolean): { shown: VentEntry[]; more: boolean } {
  if (searching || list.length <= JOURNAL_SHOWN) return { shown: [...list], more: false };
  return { shown: list.slice(0, JOURNAL_SHOWN), more: true };
}
