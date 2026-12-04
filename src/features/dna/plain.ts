/**
 * Plain-language copy for every marker result: a short headline (h) and ONE sentence (w) per state, in EN and HR.
 * plain.<lang>.json: { [markerId]: { topic, states: { [key]: { h, w } | "typical" } } } where key is the effect-allele copy count
 * ("0" / "1" / "2") for single markers, or the exact genotype key for composites. The scientific texts in markers.json stay untouched.
 */
import plainEn from './plain.en.json';
import plainHr from './plain.hr.json';
import type { Row } from './view.ts';

export interface Plain { h: string; w: string }
type State = Plain | 'typical';
interface Entry { topic: string; states: Record<string, State> }
const DATA = { en: plainEn, hr: plainHr } as unknown as Record<'en' | 'hr', Record<string, Entry>>;
const TYPICAL = { en: { h: (t: string) => `${t}: typical`, w: 'Nothing unusual here.' }, hr: { h: (t: string) => `${t}: uobičajeno`, w: 'Ništa neobično.' } };

/** the key of a row's state inside plain.<lang>.json */
export const plainKey = (row: Pick<Row, 'composite' | 'copies' | 'genotype'>): string => (row.composite ? row.genotype : String(row.copies));

export function plainFor(row: Pick<Row, 'id' | 'composite' | 'copies' | 'genotype'>, lang: string): Plain | null {
  const l = lang === 'hr' ? 'hr' : 'en';
  const e = DATA[l][row.id];
  const s = e?.states[plainKey(row)];
  if (!s) return null;
  return s === 'typical' ? { h: TYPICAL[l].h(e.topic), w: TYPICAL[l].w } : s;
}

/** every state key a marker's genotypes can produce (used by the coverage test) */
export function plainEntry(id: string, lang: string): Entry | undefined { return DATA[lang === 'hr' ? 'hr' : 'en'][id]; }

/** the plain state of this result is "nothing unusual" (never worth listing in the Overview) */
export function isTypical(row: Pick<Row, 'id' | 'composite' | 'copies' | 'genotype'>): boolean {
  return DATA.en[row.id]?.states[plainKey(row)] === 'typical';
}
