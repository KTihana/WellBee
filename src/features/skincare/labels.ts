import type { TFunction } from 'i18next';
import type { RoutineStep } from '../../lib/skin/routine.ts';

/** What a step is called: "Cleanse", "Retinoid", "Moisturise" ... (used when no shelf product backs it, and as the kicker in the guided routine). */
export function stepLabel(s: RoutineStep, t: TFunction): string {
  if (s.key === 'active') return t(`skin.type.${s.type}`);
  if (s.key === 'other') return t('skin.type.other');
  return t(`skin.step.${s.key}.name`);
}
