import type { DnaFitness, Marker } from '../../lib/fitness/plan.ts';

/** The training tips the DNA engine really backs: rep range (ACTN3), joint care (GDF5 and other tendon / joint markers), recovery. Nothing else is invented. */
export interface Tip { id: 'rep' | 'joint' | 'rest'; marker: Marker; min?: number; max?: number; /** has an Add button */ addable: boolean }

/** "ACTN3 GG" (long genotypes show the gene only). */
export const chipText = (m: Marker): string => (m.genotype.length <= 3 ? `${m.gene} ${m.genotype}` : m.gene);

export function tipsFor(dna: DnaFitness | null): Tip[] {
  const out: Tip[] = [];
  if (dna?.repRange?.markers[0]) out.push({ id: 'rep', marker: dna.repRange.markers[0], min: dna.repRange.min, max: dna.repRange.max, addable: true });
  if (dna?.warmUp?.markers[0]) out.push({ id: 'joint', marker: dna.warmUp.markers[0], addable: true });
  if (dna?.recovery?.markers[0]) out.push({ id: 'rest', marker: dna.recovery.markers[0], addable: false });
  return out;
}

/** Exercises worth adding because of a gene: shown as "Picked for your DNA" in the routine builder. */
export function dnaPicks(dna: DnaFitness | null): { exerciseId: string; marker: Marker }[] {
  const out: { exerciseId: string; marker: Marker }[] = [];
  const rep = dna?.repRange?.markers[0]; const joint = dna?.warmUp?.markers[0];
  if (rep) out.push({ exerciseId: 'hip-thrust', marker: rep });
  if (joint) out.push({ exerciseId: 'dumbbell-romanian-deadlift', marker: joint }, { exerciseId: 'leg-press', marker: joint });
  return out;
}
