import { hasData, phaseOn, type CycleModel, type Phase } from '../../lib/cycle.ts';
import type { Evidence } from './tips.ts';

/**
 * One small phase tip per tab (Nutrition, Fitness, Sleep, Skincare). Only where docs/evidence backs it; no entry = no tip.
 * `source` is the evidence item the Why? leans on (docs/evidence/research.json); `evidence` is the honest level for the phase claim.
 * Copy: cycle.tab.<tab>.<phase>.text | why (phaseStrings.ts).
 */
export const TIP_TABS = ['nutrition', 'fitness', 'sleep', 'skincare'] as const;
export type TipTab = (typeof TIP_TABS)[number];
export interface PhaseTipDef { evidence: Evidence; source: string }

export const PHASE_TIPS: Record<TipTab, Partial<Record<Phase, PhaseTipDef>>> = {
  nutrition: {
    menstrual: { evidence: 'moderate', source: 'res.nutr.iron-veg' },
    luteal: { evidence: 'emerging', source: 'res.nutr.fibre' },
  },
  fitness: {
    menstrual: { evidence: 'emerging', source: 'res.cycle.training' },
    follicular: { evidence: 'emerging', source: 'res.cycle.strength' },
    ovulatory: { evidence: 'emerging', source: 'res.cycle.strength' },
    luteal: { evidence: 'emerging', source: 'res.cycle.training' },
  },
  sleep: {
    luteal: { evidence: 'emerging', source: 'res.sleep.regularity' },
  },
  skincare: {
    luteal: { evidence: 'emerging', source: 'res.skin.sleep' },
  },
};

export interface PhaseTipPick extends PhaseTipDef { tab: TipTab; phase: Phase }

/** The tip to show on `tab` today, or null: no cycle data, pregnancy mode "pregnant" (tracking paused), or nothing backed for this phase. */
export function selectPhaseTip(tab: TipTab, model: CycleModel, paused: boolean): PhaseTipPick | null {
  if (paused || !hasData(model)) return null;
  const info = phaseOn(model, model.today);
  const def = info && PHASE_TIPS[tab][info.phase];
  return info && def ? { ...def, tab, phase: info.phase } : null;
}
