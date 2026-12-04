import { useMemo } from 'react';
import { useLog } from '../../lib/log';
import { phaseOn } from '../../lib/cycle.ts';
import { useCycle } from '../cycle/store.ts';
import '../mind/careStrings.ts';
import { buildPatterns, type Pattern } from '../../lib/habitPatterns.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow.ts';
import { buildPeriodReview, earliestDay, mergeWeights, periodRange, type PeriodInput, type PeriodReview, type Span } from './period.ts';

/** Every log the period review reads, live. */
export function usePeriodInput(): PeriodInput {
  const today = dayKeyOf(useNow());
  const food = useLog('foodLog').items, water = useLog('waterLog').items, sleep = useLog('sleepLog').items, mood = useLog('moodLog').items, workouts = useLog('workouts').items;
  const activity = useLog('activityLog').items, body = useLog('bodyLog').items, periods = useLog('periods').items, cycleDays = useLog('cycleDays').items;
  const readings = useLog('homeReadings').items, labs = useLog('labs').items, supplements = useLog('supplements').items, calItems = useLog('calendarItems').items;
  const completions = useLog('calendarCompletions').items, goals = useLog('goals').items, experiments = useLog('experiments').items, practice = useLog('practiceLog').items, changes = useLog('changes').items;
  const weights = useMemo(() => mergeWeights(body, changes), [body, changes]);
  return useMemo(() => ({ today, food, water, sleep, mood, workouts, activity, body, periods, cycleDays, readings, labs, supplements, calItems, completions, goals, experiments, practice, weights }),
    [today, food, water, sleep, mood, workouts, activity, body, periods, cycleDays, readings, labs, supplements, calItems, completions, goals, experiments, practice, weights]);
}

/** The review of one week or month (offset 0 = this one, -1 = the one before ...), the earliest day with data, and its habit patterns (month). */
export function usePeriodReview(span: Span, offset: number): { review: PeriodReview; input: PeriodInput; earliest?: string; patterns: Pattern[] } {
  const input = usePeriodInput();
  const mindRows = useLog('mindLog').items, { model } = useCycle(), practice = useLog('practiceLog').items, habitLog = useLog('habitLog').items, dreams = useLog('dreams').items;
  const range = useMemo(() => periodRange(span, input.today, offset), [span, input.today, offset]);
  const review = useMemo(() => buildPeriodReview(input, range), [input, range]);
  const earliest = useMemo(() => earliestDay(input), [input]);
  const patterns = useMemo(() => (span === 'month' ? buildPatterns({ today: range.upTo, habits: habitLog, practice, sleep: input.sleep, dreams, mood: input.mood, readings: input.readings, cycleDays: input.cycleDays, food: input.food, focus: mindRows, workouts: input.workouts, phaseOf: (d) => phaseOn(model, d)?.phase }) : []), [span, range.upTo, habitLog, practice, dreams, input, mindRows, model]);
  return { review, input, earliest, patterns };
}
