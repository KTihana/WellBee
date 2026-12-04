import { useMemo } from 'react';
import { useSettings } from '../../store/settings';
import { phaseOn, hasData } from '../../lib/cycle.ts';
import { mealWindow, type MealWindow } from '../../lib/meal-window.ts';
import { sleepWindow } from '../../lib/sleep.ts';
import { useSleepWindow } from '../sleep/hooks.ts';
import { useCycle } from '../cycle/store.ts';
import { dnaChangeFor, type DnaMarkerRef } from '../dna/changeFor.ts';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { useRecentFood } from './hooks.ts';
import { dayKeyOf } from './diary.ts';

export interface DnaShift { markers: DnaMarkerRef[]; from: string; to: string }
export interface MealWindowView { win: MealWindow; shift?: DnaShift }

const range = (w: Pick<MealWindow, 'start' | 'end'>) => `${w.start}–${w.end}`;

/**
 * The eating window for today: the Sleep window's wake and last-meal times (one source, `useSleepWindow`), pregnancy mode, the cycle
 * phase and the last 14 days of logged meals. null in pregnancy mode "trying"/"pregnant". `shift` is set only when DNA moved the times.
 */
export function useMealWindow(): MealWindowView | null {
  const { window: sleep, usual } = useSleepWindow();
  const pregnancy = useSettings((s) => s.pregnancy);
  const cycle = useCycle();
  const profile = useDnaTargetProfile();
  const today = dayKeyOf();
  const meals = useRecentFood(today);
  const phase = cycle.loaded && !cycle.paused && hasData(cycle.model) ? phaseOn(cycle.model, cycle.model.today)?.phase ?? null : null;
  return useMemo(() => {
    const win = mealWindow({ sleep, pregnancy, phase, meals, today });
    if (!win) return null;
    // what the window would be without any DNA: the same inputs on a DNA-free Sleep window
    const plain = mealWindow({ sleep: sleepWindow({ usual }), pregnancy, phase, meals, today });
    let shift: DnaShift | undefined;
    if (plain && (plain.start !== win.start || plain.end !== win.end)) {
      const markers = [
        ...(plain.end !== win.end ? dnaChangeFor(profile, 'nutrition.lateMealCutoffHoursBeforeBed') : []),
        // the chronotype nudge is weak evidence (capped and faded by the Sleep window), so the badge says so too
        ...(win.dna.chrono ? dnaChangeFor(profile, 'sleep.chronotypeShiftMin').map((m) => ({ ...m, evidence: 'preliminary' as const })) : []),
      ].filter((m, i, a) => a.findIndex((x) => x.id === m.id) === i);
      if (markers.length) shift = { markers, from: range(plain), to: range(win) };
    }
    return { win, shift };
  }, [sleep, usual, pregnancy, phase, meals, today, profile]);
}
