import type { Phase } from '../cycle.ts';
import { phaseOn } from '../cycle.ts';
import { useCycle } from '../../features/cycle/store.ts';

export type CyclePhase = Phase;
export const PHASES: CyclePhase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];
export interface PhaseInfo { phase: CyclePhase; day: number; dev?: boolean }

// Dev only: `?phase=luteal` (hash or search) forces a phase so headless screenshots can show each one.
const DEMO_DAY: Record<CyclePhase, number> = { menstrual: 2, follicular: 8, ovulatory: 14, luteal: 19 };
const devPhase: PhaseInfo | null = (() => {
  if (!import.meta.env.DEV) return null;
  const v = /[?&]phase=(menstrual|follicular|ovulatory|luteal)\b/.exec(location.href)?.[1] as CyclePhase | undefined;
  return v ? { phase: v, day: DEMO_DAY[v], dev: true } : null;
})();

/** Current cycle phase from the cycle engine (src/lib/cycle.ts), or null without data / while pregnancy mode is on (callers then fall back to the default accent). */
export function useCyclePhase(forDate?: string): PhaseInfo | null {
  const { model, today, paused } = useCycle();
  if (devPhase) return devPhase;
  if (paused) return null;
  const targetDay = forDate ?? today;
  const info = phaseOn(model, targetDay);
  return info ? { phase: info.phase, day: info.day } : null;
}
