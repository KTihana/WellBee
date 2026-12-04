import type { DnaRec, DnaSource } from '../../lib/dna/recommend.ts';

type Evidence = 'strong' | 'moderate' | 'preliminary';

/** One DNA marker behind a recommendation. `markerId` may be omitted (it is looked up by gene + genotype in the profile). */
export interface ReasonItem {
  markerId?: string; gene: string; genotype: string; rsid?: string; evidence: Evidence; sources?: DnaSource[];
  /** badge text instead of the evidence word (e.g. "weak evidence") */
  evidenceLabel?: string;
  /** "what it changes here" in this screen's words; else derived from the recommendation (target + value) */
  change?: string;
  rec?: Pick<DnaRec, 'target' | 'op' | 'value'>;
}

/** The markers behind recommendations, once each (a marker behind several recommendations keeps the first), as reason items. */
export function itemsFromRecs(recs: DnaRec[], early = false): ReasonItem[] {
  const seen = new Set<string>();
  return recs.flatMap((r) => r.why.map((w): ReasonItem => ({ markerId: w.markerId, gene: w.gene, genotype: w.genotype, rsid: w.rsids[0], evidence: early ? 'preliminary' : w.evidence, sources: w.sources, rec: r })))
    .filter((i) => (seen.has(i.markerId!) ? false : (seen.add(i.markerId!), true)));
}
