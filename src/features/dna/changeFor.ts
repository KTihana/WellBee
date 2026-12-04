import type { DnaProfile } from '../../lib/dna/types.ts';
import { buildChanges } from './view.ts';

/** A marker behind one DNA change, as the badge shows it. */
export interface DnaMarkerRef { id: string; gene: string; genotype: string; evidence: 'strong' | 'moderate' | 'preliminary' }

const cache = new WeakMap<DnaProfile, Map<string, DnaMarkerRef[]>>();

/** target -> markers, from the very same lines "What my DNA changed" lists (buildChanges), so badges and the list always agree. */
function index(profile: DnaProfile): Map<string, DnaMarkerRef[]> {
  let out = cache.get(profile);
  if (out) return out;
  out = new Map();
  for (const g of buildChanges(profile)) {
    for (const line of g.lines) {
      const refs = out.get(line.target) ?? [];
      for (const id of line.markerIds) {
        if (refs.some((r) => r.id === id)) continue;
        const c = profile.contributions.find((x) => x.applied && x.markerId === id && x.target === line.target);
        if (c) refs.push({ id, gene: c.trace.gene, genotype: c.trace.genotype, evidence: c.trace.evidence });
      }
      out.set(line.target, refs);
    }
  }
  cache.set(profile, out);
  return out;
}

/** The markers whose genotype changed `target` (an engine target key such as `nutrition.targets.waterMl`); [] when DNA changed nothing. */
export function dnaChangeFor(profile: DnaProfile | null | undefined, target: string): DnaMarkerRef[] {
  return profile ? index(profile).get(target) ?? [] : [];
}
