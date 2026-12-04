import type { DnaProfile, DnaTrace, NumericTarget } from './types.ts';

/**
 * Resolving engine targets onto a baseline the app already has (docs/dna-engine.md: the engine emits modifiers per target,
 * `add`, `min`, `max`, `set`, each with a trace; consumers own the baseline). Never invents a rule:
 *   value = set ?? (baseline + add), then raised to `min` and capped at `max`.
 * A target is DNA-driven only when the result differs from the baseline. Pure: no DOM, no storage.
 */
/** The "Why?" payload of one DNA-driven number: baseline, result, and the evidence trail from the engine. */
export interface DnaAdjust {
  targetKey: string;
  baseline: number;
  amount: number;
  /** trace of every applied contribution (gene, rsID, genotype, evidence) */
  traces: DnaTrace[];
}

/** Resolve one engine target on a baseline (already in the app's unit). null = the engine did not change it. */
export function resolveOn(baseline: number, nt: NumericTarget | undefined, scale = 1): number | null {
  if (!nt || nt.setConflict) return null;
  let v = nt.set !== undefined ? nt.set * scale : baseline + nt.add * scale;
  if (nt.min !== undefined) v = Math.max(v, nt.min * scale);
  if (nt.max !== undefined) v = Math.min(v, nt.max * scale);
  v = Math.round(v * 10) / 10;
  return v === baseline ? null : v;
}

const tracesOf = (nt: NumericTarget): DnaTrace[] => nt.contributions.filter((c) => c.applied).map((c) => c.trace);

/** The DNA-driven value of `targetKey` on `baseline` (in the caller's unit, `scale` converts the engine unit), or null when DNA does not change it. */
export function adjustOf(profile: DnaProfile | null | undefined, targetKey: string, baseline: number, scale = 1): DnaAdjust | null {
  const nt = profile?.targets[targetKey];
  const amount = resolveOn(baseline, nt, scale);
  return nt && amount !== null ? { targetKey, baseline, amount, traces: tracesOf(nt) } : null;
}
