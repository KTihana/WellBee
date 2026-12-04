import type { DnaProfile } from '../dna/types.ts';

/** What the DNA profile means for the skin routine. Reads the evidence engine's output only (never raw genotypes). */
export interface SkinNote { gene: string; genotype: string; evidence: 'strong' | 'moderate' | 'preliminary'; /** the marker's own plain-language line from the marker database */ line?: string; caveat?: string }
export interface SkinDna {
  /** a buffer step (moisturiser around the eyes) before actives */
  buffer: boolean;
  /** introduce actives slowly: strong ones once a week */
  slowStart: boolean;
  /** minimum SPF, when a marker sets one */
  spfMin: number | null;
  notes: SkinNote[];
  /** the genes behind the buffer / slow start, for "Why?" */
  genes: string[];
}
export const NO_DNA: SkinDna = { buffer: false, slowStart: false, spfMin: null, notes: [], genes: [] };

/** Genes shown in "Skin and your DNA" (BNC2, OVOL1, BCMO1 as in the design), in this order. */
export const SKIN_GENES = ['BNC2', 'OVOL1', 'BCMO1'] as const;

export function skinDna(profile: DnaProfile | null): SkinDna {
  if (!profile) return NO_DNA;
  const usable = profile.markers.filter((m) => m.genotype !== undefined && (m.status === 'ok' || m.status === 'strand-flipped'));
  const notes: SkinNote[] = [];
  for (const g of SKIN_GENES) {
    const m = usable.find((x) => x.gene === g);
    if (m) notes.push({ gene: g, genotype: m.genotype!, evidence: m.evidence, line: m.interpretation, caveat: m.caveat });
  }
  // OVOL1 / BNC2 with at least one effect allele: buffer the under-eye area before acids and retinoids (BNC2 is preliminary evidence: a precaution, not a finding)
  const copies = (g: string) => usable.find((x) => x.gene === g)?.copies ?? 0;
  const slowEntries = (profile.lists['skin.routine'] ?? []).filter((e) => e.value === 'introduce_actives_slowly');
  const slow = slowEntries.length > 0;
  const genes = [...new Set([...['BNC2', 'OVOL1'].filter((g) => copies(g) >= 1), ...slowEntries.flatMap((e) => e.traces.map((t) => t.gene))])];
  const spf = profile.targets['skin.spfMin']?.min;
  return { buffer: genes.length > 0 || slow, slowStart: slow, spfMin: typeof spf === 'number' ? spf : null, notes, genes };
}
