import type { DnaProfile } from '../dna/types.ts';
import { recommend, type DnaRec } from '../dna/recommend.ts';
import type { DnaFitness, Marker } from './plan.ts';

/**
 * The fitness inputs from the shared DNA API (docs/dna-integration.md, `recommend(profile, 'fitness')`): `fitness.repRange` and `fitness.emphasis` (ACTN3),
 * `fitness.recoveryDays` (AMPD1, TNF, SCN9A, FKBP5 ...) and `fitness.injuryPrevention` (GDF5, SCN9A, AMPD1 ...). Only strong or moderate evidence changes a default;
 * preliminary markers (COL5A1, IL6, TNC, PPARGC1A ...) are left out here and appear only as early evidence inside a Why?. No DNA, nothing tested: null.
 */
const WARM_UP_VALUES = new Set(['eccentric_tendon_loading', 'progressive_loading_and_warmup', 'gradual_load_progression', 'joint_loading_progression']);

const markers = (rs: DnaRec[]): Marker[] => {
  const seen = new Set<string>();
  const out: Marker[] = [];
  for (const r of rs) for (const w of r.why) { if (seen.has(w.markerId)) continue; seen.add(w.markerId); out.push({ id: w.markerId, gene: w.gene, genotype: w.genotype, evidence: w.evidence }); }
  return out;
};

/** "5-10 for strength blocks; ..." -> [5, 10] */
export function parseRepRange(v: string): [number, number] | null {
  const m = /^\s*(\d{1,2})\s*[-–]\s*(\d{1,2})/.exec(v);
  if (!m) return null;
  const a = Number(m[1]), b = Number(m[2]);
  return a >= 1 && b >= a && b <= 30 ? [a, b] : null;
}

export function dnaFitness(profile: DnaProfile | null | undefined): DnaFitness | null {
  if (!profile) return null;
  const { defaults } = recommend(profile, 'fitness');
  const out: DnaFitness = {};
  const repRec = defaults.find((r) => r.target === 'fitness.repRange');
  // the engine keeps the range text on the applied contribution (it is a `set` of a string, so it is not in `lists`)
  const range = repRec ? profile.contributions.filter((c) => c.target === 'fitness.repRange' && c.applied && c.evidence !== 'preliminary').map((c) => parseRepRange(String(c.value))).find((r) => r) : undefined;
  if (repRec && range) out.repRange = { min: range[0], max: range[1], markers: markers([repRec]) };
  const recov = defaults.find((r) => r.target === 'fitness.recoveryDays' && (r.num?.add ?? 0) > 0);
  if (recov) out.recovery = { markers: markers([recov]) };
  const warm = defaults.filter((r) => r.target === 'fitness.injuryPrevention' && WARM_UP_VALUES.has(String(r.value)));
  if (warm.length) out.warmUp = { markers: markers(warm) };
  const emph = defaults.filter((r) => r.target === 'fitness.emphasis' && (r.value === 'power' || r.value === 'endurance_volume'));
  if (emph.length === 1) out.emphasis = { kind: emph[0].value === 'power' ? 'power' : 'endurance', markers: markers(emph) };
  return out.repRange || out.recovery || out.warmUp || out.emphasis ? out : null;
}
