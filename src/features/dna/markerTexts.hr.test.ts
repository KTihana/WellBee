import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import markersHr from '../../data/dna/markers.hr.json';
import { buildDemoProfile } from './demo.ts';
import { SENTENCE_SPLIT, userSentences, userText } from './curation.ts';
import { markerText, mergeHr, sourceLabel } from './text.ts';
import type { LangTexts } from './text.ts';
import { buildView } from './view.ts';
import type { DbMarker } from './view.ts';

const RAW = (markersJson as unknown as { markers: (DbMarker & { sources?: { label: string }[]; genotypes: Record<string, string | { label?: string; interpretation?: string }> })[] }).markers;
const HR = markersHr as unknown as Record<string, LangTexts>;
const DB = mergeHr(RAW as DbMarker[], HR) as DbMarker[];
const UNPHASED = 'Unphased: the same SNP pattern is also compatible with e1/e3 (very rare); e2/e4 is the usual reading.';

describe('Croatian marker texts (markers.hr.json)', () => {
  it('every displayed marker text has a Croatian text (caveat, genotype interpretations, labels, variant notes, source descriptions)', () => {
    const missing: string[] = [];
    const prose = /\b[a-z]{3,}\b/;
    for (const m of RAW) {
      const h = HR[m.id];
      if (userText(m.caveat) && !h?.caveat?.trim()) missing.push(`${m.id}.caveat`);
      if (m.populationNotes && !h?.populationNotes?.trim()) missing.push(`${m.id}.populationNotes`);
      if (m.variant && prose.test(m.variant) && !h?.variant?.trim()) missing.push(`${m.id}.variant`);
      for (const [k, g] of Object.entries(m.genotypes)) {
        const en = typeof g === 'string' ? g : g.interpretation;
        if (userText(en) && !h?.genotypes?.[k]?.interpretation?.trim()) missing.push(`${m.id}.${k}.interpretation`);
        if (typeof g !== 'string' && g.label && !h?.genotypes?.[k]?.label?.trim()) missing.push(`${m.id}.${k}.label`);
      }
      for (const src of m.sources ?? []) for (const inner of [...src.label.matchAll(/\(([^()]*)\)/g)].map((x) => x[1])) {
        if (/\b[a-z]{4,}\b/.test(inner) && !(HR.$sourceNotes as unknown as Record<string, string>)[inner]) missing.push(`${m.id}.source(${inner})`);
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });
  it('the Croatian texts carry the same sentences as the displayed English ones (developer notes removed from both)', () => {
    const bad: string[] = [];
    for (const m of RAW) {
      const check = (en: string | undefined, hr: string | undefined, where: string) => {
        if (!en || !hr) return;
        if (hr.split(SENTENCE_SPLIT).length !== userSentences(en).length) bad.push(where);
      };
      check(m.caveat, HR[m.id]?.caveat, `${m.id}.caveat`);
      for (const [k, g] of Object.entries(m.genotypes)) check(typeof g === 'string' ? g : g.interpretation, HR[m.id]?.genotypes?.[k]?.interpretation, `${m.id}.${k}`);
    }
    expect(bad).toEqual([]);
  });
  it('no developer or engine note is shown in English either', () => {
    const left: string[] = [];
    for (const m of RAW) {
      const texts = [m.caveat, ...Object.values(m.genotypes).map((g) => (typeof g === 'string' ? g : g.interpretation))];
      for (const t of texts) { const u = userText(t); if (u && /\bengine\b|ldGroup|\bseed\b|Hold-out|\bcurat|palindromic|forward-strand|MyHeritage|counted once|\bapp\b/i.test(u)) left.push(`${m.id}: ${u.slice(0, 80)}`); }
    }
    expect(left).toEqual([]);
  });
  it('translates the description in a source title and keeps the citation', () => {
    const m = DB.find((x) => x.id === 'rs1801133')!;
    expect(sourceLabel('Frosst 1995 Nat Genet (enzyme thermolability)', m, 'hr')).toBe('Frosst 1995 Nat Genet (termolabilnost enzima)');
    expect(sourceLabel('Frosst 1995 Nat Genet (enzyme thermolability)', m, 'en')).toBe('Frosst 1995 Nat Genet (enzyme thermolability)');
  });
  it('has no entries for markers or genotypes that do not exist', () => {
    const byId = new Map(RAW.map((m) => [m.id, m]));
    const orphans: string[] = [];
    for (const [id, h] of Object.entries(HR)) {
      if (id === '$sourceNotes') continue;
      const m = byId.get(id);
      if (!m) { orphans.push(id); continue; }
      for (const k of Object.keys(h.genotypes ?? {})) if (!(k in m.genotypes)) orphans.push(`${id}.${k}`);
    }
    expect(orphans).toEqual([]);
  });
  it('is Croatian: no English sentence slipped in, decimal commas', () => {
    const { $sourceNotes, ...marks } = HR as unknown as Record<string, unknown> & { $sourceNotes: Record<string, string> };
    const text = JSON.stringify(marks) + Object.values($sourceNotes).join(' ');
    expect(text).not.toMatch(/\b(the|with|which|allele frequency|about \d)\b/);
    expect(text).not.toMatch(/\d\.\d+ ?(%|mmol|kg|mg|SD|year)/);
  });
  it('markerText picks the genotype text, then the marker text, and never falls back to English in hr', () => {
    const m = DB.find((x) => x.id === 'rs1801133')!;
    const row = { ...m, genotype: 'AG', interpretation: 'About 65% of typical enzyme activity; usually no clinical effect when folate intake is adequate.', caveat: m.caveat };
    expect(markerText(row, 'interpretation', 'hr')).toMatch(/^Oko 65 %/);
    expect(markerText(row, 'interpretation', 'en')).toBe(row.interpretation);
    expect(markerText(row, 'label', 'hr')).toBe('CT (jedna kopija)');
    expect(markerText(row, 'caveat', 'hr')).toMatch(/^Česta varijanta/);
    expect(markerText({ ...row, genotype: 'ZZ' }, 'interpretation', 'hr')).toBeUndefined();
  });
  it('appends the Croatian note to the APOE caveat when the call is unphased', () => {
    const apoe = DB.find((x) => x.id === 'APOE_haplotype')!;
    const row = { ...apoe, genotype: 'e2/e4', caveat: [apoe.caveat, UNPHASED].join(' ') };
    expect(markerText(row, 'caveat', 'hr')).toMatch(/Nefazirano: isti obrazac/);
  });
  it('the demo profile shows Croatian for every row, with no English sentence left out', () => {
    const view = buildView(buildDemoProfile(DB), DB);
    expect(view.rows.length).toBeGreaterThan(50);
    const gaps = view.rows.flatMap((r) => [
      userText(r.interpretation) && !markerText(r, 'interpretation', 'hr') ? `${r.id}:${r.genotype}:interpretation` : '',
      userText(r.caveat) && !markerText(r, 'caveat', 'hr') ? `${r.id}:caveat` : '',
    ]).filter(Boolean);
    expect(gaps).toEqual([]);
  });
});
