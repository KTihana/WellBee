import type { DateKey, PracticeSession } from '../db/entities.ts';

/** One "practice" pattern for Meditation and Cold shower: a timer that logs the real time, a manual log, a month of days done, a weekly count. No streaks, no scores. */
export type PracticeKind = 'meditation' | 'cold';

/* ---------- timer math (from timestamps, so it stays right after the screen was off or the tab was in the background) ---------- */
export interface TimerState { startedAt: number; endAt: number; plannedSec: number; /** set while paused: how much was left */ pausedLeftMs?: number }

export const startTimer = (plannedSec: number, now: number): TimerState => ({ startedAt: now, endAt: now + plannedSec * 1000, plannedSec });
export const remainingMs = (s: TimerState, now: number): number => s.pausedLeftMs ?? Math.max(0, s.endAt - now);
export const isFinished = (s: TimerState, now: number): boolean => s.pausedLeftMs == null && now >= s.endAt;
export const pauseTimer = (s: TimerState, now: number): TimerState => (s.pausedLeftMs != null ? s : { ...s, pausedLeftMs: remainingMs(s, now) });
export const resumeTimer = (s: TimerState, now: number): TimerState => (s.pausedLeftMs == null ? s : { startedAt: s.startedAt, plannedSec: s.plannedSec, endAt: now + s.pausedLeftMs });
/** Seconds actually practised: planned minus what was left (pauses do not count), at least 0, at most planned. */
export const doneSeconds = (s: TimerState, now: number): number => Math.max(0, Math.min(s.plannedSec, Math.round((s.plannedSec * 1000 - remainingMs(s, now)) / 1000)));
/** Interval bells: how many have rung by now (not counting the final bell at the end). */
export const intervalBells = (s: TimerState, now: number, everySec: number): number => (everySec > 0 ? Math.min(Math.floor((s.plannedSec - 1) / everySec), Math.floor(doneSeconds(s, now) / everySec)) : 0);
/** "m:ss" */
export const clock = (ms: number): string => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/* ---------- logging ---------- */
export const MIN_LOG_SEC = 5;
/** Whole minutes a session counts for in "minutes per day" (a 30 s cold shower is shown as seconds by the caller). */
export const live = (list: readonly PracticeSession[], kind: PracticeKind): PracticeSession[] => list.filter((s) => !s.deletedAt && s.kind === kind).sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt));

/* ---------- habit tracker ---------- */
const addDays = (d: DateKey, n: number): DateKey => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
export const monday = (d: DateKey): DateKey => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
export const monthStart = (d: DateKey): DateKey => `${d.slice(0, 8)}01`;
export const monthEnd = (d: DateKey): DateKey => { const x = new Date(`${monthStart(d)}T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + 1, 0); return x.toISOString().slice(0, 10); };
export const shiftMonth = (d: DateKey, n: number): DateKey => { const x = new Date(`${monthStart(d)}T12:00:00Z`); x.setUTCMonth(x.getUTCMonth() + n, 1); return x.toISOString().slice(0, 10); };

/** Seconds and number of sessions per day. */
export function perDay(list: readonly PracticeSession[], kind: PracticeKind): Map<DateKey, { sec: number; n: number }> {
  const m = new Map<DateKey, { sec: number; n: number }>();
  for (const s of live(list, kind)) { const c = m.get(s.date) ?? { sec: 0, n: 0 }; c.sec += s.seconds; c.n += 1; m.set(s.date, c); }
  return m;
}
/** Days with at least one session in the week (Monday to Sunday) that contains `day`, and the seconds. */
export function weekTotals(list: readonly PracticeSession[], kind: PracticeKind, day: DateKey): { days: number; sec: number } {
  const from = monday(day), to = addDays(from, 6);
  let days = 0, sec = 0;
  for (const [d, v] of perDay(list, kind)) if (d >= from && d <= to) { days += 1; sec += v.sec; }
  return { days, sec };
}
/** Month cells for the grid: leading blanks (Monday first), then every day with its totals. */
export function monthCells(list: readonly PracticeSession[], kind: PracticeKind, day: DateKey): ({ date: DateKey; sec: number; n: number } | null)[] {
  const first = monthStart(day), pd = perDay(list, kind);
  const lead = (new Date(`${first}T12:00:00Z`).getUTCDay() + 6) % 7;
  const out: ({ date: DateKey; sec: number; n: number } | null)[] = Array(lead).fill(null);
  for (let d = first; d <= monthEnd(day); d = addDays(d, 1)) out.push({ date: d, sec: pd.get(d)?.sec ?? 0, n: pd.get(d)?.n ?? 0 });
  return out;
}
export const daysInMonth = (list: readonly PracticeSession[], kind: PracticeKind, day: DateKey): number => monthCells(list, kind, day).filter((c) => c && c.n > 0).length;

/* ---------- report ---------- */
export interface PracticeReport { from: DateKey; to: DateKey; sessions: number; days: number; totalSec: number; byType: Record<string, number> }
/** For the doctor report and the reviews: counts only, per range. */
export function practiceSummary(list: readonly PracticeSession[], kind: PracticeKind, range: { from: DateKey; to: DateKey }): PracticeReport {
  const rows = live(list, kind).filter((s) => s.date >= range.from && s.date <= range.to);
  const byType: Record<string, number> = {};
  for (const s of rows) byType[s.type ?? 'other'] = (byType[s.type ?? 'other'] ?? 0) + 1;
  return { ...range, sessions: rows.length, days: new Set(rows.map((s) => s.date)).size, totalSec: rows.reduce((a, s) => a + s.seconds, 0), byType };
}
