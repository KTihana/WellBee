import type { Bilingual, CatalogKind, KnowledgeEntry, KnowledgeSource } from './types.ts';

let cache: Promise<KnowledgeEntry[]> | null = null;
/** The ingredient knowledge base (lazy: its own chunk, loaded the first time a product is shown). */
export function loadKnowledge(): Promise<KnowledgeEntry[]> {
  cache ??= import('../../data/products/ingredients.json').then((m) => (m.default as { items: KnowledgeEntry[] }).items);
  return cache;
}

/** Lowercase, no accents, every run of non-letters/digits is one space: "Parfum (Fragrance)" -> "parfum fragrance". */
export function normName(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

interface Index { exact: Map<string, KnowledgeEntry>; phrases: { padded: string; entry: KnowledgeEntry }[] }
const indexes = new WeakMap<KnowledgeEntry[], Index>();
function indexOf(entries: KnowledgeEntry[]): Index {
  let ix = indexes.get(entries);
  if (!ix) {
    ix = { exact: new Map(), phrases: [] };
    for (const e of entries) for (const raw of e.names) {
      const exact = raw.startsWith('=');
      const n = normName(exact ? raw.slice(1) : raw);
      if (exact) ix.exact.set(n, e); else { ix.phrases.push({ padded: ` ${n} `, entry: e }); if (!ix.exact.has(n)) ix.exact.set(n, e); }
    }
    ix.phrases.sort((a, b) => b.padded.length - a.padded.length); // the most specific name wins
    indexes.set(entries, ix);
  }
  return ix;
}

/** The ingredient names to try: the whole text, the text without brackets, and what is inside the brackets ("Aqua (Water)"). */
const candidates = (name: string): string[] => {
  const out = new Set<string>([normName(name)]);
  const outside = normName(name.replace(/\([^)]*\)/g, ' '));
  if (outside) out.add(outside);
  for (const m of name.matchAll(/\(([^)]*)\)/g)) { const n = normName(m[1]); if (n) out.add(n); }
  return [...out];
};

/** What we know about one ingredient on a product of this kind, or null. Whole-word match, so "Polyglyceryl" never counts as glycerin. */
export function knowledgeFor(name: string, kind: CatalogKind, entries: KnowledgeEntry[]): KnowledgeEntry | null {
  const ix = indexOf(entries);
  const ok = (e: KnowledgeEntry) => e.kind === 'both' || e.kind === kind;
  const cands = candidates(name);
  for (const c of cands) { const e = ix.exact.get(c); if (e && ok(e)) return e; }
  for (const c of cands) {
    const padded = ` ${c} `;
    for (const p of ix.phrases) if (ok(p.entry) && padded.includes(p.padded)) return p.entry;
  }
  return null;
}

export const text = (b: Bilingual, lang: string): string => (lang.startsWith('hr') ? b.hr : b.en);

/** A link to open for one source. */
export function sourceUrl(s: KnowledgeSource): string { return s.url ?? `https://pubmed.ncbi.nlm.nih.gov/${s.pmid}/`; }
export function sourceLabel(s: KnowledgeSource): string { return s.label ?? 'PubMed'; }
