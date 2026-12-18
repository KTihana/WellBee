import i18n from '../../i18n';
import { logCreate, logRemove, logService, logUpdate } from '../../lib/log';
import type { BodyEntry, CalendarItem, DateKey, Routine, Workout } from '../../lib/db/entities.ts';
import { itemFromRoutine, repeatText, takeOffPatch } from '../../lib/routines.ts';
import { occurrencesInRange } from '../../lib/calendar.ts';
import { addDays } from '../../lib/recurrence.ts';
import { dayKey } from '../water/water.ts';
import { round1 } from '../../lib/fitness.ts';
import './strings.ts';
import { routineLabel } from './names.ts';
import { sameEx, tickAction, type Row } from './exerciseRows.ts';
import type { WorkoutExerciseSet } from '../../lib/db/entities.ts';

/** Quick-add writes are queued so two fast taps never create two records for the same day. */
let queue: Promise<unknown> = Promise.resolve();
const serial = <T,>(fn: () => Promise<T>): Promise<T> => { const r = queue.then(fn, fn); queue = r.catch(() => undefined); return r; };
const loc = () => (i18n.language === 'hr' ? 'hr-HR' : 'en-GB');
const fmt = (n: number) => n.toLocaleString(loc());

/** One activity record per day: update it, or create it with the first tap. */
const upsertActivity = (date: DateKey, next: (cur: { steps?: number }) => { steps?: number }, message: string) => serial(async () => {
  const cur = (await logService('activityLog').list(date))[0];
  const data = next(cur ?? {});
  if (cur) await logUpdate('activityLog', cur.id, data, message);
  else await logCreate('activityLog', { date, source: 'manual', ...data }, message);
});
export const addSteps = (n: number, date = dayKey()) => upsertActivity(date, (c) => ({ steps: (c.steps ?? 0) + n }), i18n.t('fit.steps.toast', { n: fmt(n) }));
export const setSteps = (total: number, date = dayKey()) => {
  const v = Math.max(0, Math.round(total));
  return upsertActivity(date, () => ({ steps: v }), i18n.t('fit.steps.today', { n: fmt(v) }));
};

/** One body record per day (the latest weight wins). */
export const saveWeight = (kg: number, date = dayKey()) => serial(async () => {
  const v = round1(kg);
  const cur = (await logService('bodyLog').list(date))[0] as BodyEntry | undefined;
  const msg = i18n.t('fit.weight.toast', { kg: v.toLocaleString(loc(), { minimumFractionDigits: 1 }) });
  if (cur) await logUpdate('bodyLog', cur.id, { weightKg: v }, msg);
  else await logCreate('bodyLog', { date, source: 'manual', weightKg: v }, msg);
});

export const weekdayNames = (): string[] => [0, 1, 2, 3, 4, 5, 6].map((i) => i18n.t(`calendar.wd.${i}`));
export const scheduleText = (item: CalendarItem | undefined): string => {
  if (!item) return i18n.t('fit.routines.notScheduled');
  const rep = repeatText(item.recurrence, weekdayNames(), (n) => (n === 1 ? i18n.t('routines.daily') : i18n.t('routines.every', { n })), i18n.t('routines.once'));
  return [rep, item.time].filter(Boolean).join(' · ');
};

/** Schedule: the routine's default days and time change, the calendar follows (the old schedule ends yesterday, its done days stay). One Undo toast. */
export async function scheduleRoutine(routine: Routine, patch: Pick<Routine, 'defaultTime' | 'defaultRepeat'>, linked?: CalendarItem, today = dayKey()): Promise<boolean> {
  try {
    await logService('routines').update(routine.id, patch);
    if (linked) { const p = takeOffPatch(linked, today); if (p) await logService('calendarItems').update(linked.id, p); else await logService('calendarItems').remove(linked.id); }
    if (patch.defaultRepeat?.kind === 'none') return true;
    const item = itemFromRoutine({ ...routine, ...patch }, today);
    const made = await logCreate('calendarItems', item, i18n.t('fit.sched.toast', { name: routineLabel(routine.id, routine.name), when: scheduleText({ ...item, id: '', createdAt: '', updatedAt: '' } as CalendarItem) }));
    return !!made;
  } catch { return false; }
}

/** The calendar item to run a routine today: reuse any non-skipped occurrence for today (pending first, else done), or create a single one-off. Never creates duplicates for the same routine on the same day. */
export async function itemForToday(routine: Routine, today = dayKey()): Promise<string | undefined> {
  const items = (await logService('calendarItems').list()).filter((i) => i.routineId === routine.id && !i.archived && !i.deletedAt);
  const rows = await logService('calendarCompletions').repo.byDateRange(addDays(today, -366), addDays(today, 366));
  const occs = occurrencesInRange(items, rows, today, today).filter((o) => o.status !== 'skipped');
  const mine = occs.find((o) => o.status === 'pending') ?? occs[0];
  if (mine) return mine.itemId;
  try {
    const it = await logService('calendarItems').create({ ...itemFromRoutine({ ...routine, defaultRepeat: { kind: 'none' }, defaultTime: undefined }, today), time: undefined });
    return it.record.id;
  } catch { return undefined; }
}

/** Body measurements (weight, waist, thighs, hips, chest, arm, body fat): merged into the one body record of the day. Every field is optional. */
export type Measures = Partial<Pick<BodyEntry, 'weightKg' | 'waistCm' | 'thighCm' | 'hipsCm' | 'chestCm' | 'armCm' | 'bodyFatPct'>>;
export const saveMeasures = (patch: Measures, date = dayKey()) => serial(async () => {
  const data: Measures = {};
  for (const [k, v] of Object.entries(patch)) if (typeof v === 'number' && v > 0) (data as Record<string, number>)[k] = round1(v);
  if (!Object.keys(data).length) return;
  const cur = (await logService('bodyLog').list(date))[0] as BodyEntry | undefined;
  const msg = i18n.t('fit.body.saved');
  if (cur) await logUpdate('bodyLog', cur.id, data, msg);
  else await logCreate('bodyLog', { date, source: 'manual', ...data }, msg);
});

/** Delete a body measurement entry. */
export const removeMeasureEntry = (id: string) => logRemove('bodyLog', id, i18n.t('fit.body.deleted'));

/** Tick (or untick) one exercise of a routine on a day: the one-tap log, with its toast. Unticking clears the exercise from all of that day's workouts for this routine so stale sets never linger in PRs. */
export async function tickExercise(routine: Pick<Routine, 'id' | 'name'>, row: Row, day: DateKey, on: boolean, workouts: Workout[]): Promise<void> {
  const msg = i18n.t(on ? 'fit.rows.ticked' : 'fit.rows.unticked', { name: row.title });
  if (!on) {
    const mine = workouts.filter((w) => !w.deletedAt && w.routineId === routine.id && w.date === day && w.exercises.some((e) => sameEx(row, e)));
    for (let i = 0; i < mine.length; i++) {
      const w = mine[i];
      const rest = w.exercises.filter((e) => !sameEx(row, e));
      if (rest.length) {
        if (i === 0) await logUpdate('workouts', w.id, { exercises: rest }, msg);
        else await logService('workouts').update(w.id, { exercises: rest });
      } else {
        if (i === 0) await logRemove('workouts', w.id, msg);
        else await logService('workouts').remove(w.id);
      }
    }
    return;
  }
  const act = tickAction({ routine: { id: routine.id, name: routineLabel(routine.id, routine.name) }, row, day, on, workouts });
  if (act.kind === 'create') await logCreate('workouts', act.data, msg);
  else if (act.kind === 'update') {
    await logUpdate('workouts', act.id, {
      exercises: act.exercises,
      ...(act.kcalBurned != null ? { kcalBurned: act.kcalBurned } : {}),
      ...(act.durationMin != null ? { durationMin: act.durationMin } : {}),
    }, msg);
  } else if (act.kind === 'remove') await logRemove('workouts', act.id, msg);
}

/** Update the logged sets of one exercise for a routine on a given day (inline editing from Fitness > Today). Consolidates into the primary workout for that routine+day so PRs & Progress always reflect actual values. */
export async function updateExerciseSets(routine: Pick<Routine, 'id' | 'name'>, row: Row, day: DateKey, sets: WorkoutExerciseSet[], workouts: Workout[]): Promise<void> {
  const mine = workouts.filter((w) => !w.deletedAt && w.routineId === routine.id && w.date === day);
  const doneSets = sets.filter((s) => s.done);
  if (!doneSets.length) {
    await tickExercise(routine, row, day, false, workouts);
    return;
  }
  const entry = { name: row.title, ...(row.exerciseRef ? { exerciseRef: row.exerciseRef } : {}), ...(row.restSec ? { restSec: row.restSec } : {}), sets: doneSets };
  if (!mine.length) {
    const cardioMin = row.unit === 'min' ? Math.max(1, Math.round((doneSets[0]?.seconds ?? 0) / 60)) : 0;
    const kcal = doneSets.reduce((a, s) => a + (s.kcal ?? 0), 0);
    await logService('workouts').create({
      date: day,
      durationMin: cardioMin,
      kind: row.unit === 'min' ? 'cardio' : 'strength',
      title: routineLabel(routine.id, routine.name),
      routineId: routine.id,
      ...(kcal > 0 ? { kcalBurned: Math.round(kcal) } : {}),
      exercises: [entry],
    });
    return;
  }
  const primary = mine.find((w) => !!w.itemId) ?? mine[0];
  const nextEx = [...primary.exercises.filter((e) => !sameEx(row, e)), entry];
  const totalKcal = nextEx.reduce((sum, e) => sum + e.sets.reduce((a, s) => a + (s.done ? (s.kcal ?? 0) : 0), 0), 0);
  await logService('workouts').update(primary.id, {
    exercises: nextEx,
    ...(totalKcal > 0 ? { kcalBurned: Math.round(totalKcal) } : {}),
  });
  // Remove stale copies of this exercise from any legacy duplicate workout on the same day
  for (const w of mine) {
    if (w.id === primary.id || !w.exercises.some((e) => sameEx(row, e))) continue;
    const rest = w.exercises.filter((e) => !sameEx(row, e));
    if (rest.length) await logService('workouts').update(w.id, { exercises: rest });
    else await logService('workouts').remove(w.id);
  }
}
