import { clampGoal } from '../../lib/sleep.ts';
import { useSettings } from '../../store/settings';

/** The sleep goal in minutes (setting, default 8 h). Everything that compares against a goal reads this. */
export const useSleepGoal = (): number => clampGoal(useSettings((s) => s.sleepGoalMin));
