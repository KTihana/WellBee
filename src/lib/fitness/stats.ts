/** Fitness numbers derived from saved workouts (pure): strength lines, personal records, week totals. No storage, no React. */
import type { DateKey, Workout } from '../db/entities.ts';
import { weekStart } from '../calendar.ts';
import { addDays } from '../recurrence.ts';
import { exerciseByName } from './library.ts';

/** Same exercise in EN and HR (and any casing) gets the same key. */
export const exKey = (name: string): string => exerciseByName(name)?.id ?? name.trim().toLowerCase();

export interface LiftPoint { date: DateKey; kg: number; reps: number }
export interface Tracked { key: string; name: string; sessions: number; last: DateKey }
export interface Record_ { key: string; name: string; kg: number; reps: number; date: DateKey }

const alive = (ws: Workout[]) => ws.filter((w) => !w.deletedAt);

/** The heaviest done set of one exercise in one workout (more reps wins a tie). */
function topSet(w: Workout, key: string): { kg: number; reps: number } | undefined {
  let best: { kg: number; reps: number } | undefined;
  for (const e of w.exercises) {
    if (exKey(e.name) !== key) continue;
    for (const s of e.sets) {
      const kg = s.weightKg ?? 0;
      if (!s.done || !(kg > 0)) continue;
      const reps = s.reps ?? 0;
      if (!best || kg > best.kg || (kg === best.kg && reps > best.reps)) best = { kg, reps };
    }
  }
  return best;
}

/** One point per day: the heaviest set that day, oldest first. `from` cuts the start (inclusive). */
export function strengthSeries(ws: Workout[], key: string, from?: DateKey): LiftPoint[] {
  const byDay = new Map<DateKey, LiftPoint>();
  for (const w of alive(ws)) {
    if (from && w.date < from) continue;
    const t = topSet(w, key);
    if (!t) continue;
    const cur = byDay.get(w.date);
    if (!cur || t.kg > cur.kg || (t.kg === cur.kg && t.reps > cur.reps)) byDay.set(w.date, { date: w.date, ...t });
  }
  return [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Exercises that have at least one weighted done set: most trained first (then most recent). `name` is the name used last. */
export function trackedExercises(ws: Workout[]): Tracked[] {
  const m = new Map<string, Tracked & { at: string }>();
  for (const w of alive(ws)) {
    const seen = new Set<string>();
    for (const e of w.exercises) {
      const key = exKey(e.name);
      if (seen.has(key) || !topSet(w, key)) continue;
      seen.add(key);
      const at = w.date + (w.startedAt ?? '');
      const cur = m.get(key);
      if (!cur) m.set(key, { key, name: e.name, sessions: 1, last: w.date, at });
      else { cur.sessions++; if (at >= cur.at) { cur.at = at; cur.last = w.date; cur.name = e.name; } }
    }
  }
  return [...m.values()].sort((a, b) => b.sessions - a.sessions || b.at.localeCompare(a.at)).map(({ at: _at, ...r }) => { void _at; return r; });
}

/** Best weight per exercise ever (more reps wins a tie; the earlier date keeps a repeat). Heaviest first. */
export function personalRecords(ws: Workout[]): Record_[] {
  const best = new Map<string, Record_>();
  for (const w of [...alive(ws)].sort((a, b) => a.date.localeCompare(b.date))) {
    for (const e of w.exercises) {
      const key = exKey(e.name);
      const t = topSet(w, key);
      if (!t) continue;
      const cur = best.get(key);
      if (!cur || t.kg > cur.kg || (t.kg === cur.kg && t.reps > cur.reps)) best.set(key, { key, name: e.name, ...t, date: w.date });
    }
  }
  return [...best.values()].sort((a, b) => b.kg - a.kg || a.name.localeCompare(b.name));
}

export const bestLoad = (series: LiftPoint[]): LiftPoint | undefined => series.reduce<LiftPoint | undefined>((b, p) => (!b || p.kg > b.kg ? p : b), undefined);

/** Workouts and minutes between two days (inclusive). Walks and cardio count too. */
export function weekTotals(ws: Workout[], from: DateKey, to: DateKey): { count: number; minutes: number } {
  const inR = alive(ws).filter((w) => w.date >= from && w.date <= to);
  return { count: inR.length, minutes: Math.round(inR.reduce((s, w) => s + (w.durationMin || 0), 0)) };
}

/** Minutes for each of 7 days starting at `from`. */
export function dayMinutes(ws: Workout[], from: DateKey): number[] {
  return Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i); return Math.round(alive(ws).filter((w) => w.date === d).reduce((s, w) => s + (w.durationMin || 0), 0)); });
}

/** Newest first, collapsing legacy same-day duplicates of the same routine into one combined entry. */
export function recentWorkouts(ws: Workout[], n = 4): Workout[] {
  const sorted = [...alive(ws)].sort((a, b) => (b.date + (b.startedAt ?? '')).localeCompare(a.date + (a.startedAt ?? '')));
  const byKey = new Map<string, Workout>();
  const out: Workout[] = [];
  for (const w of sorted) {
    const k = w.routineId ? `${w.date}:${w.routineId}` : null;
    if (k && byKey.has(k)) {
      const cur = byKey.get(k)!;
      cur.durationMin = (cur.durationMin || 0) + (w.durationMin || 0);
      if (w.kcalBurned) cur.kcalBurned = (cur.kcalBurned || 0) + w.kcalBurned;
      const seen = new Set(cur.exercises.map((e) => exKey(e.name)));
      for (const e of w.exercises) if (!seen.has(exKey(e.name))) { seen.add(exKey(e.name)); cur.exercises.push(e); }
      continue;
    }
    const copy: Workout = { ...w, exercises: [...w.exercises] };
    if (k) byKey.set(k, copy);
    out.push(copy);
  }
  return out.slice(0, n);
}

/** Weeks in a row (Mon-Sun) with at least one workout. The current streak keeps going while this week is still open: it ends at last week if nothing is done yet this week. */
export function weekStreaks(ws: Workout[], today: DateKey): { current: number; best: number } {
  const weeks = new Set(alive(ws).map((w) => weekStart(w.date)));
  const sorted = [...weeks].sort();
  let best = 0, run = 0, prev: DateKey | undefined;
  for (const w of sorted) { run = prev && addDays(prev, 7) === w ? run + 1 : 1; best = Math.max(best, run); prev = w; }
  let cur = 0;
  let w = weekStart(today);
  if (!weeks.has(w)) w = addDays(w, -7);
  while (weeks.has(w)) { cur++; w = addDays(w, -7); }
  return { current: cur, best };
}
