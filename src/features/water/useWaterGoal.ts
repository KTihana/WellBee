import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { useSettings } from '../../store/settings';
import { goalGlasses } from './glasses.ts';
import { dnaWaterGoal } from './dnaGoal.ts';
import { dnaChangeFor, type DnaMarkerRef } from '../dna/changeFor.ts';
import { WATER_TARGET } from './dnaGoal.ts';

/** Daily water goal in glasses: her own setting wins; else the DNA-driven default when DNA resolves one; else the EFSA default. */
export function useWaterGoal(): { glasses: number; manual: boolean; dna: { markers: DnaMarkerRef[]; from: number } | null } {
  const setting = useSettings((s) => s.waterGoalGlasses);
  const profile = useDnaTargetProfile();
  const manual = !!setting && setting > 0;
  const d = manual ? null : dnaWaterGoal(profile);
  return { glasses: d ? d.glasses : goalGlasses(setting), manual, dna: d && d.glasses !== goalGlasses(null) ? { markers: dnaChangeFor(profile, WATER_TARGET), from: goalGlasses(null) } : null };
}
