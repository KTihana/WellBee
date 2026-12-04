import { useMemo } from 'react';
import { useCalorieBase } from '../nutrition/useCalorieBudget.ts';
import { useLog } from '../../lib/log';
import { useDnaRecs } from '../dna/useDnaRecs.ts';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { applyDnaTargets } from '../nutrition/dnaTargets.ts';
import { dailyTargets } from '../nutrition/targets.ts';
import { dnaForNutrient } from '../recipes/suggest.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow.ts';
import { buildReview, type Review, type Span } from './review.ts';

/** The review of a span from the logs on this device, plus the DNA food preferences behind its nutrient focus (if any). */
export function useReview(span: Span) {
  const today = dayKeyOf(useNow());
  const food = useLog('foodLog').items;
  const water = useLog('waterLog').items;
  const sleep = useLog('sleepLog').items;
  const mood = useLog('moodLog').items;
  const workouts = useLog('workouts').items;
  const habitLog = useLog('habitLog').items, dreams = useLog('dreams').items, readings = useLog('homeReadings').items, cycleDays = useLog('cycleDays').items;
  const habits = useMemo(() => ({ habits: habitLog, dreams, readings, cycleDays }), [habitLog, dreams, readings, cycleDays]);
  const calBase = useCalorieBase();
  const dnaProfile = useDnaTargetProfile();
  const recs = useDnaRecs('nutrition').defaults;
  const targets = useMemo(() => applyDnaTargets(dailyTargets({ kcal: calBase }), dnaProfile).targets, [dnaProfile, calBase]);
  const review: Review = useMemo(() => buildReview({ today, span, food, water, sleep, mood, workouts, targets, habits }), [today, span, food, water, sleep, mood, workouts, targets, habits]);
  const dna = review.focus?.k === 'gap' ? dnaForNutrient(recs, review.focus.nutrient) : [];
  return { review, dna, today };
}
