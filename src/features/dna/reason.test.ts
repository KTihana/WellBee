import { describe, expect, it } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { geneExplainer } from '../../lib/dna/explain.ts';
import { recommend, sectionOf, type DnaSection } from '../../lib/dna/recommend.ts';
import { buildDemoProfile } from './demo.ts';
import { itemsFromRecs } from './reasonItems.ts';
import { plainEntry } from './plain.ts';
import type { DbMarker } from './view.ts';

type M = DbMarker & { affects?: { effects: { target: string }[] }[] };
const DB = (markersJson as unknown as { markers: M[] }).markers;
const SECTIONS: DnaSection[] = ['nutrition', 'supplements', 'sleep', 'fitness', 'skincare', 'haircare', 'cycle', 'labs'];

/** the pieces the shared DnaReason block draws for a marker: what the gene does, and what each result means (EN + HR) */
function missingTexts(m: M): string[] {
  const out: string[] = [];
  for (const lang of ['en', 'hr']) {
    if (!geneExplainer(m.gene, lang)?.trim()) out.push(`${m.id} gene ${lang}`);
    const e = plainEntry(m.id, lang);
    const states = Object.entries(e?.states ?? {});
    if (!states.length) out.push(`${m.id} states ${lang}`);
    for (const [k, s] of states) if (s !== 'typical' && !(s.w?.trim() && s.h?.trim())) out.push(`${m.id} ${k} ${lang}`);
  }
  return out;
}

describe('DnaReason: every marker that can appear in a Why? has its plain texts in EN and HR', () => {
  const reachable = DB.filter((m) => (m.affects ?? []).some((a) => a.effects.some((e) => sectionOf(e.target))));
  it('there are reachable markers', () => expect(reachable.length).toBeGreaterThan(50));
  it('gene "what it does" and per-result "what it means" exist for all of them', () => {
    expect(reachable.flatMap(missingTexts)).toEqual([]);
  });
  it('a real (synthetic demo) profile: every marker behind a recommendation is covered', () => {
    const profile = buildDemoProfile(DB);
    let n = 0;
    for (const section of SECTIONS) {
      const r = recommend(profile, section);
      for (const it of [...itemsFromRecs(r.defaults), ...itemsFromRecs(r.early, true)]) {
        n++;
        const m = DB.find((x) => x.id === it.markerId)!;
        expect(missingTexts(m), it.markerId).toEqual([]);
      }
    }
    expect(n).toBeGreaterThan(5);
  });
});
