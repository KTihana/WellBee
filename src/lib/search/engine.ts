import { fold, words } from './fold.ts';

export type GroupId = 'action' | 'nav' | 'dna' | 'foods' | 'logs' | 'recipes' | 'routines';
export const GROUP_ORDER: readonly GroupId[] = ['action', 'nav', 'dna', 'foods', 'logs', 'recipes', 'routines'];

/** One searchable thing. `terms` = extra searchable text (both languages, synonyms); never shown. */
export interface Entry {
  id: string;
  group: GroupId;
  title: string;
  subtitle?: string;
  terms?: string;
  /** Route to open (hash router path incl. query). */
  to?: string;
  /** Or run something (e.g. "Log water"). */
  run?: string;
  /** Lucide icon key; the UI maps it. */
  icon?: string;
}
export interface Hit { entry: Entry; score: number }

interface Indexed { entry: Entry; ws: string[]; title: string }
export interface Index { items: Indexed[] }

export const buildIndex = (entries: Entry[]): Index => ({
  items: entries.map((entry) => ({ entry, title: fold(entry.title), ws: words(`${entry.title} ${entry.subtitle ?? ''} ${entry.terms ?? ''}`) })),
});

/** Every query token must match a word (exact 3, prefix 2, substring of 3+ chars 1). Title-start bonus. */
export function searchIndex(index: Index, query: string, limit = 6): Hit[] {
  const tokens = words(query);
  if (!tokens.length) return [];
  const hits: Hit[] = [];
  for (const it of index.items) {
    let score = 0;
    for (const tk of tokens) {
      let best = 0;
      for (const w of it.ws) {
        const s = w === tk ? 3 : w.startsWith(tk) ? 2 : tk.length >= 3 && w.includes(tk) ? 1 : 0;
        if (s > best) best = s;
        if (best === 3) break;
      }
      if (!best) { score = 0; break; }
      score += best;
    }
    if (score) { if (it.title.startsWith(tokens[0])) score += 2; hits.push({ entry: it.entry, score }); }
  }
  return hits.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title)).slice(0, limit);
}
