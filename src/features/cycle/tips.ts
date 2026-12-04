import type { Phase } from '../../lib/cycle.ts';

/** "This phase" tips: three short ones per phase. Copy lives in strings.ts (cycle.tips.<phase>.<kind>.text|why). */
export const TIP_KINDS = ['food', 'training', 'sleep'] as const;
export type TipKind = (typeof TIP_KINDS)[number];
export type Evidence = 'strong' | 'moderate' | 'emerging';

/**
 * Where a tip's evidence label comes from: an entry of docs/evidence (baseline.json "bl.*" or research.json "res.*") and its grade there.
 * A tip with no entry is labelled Emerging, whatever it says. tips.test.ts checks every id exists and the level matches the file's badge.
 */
export interface TipRef { id: string; level: Evidence }
const FIBRE: TipRef = { id: 'bl.nutr.fibre', level: 'strong' };
const IRON: TipRef = { id: 'bl.nutr.iron', level: 'strong' };
const REGULAR_SLEEP: TipRef = { id: 'res.sleep.regularity', level: 'moderate' };
const PHASE_TRAINING: TipRef = { id: 'res.cycle.training', level: 'emerging' };

export const TIP_REFS: Record<Phase, Record<TipKind, TipRef | null>> = {
  menstrual: { food: IRON, training: PHASE_TRAINING, sleep: null },
  follicular: { food: FIBRE, training: PHASE_TRAINING, sleep: REGULAR_SLEEP },
  ovulatory: { food: FIBRE, training: PHASE_TRAINING, sleep: null },
  luteal: { food: null, training: PHASE_TRAINING, sleep: REGULAR_SLEEP },
};

export const tipEvidence = (phase: Phase, kind: TipKind): Evidence => TIP_REFS[phase][kind]?.level ?? 'emerging';
