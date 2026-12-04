import { useEffect, useMemo } from 'react';
import { logService, useLog } from '../../lib/log';
import { nightmareToTag } from './dreamNotes.ts';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { sleepTargets } from '../../lib/dna/recommend.ts';
import { buildRows, insights, type Inputs } from '../../lib/sleep-insights.ts';
import { dreamLinks } from '../../lib/dream-links.ts';
import { useSleepGoal } from './useSleepGoal.ts';
import { dnaNumber, sleepWindow, usualTimes, type SleepWindow, type Usual } from '../../lib/sleep.ts';
import { setCaffeineCutoff } from './caffeineHint.ts';
import { dayKey } from '../water/water.ts';
import { DEFAULT_PROFILE, useProfile } from '../setup/profileStore.ts';
import { useSectionOn } from '../../lib/sections.ts';

/** Every sleep entry (nights and naps), newest data last in the list order of the repo. Small (one row per night). */
export function useSleepLog() { return useLog('sleepLog'); }

/** Her usual bed / wake: the median of the last 14 nights with times, else the profile defaults (23:00 / 07:00). */
export function useUsual(): Usual {
  const { items } = useSleepLog();
  const profile = useProfile((s) => s.profile);
  const goal = useSleepGoal();
  return useMemo(() => usualTimes(items, { bedTime: profile?.bedTime ?? (profile ? undefined : DEFAULT_PROFILE.bedTime), wakeTime: profile?.wakeTime ?? DEFAULT_PROFILE.wakeTime }, dayKey(), goal), [items, profile, goal]);
}

/**
 * The sleep window from her usual times and the DNA sleep targets (chronotype shift, caffeine cutoff, last-meal cutoff).
 * With no DNA profile it uses the house rules and defaults. Cycle phase: not applied (no rule is defined yet, see lib/sleep.ts).
 */
export function useSleepWindow(): { window: SleepWindow; usual: Usual } {
  const usual = useUsual();
  const profile = useDnaTargetProfile();
  const window = useMemo(() => sleepWindow({
    usual,
    dna: sleepTargets(profile, dnaNumber),
  }), [usual, profile]);
  return { window, usual };
}

/** Everything the insights and the dream context read: nights, evening meals, mood, workouts, periods, her usual bedtime. */
export function useSleepInputs(): Inputs {
  const sleep = useLog('sleepLog').items;
  const food = useLog('foodLog').items;
  const mood = useLog('moodLog').items;
  const workouts = useLog('workouts').items;
  const periods = useLog('periods').items;
  const usual = useUsual();
  return useMemo(() => ({ sleep, food, mood, workouts, periods, usualBed: usual.bed }), [sleep, food, mood, workouts, periods, usual.bed]);
}

/** The strongest patterns in her logged nights (empty until there is enough data). */
export function useInsights() {
  const inputs = useSleepInputs();
  return useMemo(() => insights(buildRows(inputs)), [inputs]);
}

/** Once, quietly: dreams saved with the old nightmare flag get a #nightmare tag instead (the journal page no longer has that stamp). */
export function useDreamMigration() {
  const log = useLog('dreams');
  useEffect(() => {
    for (const d of log.items) { const patch = d.deletedAt ? null : nightmareToTag(d); if (patch) void logService('dreams').update(d.id, patch).catch(() => undefined); }
  }, [log.items]);
}

/** Keeps the food logger's caffeine heads-up in step with the recommended "Last caffeine" time. Mount once in the app shell. */
export function useCaffeineCutoffSync() {
  const { window } = useSleepWindow();
  const t = window.caffeine.time;
  const sleepOn = useSectionOn('sleep');
  useEffect(() => { setCaffeineCutoff(sleepOn ? t : undefined); return () => setCaffeineCutoff(undefined); }, [t, sleepOn]);
}

/** Links between her dreams and the evening / night (empty until there is enough data). */
export function useDreamLinks() {
  const inputs = useSleepInputs();
  const dreams = useLog('dreams').items;
  const goal = useSleepGoal();
  return useMemo(() => dreamLinks(buildRows(inputs), new Set(dreams.filter((d) => !d.deletedAt).map((d) => d.date)), goal), [inputs, dreams, goal]);
}
