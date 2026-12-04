import { useSettings } from '../../store/settings';
import { appliedWindow, eatingStatus, type EatingStatus, type TimeWindow } from '../../lib/eating-status.ts';
import { useNow } from '../today/useNow';
import { useMealWindow } from './mealWindow.ts';

/** The window she applied (recommendation plus her own edits), or null when she has not. */
export function useAppliedWindow(): TimeWindow | null {
  const pref = useSettings((s) => s.eatingWindow);
  const rec = useMealWindow()?.win;
  return appliedWindow(rec, pref);
}

/** Eating hours / not eating hours right now; refreshes with the clock (useNow, every minute). null when the window is not applied. */
export function useEatingStatus(): EatingStatus | null {
  const win = useAppliedWindow();
  const now = useNow();
  return eatingStatus(win, now.getHours() * 60 + now.getMinutes());
}
