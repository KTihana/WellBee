import { useMemo } from 'react';
import { nutritionExtras } from '../../lib/dna/recommend.ts';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { useDnaRecs } from '../dna/useDnaRecs.ts';
import { useSettings } from '../../store/settings';
import { dietOf } from '../../lib/diet.ts';
import { useProfile } from '../setup/profileStore.ts';
import { applyVegTargets, isVegetarian } from './vegFocus.ts';
import { applyDnaTargets } from './dnaTargets.ts';
import { dailyTargets } from './targets.ts';
import { useCalorieBudget } from './useCalorieBudget.ts';
import { useKnownWeightKg } from './useKnownWeight.ts';

/** Daily targets for a day (default today): defaults for her age and weight, DNA-driven where the engine resolves them, plus the caffeine cap. Shared by the summary and the history Details. */
export function useNutrientTargets(date: string | undefined, ageYears?: number, profileKg?: number) {
  const budget = useCalorieBudget(date, ageYears);
  const dnaProfile = useDnaTargetProfile();
  const weightKg = useKnownWeightKg(profileKg);
  // DNA-driven targets (choline, folate, ...) replace the defaults where the engine resolves them; without DNA nothing changes
  const base = useMemo(() => applyDnaTargets(dailyTargets({ ageYears, weightKg, kcal: budget.total }), dnaProfile), [ageYears, weightKg, budget.total, dnaProfile]);
  const pregnant = useSettings((s) => s.pregnancy) !== 'off';
  const recs = useDnaRecs('nutrition');
  // caffeine cap, free-sugar cap and EPA+DHA aim: only where DNA moves them (no DNA -> nothing at all)
  const extras = useMemo(() => nutritionExtras(dnaProfile, { kcal: base.targets.kcal?.amount, pregnant }), [dnaProfile, base.targets.kcal?.amount, pregnant]);
  const diet = useProfile((s) => dietOf(s.profile));
  const veg = isVegetarian(diet);
  const { targets, dna } = useMemo(() => {
    const c = extras.caffeineMgMax;
    const withCaf = !c ? base : {
      targets: { ...base.targets, caffeine: { amount: c.amount, kind: 'max' as const, baselineId: 'bl.nutr.caffeine' } },
      dna: { ...base.dna, caffeine: { targetKey: 'nutrition.targets.caffeineMgMax', baseline: c.baseline, amount: c.amount, traces: [] } },
    };
    return { targets: applyVegTargets(withCaf.targets, withCaf.dna, diet), dna: withCaf.dna };
  }, [base, extras.caffeineMgMax, diet]);
  return { budget, weightKg, dnaProfile, targets, dna, extras, recs, veg };
}
