import { useMemo } from 'react';
import { useLog } from '../../lib/log';
import { useSettings } from '../../store/settings';
import { useProfile } from '../setup/profileStore.ts';
import { calorieBudget, workoutBonus, type CalorieBudget } from './calorieGoal.ts';
import { dayKeyOf } from './diary.ts';
import { useKnownWeightKg } from './useKnownWeight.ts';

/** The inputs of the automatic suggestion: profile height and age and goals, newest known weight. */
function useBody(ageYears?: number) {
  const profile = useProfile((s) => s.profile);
  const weightKg = useKnownWeightKg(profile?.weightKg);
  const age = ageYears ?? profile?.ageYears;
  const goals = profile?.goals;
  return useMemo(() => ({ ageYears: age, weightKg, heightCm: profile?.heightCm, goals }), [age, weightKg, profile?.heightCm, goals]);
}

/** Her goal for a day (default today): the shared place every calorie target is read from. */
export function useCalorieBudget(date: string = dayKeyOf(), ageYears?: number): CalorieBudget {
  const custom = useSettings((s) => s.calorieGoal);
  const body = useBody(ageYears);
  const weightKg = body.weightKg;
  const workouts = useLog('workouts', { date }).items;
  return useMemo(() => calorieBudget({ body, custom, bonus: workoutBonus(workouts, date, weightKg) }), [body, custom, workouts, date, weightKg]);
}

/** Goal without any workout allowance: for spans of many days (Review). */
export function useCalorieBase(): number {
  const custom = useSettings((s) => s.calorieGoal);
  const body = useBody();
  return useMemo(() => calorieBudget({ body, custom }).base, [custom, body]);
}
