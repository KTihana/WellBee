import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { genotypeFrequency } from './freq.ts';
import { plainEntry } from './plain.ts';
import { hiddenMarkerIds } from './view.ts';
import type { DbMarker } from './view.ts';

const DB = (markersJson as unknown as { markers: DbMarker[] }).markers;
const hidden = hiddenMarkerIds(DB);
const stateKeys = (m: DbMarker): string[] => {
  const g = (m as unknown as { genotypes: Record<string, { copies?: number } | string> }).genotypes;
  return m.type === 'haplotype' ? Object.keys(g) : [...new Set(Object.values(g).map((v) => String((v as { copies?: number }).copies)))];
};
const JARGON = /\b(rs\d{3,}|SNP|allele|genotype|GWAS)\b/i;

describe('plain-language copy for every shown marker', () => {
  const shown = DB.filter((m) => !hidden.has(m.id) && m.tier !== 'component' && m.type !== 'limitation');
  it('there are shown markers', () => expect(shown.length).toBeGreaterThan(300));
  for (const lang of ['en', 'hr']) {
    it(`${lang}: every shown marker has a topic and plain copy for every state it can show`, () => {
      for (const m of shown) {
        const e = plainEntry(m.id, lang);
        expect(e?.topic?.trim(), `${m.id} topic`).toBeTruthy();
        for (const k of stateKeys(m)) {
          const s = e?.states[k];
          expect(s, `${m.id} ${k}`).toBeTruthy();
          if (s && s !== 'typical') { expect(s.h.trim(), `${m.id} ${k} h`).toBeTruthy(); expect(s.w.trim(), `${m.id} ${k} w`).toBeTruthy(); }
        }
      }
    });
    it(`${lang}: no allele/rsID jargon and no fear wording on the main screen`, () => {
      for (const m of shown) for (const s of Object.values(plainEntry(m.id, lang)?.states ?? {})) {
        if (s === 'typical') continue;
        expect(`${s.h} ${s.w}`, m.id).not.toMatch(JARGON);
        expect(`${s.h} ${s.w}`, m.id).not.toMatch(/\b(you will develop|doomed|deadly|dangerous)\b/i);
        expect(s.h.split(/\s+/).length, `${m.id} headline length`).toBeLessThanOrEqual(12);
      }
    });
  }

  it('en: the commonest genotypes (40% or more of Europeans) are never called "above average" or "than most"', () => {
    const bad = /above average|than most|than average/i;
    for (const m of shown) {
      const pf = (m as unknown as { popFreq?: { eur?: number } }).popFreq?.eur;
      if (m.type === 'haplotype') continue;
      for (const k of stateKeys(m)) {
        const f = genotypeFrequency(pf, Number(k));
        const s = plainEntry(m.id, 'en')?.states[k];
        if (f !== null && f >= 0.4 && s && s !== 'typical') expect(`${s.h} ${s.w}`, `${m.id} ${k}`).not.toMatch(bad);
      }
    }
  });
});
