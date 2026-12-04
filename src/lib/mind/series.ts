import type { DateKey, MoodEntry } from '../db/entities.ts';
import { stressOf } from '../stress.ts';

/** mood palette key -> 1 (rough/sad/angry) .. 5 (great/happy/energetic), supporting both 8-mood and legacy 5-mood keys */
export const MOOD_VALUE: Record<string, number> = {
  rough: 1, low: 2, okay: 3, good: 4, great: 5,
  angry: 1, sad: 1, anxious: 2, tired: 2, calm: 4, content: 5, happy: 5,
};

export interface DayPoint { date: DateKey; mood?: number; stress?: number; note?: string }

const addDays = (d: DateKey, n: number): DateKey => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const shiftDay = addDays;

/** Latest live mood entry per day (by time, then creation), the same rule the Calendar uses. */
function latestPerDay(entries: readonly MoodEntry[]): Map<DateKey, MoodEntry> {
  const out = new Map<DateKey, MoodEntry>();
  const sorted = entries.filter((e) => !e.deletedAt).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt));
  for (const e of sorted) out.set(e.date, e);
  return out;
}

/** One point per day from `from` to `to` inclusive: mood 1-5 and stress 1-5 (via stressOf, so older 4-level entries read right), plus the latest note. Missing = undefined (a gap, not zero). */
export function dayPoints(entries: readonly MoodEntry[], from: DateKey, to: DateKey): DayPoint[] {
  const per = latestPerDay(entries);
  const out: DayPoint[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const e = per.get(d);
    out.push({ date: d, mood: e ? MOOD_VALUE[e.mood] : undefined, stress: stressOf(e), note: e?.note });
  }
  return out;
}

/** All logged mood/stress/extra dates on or before `to` (oldest first), skipping unlogged days. */
export function loggedDayPoints(entries: readonly MoodEntry[], to: DateKey, extraDates: Iterable<DateKey> = []): DayPoint[] {
  const per = latestPerDay(entries);
  const dates = new Set<DateKey>();
  for (const d of per.keys()) if (d <= to) dates.add(d);
  for (const d of extraDates) if (d <= to) dates.add(d);
  return [...dates].sort().map((d) => {
    const e = per.get(d);
    return { date: d, mood: e ? MOOD_VALUE[e.mood] : undefined, stress: stressOf(e), note: e?.note };
  });
}

export const avg = (xs: readonly (number | undefined)[]): number | undefined => {
  const v = xs.filter((x): x is number => x != null);
  return v.length ? v.reduce((s, x) => s + x, 0) / v.length : undefined;
};

/** Monday of the week of `d`. */
export function weekStart(d: DateKey): DateKey { const dow = (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7; return addDays(d, -dow); }
export const monthStart = (d: DateKey): DateKey => `${d.slice(0, 8)}01`;
export function monthEnd(d: DateKey): DateKey { const x = new Date(`${d.slice(0, 8)}01T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + 1, 0); return x.toISOString().slice(0, 10); }
export function shiftMonth(d: DateKey, n: number): DateKey { const x = new Date(`${monthStart(d)}T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + n, 1); return x.toISOString().slice(0, 10); }
