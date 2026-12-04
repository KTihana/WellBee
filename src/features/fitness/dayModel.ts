import type { Routine, Workout } from '../../lib/db/entities.ts';
import type { Occurrence } from '../../lib/calendar.ts';
import { dayStatus, doneCount, rowsOf, type Row } from './exerciseRows.ts';

/** How one workout stands on one day. */
export type EntryState = 'planned' | 'partial' | 'done' | 'skipped';
/** The mark under a day in the week strip: a dot to do, a tick when done, a hollow dot when skipped, nothing for rest. */
export type DayMark = 'planned' | 'done' | 'skipped' | 'rest';

export interface DayEntry { routine: Routine; /** the planned occurrence (none for a workout she ticked off without planning it) */ occ?: Occurrence; state: EntryState; done: number; total: number }
export interface DayModel { day: string; entries: DayEntry[]; mark: DayMark }

/** The mark of a day from its entries: anything still to do (or half done) is a dot, else done, else skipped, else rest. */
export function markOf(entries: readonly Pick<DayEntry, 'state'>[]): DayMark {
  if (entries.some((e) => e.state === 'planned' || e.state === 'partial')) return 'planned';
  if (entries.some((e) => e.state === 'done')) return 'done';
  if (entries.some((e) => e.state === 'skipped')) return 'skipped';
  return 'rest';
}

/**
 * The week strip's model: per day, each routine planned on it (or ticked on it), its state and the day's mark. A skipped occurrence stays as an entry (the past day says "Skipped").
 * `occurrences` are the fitness occurrences of the shown days; a routine on two occurrences that day counts once.
 */
export function buildWeek(o: { days: readonly string[]; routines: readonly Routine[]; occurrences: readonly Occurrence[]; workouts: readonly Workout[] }): DayModel[] {
  const byId = new Map(o.routines.map((r) => [r.id, r]));
  return o.days.map((day) => {
    const entries: DayEntry[] = [];
    const seen = new Set<string>();
    const add = (r: Routine, occ?: Occurrence) => {
      if (seen.has(r.id)) return;
      seen.add(r.id);
      const rows = rowsOf(r);
      const done = doneCount(dayStatus(rows, o.workouts as Workout[], r.id, day));
      const total = rows.length;
      const state: EntryState = occ?.status === 'skipped' ? 'skipped' : occ?.status === 'done' || (total > 0 && done >= total) ? 'done' : done > 0 ? 'partial' : 'planned';
      entries.push({ routine: r, occ, state, done, total });
    };
    for (const occ of o.occurrences) if (occ.date === day && occ.item.routineId && byId.has(occ.item.routineId)) add(byId.get(occ.item.routineId)!, occ);
    // a workout she ticked off without planning it still shows on its day
    for (const w of o.workouts) if (!w.deletedAt && w.date === day && w.routineId && byId.has(w.routineId) && !seen.has(w.routineId)) {
      const r = byId.get(w.routineId)!;
      if (doneCount(dayStatus(rowsOf(r), o.workouts as Workout[], r.id, day)) > 0) add(r);
    }
    return { day, entries, mark: markOf(entries) };
  });
}

/** One exercise as "Squat 3×8", a hold as "Plank 3×30 s", a cardio one as "Walk 30 min". */
export function exerciseShort(r: Row, label: (name: string) => string = (n) => n): string {
  const name = label(r.title);
  if (r.unit === 'min') return `${name} ${r.durationMin ?? 30} min`;
  return `${name} ${r.sets ?? 3}×${r.reps ?? (r.unit === 'sec' ? 30 : 10)}${r.unit === 'sec' ? ' s' : ''}`;
}

/** The one-line preview: the first `max` exercises, then "+3" for the rest. */
export function previewText(rows: readonly Row[], label?: (name: string) => string, max = 2): string {
  const shown = rows.slice(0, max).map((r) => exerciseShort(r, label));
  return rows.length > max ? [...shown, `+${rows.length - max}`].join(' · ') : shown.join(' · ');
}

/** Days with something done in the week that starts on `from` (the "2 of 3" count): a day counts once, however many workouts. */
export function doneDays(workouts: readonly Workout[], days: readonly string[]): number {
  const set = new Set(days);
  const on = new Set<string>();
  for (const w of workouts) if (!w.deletedAt && set.has(w.date) && (w.durationMin > 0 || w.exercises.some((e) => e.sets.some((s) => s.done)))) on.add(w.date);
  return on.size;
}

/** The preview that fits one line: two exercises when they are short enough, else one, then "+n". */
export function previewFit(rows: readonly Row[], label?: (name: string) => string, maxChars = 34): string {
  const two = previewText(rows, label, 2);
  return two.length <= maxChars || rows.length < 2 ? two : previewText(rows, label, 1);
}
