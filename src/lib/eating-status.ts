/**
 * Eating hours status (pure: no React, no clock, no storage). Given the applied window and the time of day,
 * is she in her eating hours or not, and until when. Handles a window that crosses midnight and the time before the first meal.
 */
import { toMin } from './sleep.ts';

export interface EatingPref { on: boolean; start?: string; end?: string }
export interface TimeWindow { start: string; end: string }
/** `until` is the clock time the state ends; `leftMin` the whole minutes to it. */
export interface EatingStatus { state: 'eating' | 'not'; until: string; leftMin: number }

/** The window she uses: the recommendation, with any time she edited on top. null when not applied. */
export function appliedWindow(rec: TimeWindow | null | undefined, pref: EatingPref): TimeWindow | null {
  if (!pref.on || !rec) return null;
  return { start: pref.start ?? rec.start, end: pref.end ?? rec.end };
}

/** "eating until end" inside the window, "not eating until start" outside it. null for an empty window (start = end). */
export function eatingStatus(win: TimeWindow | null, nowMin: number): EatingStatus | null {
  if (!win) return null;
  const s = toMin(win.start), e = toMin(win.end);
  if (s === e) return null;
  const inside = s < e ? nowMin >= s && nowMin < e : nowMin >= s || nowMin < e;
  const left = (to: number) => ((to - nowMin) % 1440 + 1440) % 1440;
  return inside ? { state: 'eating', until: win.end, leftMin: left(e) } : { state: 'not', until: win.start, leftMin: left(s) };
}

/** Time left as parts for the strings: rounded to 10 min, whole minutes in the last 10. { h, min } with h = 0 under an hour; min = 0 on the hour. */
export function leftParts(leftMin: number): { h: number; min: number } {
  const m = Math.max(1, leftMin);
  const r = m <= 10 ? m : Math.round(m / 10) * 10;
  return { h: Math.floor(r / 60), min: r % 60 };
}
