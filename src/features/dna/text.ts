import { userText } from './curation.ts';

/**
 * Marker texts: English in markers.json, Croatian in the parallel file markers.hr.json (merged into `i18n.hr` by loadMarkerDb).
 * Shape per marker: `{ caveat, populationNotes, genotypes: { <genotype key>: { label, interpretation } } }`.
 */
export type TextField = 'label' | 'interpretation' | 'caveat' | 'variant' | 'populationNotes';
export interface LangTexts extends Partial<Record<TextField, string>> { genotypes?: Record<string, { label?: string; interpretation?: string }>; /** source-title descriptions: English text in parentheses -> translation */ sourceNotes?: Record<string, string> }
export interface TextHost { i18n?: Partial<Record<string, LangTexts>>; genotype?: string; label?: string; interpretation?: string; caveat?: string; variant?: string; populationNotes?: string }

/** Long scientific sentences. In Croatian one without a translation is left out (never shown in English). Labels and variant notation (CC, C677T) are symbols and stay. */
const SENTENCES: TextField[] = ['interpretation', 'caveat', 'populationNotes'];

/** The engine appends this note to the APOE caveat when the e2/e4 call is unphased (src/lib/dna/composites.ts). */
const UNPHASED_EN = 'Unphased: the same SNP pattern is also compatible with e1/e3 (very rare); e2/e4 is the usual reading.';
const UNPHASED_HR: Record<string, string> = { hr: 'Nefazirano: isti obrazac SNP-ova podudara se i s e1/e3 (vrlo rijetko); e2/e4 je uobičajeno tumačenje.' };

function translated(m: TextHost, field: TextField, l: string): string | undefined {
  const tr = m.i18n?.[l];
  if (!tr) return undefined;
  if ((field === 'label' || field === 'interpretation') && m.genotype !== undefined) {
    // the engine writes two-letter calls in canonical order (ID), the database may key them the other way round (DI)
    const gs = tr.genotypes;
    const g = (gs?.[m.genotype] ?? (m.genotype.length === 2 ? gs?.[[...m.genotype].reverse().join('')] : undefined))?.[field];
    if (g) return g;
  }
  const t = tr[field];
  if (!t) return undefined;
  if (field === 'caveat' && m.caveat?.endsWith(UNPHASED_EN) && UNPHASED_HR[l]) return `${t} ${UNPHASED_HR[l]}`;
  return t;
}

/** Joins the Croatian texts (markers.hr.json, keyed by marker id) onto the marker DB as `i18n.hr`. */
export function mergeHr<T extends { id: string }>(markers: T[], texts: Record<string, LangTexts>): (T & TextHost)[] {
  const sourceNotes = (texts.$sourceNotes as unknown as Record<string, string> | undefined) ?? {};
  return markers.map((x) => ({ ...x, i18n: { hr: { ...texts[x.id], sourceNotes } } }));
}

/** A source title such as "Frosst 1995 Nat Genet (enzyme thermolability)": the citation stays, the description in parentheses is translated. */
export function sourceLabel(label: string, m: TextHost | undefined, lang: string): string {
  const notes = m?.i18n?.[lang.split('-')[0]]?.sourceNotes;
  return notes ? label.replace(/\(([^()]*)\)/g, (all, inner: string) => (notes[inner] ? `(${notes[inner]})` : all)) : label;
}

/** The ONE accessor for marker texts: language text when present; English otherwise, except long sentences in Croatian. */
export function markerText(m: TextHost | undefined, field: TextField, lang: string): string | undefined {
  if (!m) return undefined;
  const l = lang.split('-')[0];
  const t = translated(m, field, l);
  if (t) return t;
  if (l === 'hr' && SENTENCES.includes(field)) return undefined;
  const en = (m[field] as string | undefined) || undefined;
  return field === 'caveat' || field === 'interpretation' ? userText(en) : en;
}

/** Rule values are stable slugs ("folate_rich_legumes"); shown as readable text until translations exist. */
const ACRONYMS = new Set(['dna', 'rna', 'ppi', 'ssri', 'snri', 'nsaid', 'hla', 'ldl', 'hdl', 'bmi', 'inr', 'tsh', 'cpic', 'dha', 'epa', 'ala', 'pcos',
  'spf', 'uv', 'tpmt', 'dpyd', 'hfe', 'apoe', 'mthfr', 'nat2', 'g6pd', 'cyp', 'vkorc1', 'lct', 'fto', 'bp']);
export function humanize(slug: string): string {
  const words = slug.replace(/_/g, ' ').trim().split(/\s+/).filter(Boolean)
    .map((w) => (ACRONYMS.has(w) || /^[a-z]+\d+[a-z]*\d*$/.test(w) ? w.toUpperCase() : w));
  const s = words.join(' ');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}
/** Value text with an optional translation table (later: `dna.val.<slug>`); falls back to the humanised slug. */
export function valueText(slug: string, translate?: (slug: string) => string | undefined): string {
  return translate?.(slug) ?? humanize(slug);
}
