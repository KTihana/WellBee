/** Live session: building it from a routine, the in-memory store (survives screen changes), and finishing (save + mark done). */
import { create } from 'zustand';
import type { CalendarItem, DateKey, Routine, RoutineKind, Workout } from '../../lib/db/entities.ts';
import { newId } from '../../lib/db/ids.ts';
import { logService } from '../../lib/log';
import { setOccurrenceStatus } from '../calendar/hooks.ts';
import { buildExercise, cardioWorkout, lastSets, normalizeSteps, stepKind, summarize, toWorkout, withNewSet, type LiveExercise, type Summary, type Timer } from '../../lib/live.ts';

export interface LiveStep { id: string; title: string; detail?: string; durationSec?: number }
export interface Session {
  key: string; itemId: string; routineId: string; date: DateKey; title: string; kind: RoutineKind; mode: 'workout' | 'steps';
  startedAt: number;
  exercises: LiveExercise[];
  /** saved workouts, only used to prefill added / swapped exercises */
  history: Workout[];
  rest?: Timer;
  /** a running hold (plank): which exercise and set, counted down like the rest timer */
  hold?: Timer & { exId: string; si: number };
  steps: LiveStep[]; stepIdx: number; stepState: ('done' | 'skipped' | undefined)[]; stepTimer?: Timer & { at: number };
  finished?: { summary: Summary; saved: boolean };
}

export const sessionKey = (itemId: string, date: DateKey) => `${itemId}:${date}`;

export function buildSession(item: CalendarItem, routine: Routine, date: DateKey, history: Workout[], now = Date.now(), title?: string): Session {
  const steps = normalizeSteps(routine.steps, newId);
  const mode = routine.kind === 'workout' ? 'workout' : 'steps';
  return {
    key: sessionKey(item.id, date), itemId: item.id, routineId: routine.id, date, title: title || routine.name || item.title, kind: routine.kind, mode, startedAt: now, history,
    exercises: mode === 'workout' ? steps.filter((s) => stepKind(s, 'workout') === 'exercise').map((s) => buildExercise(s, lastSets(history, s.title, date), newId())) : [],
    steps: mode === 'steps' ? steps.map((s) => ({ id: s.id, title: s.title, detail: s.detail, durationSec: s.durationSec })) : [],
    stepIdx: 0, stepState: [],
  };
}

interface Store { sessions: Record<string, Session>; put: (s: Session) => void; update: (key: string, fn: (s: Session) => Session) => void; drop: (key: string) => void }
export const useLive = create<Store>((set) => ({
  sessions: {},
  put: (s) => set((st) => ({ sessions: { ...st.sessions, [s.key]: s } })),
  update: (key, fn) => set((st) => (st.sessions[key] ? { sessions: { ...st.sessions, [key]: fn(st.sessions[key]) } } : st)),
  drop: (key) => set((st) => { const { [key]: _gone, ...rest } = st.sessions; void _gone; return { sessions: rest }; }),
}));

/** Has the person already done something (so leaving asks first)? */
export const hasProgress = (s: Session): boolean => (s.mode === 'workout' ? s.exercises.some((e) => e.sets.some((x) => x.done)) : s.stepState.some(Boolean));

/** Reactive: true while an unfinished session exists for this occurrence (Start then says Continue). */
export const useHasDraft = (itemId: string, date: DateKey): boolean => useLive((st) => { const s = st.sessions[sessionKey(itemId, date)]; return !!s && !s.finished; });

/** A saved session can be resumed from Start ("Continue"). */
export const hasDraft = (itemId: string, date: DateKey): boolean => { const s = useLive.getState().sessions[sessionKey(itemId, date)]; return !!s && !s.finished; };

/* ---- workout edits (pure on LiveExercise[]) ---- */
type Fn<T> = (v: T) => T;
export const editExercise = (s: Session, ei: number, fn: Fn<LiveExercise>): Session => ({ ...s, exercises: s.exercises.map((e, i) => (i === ei ? fn(e) : e)) });
export const addSetTo = (s: Session, ei: number): Session => editExercise(s, ei, withNewSet);
export function addExerciseTo(s: Session, name: string): Session {
  const n = name.trim();
  return n ? { ...s, exercises: [...s.exercises, buildExercise({ title: n }, lastSets(s.history, n, s.date), newId())] } : s;
}
/** Swap for this session only: the sets are filled again from the last time of the new exercise. */
export function swapExerciseIn(s: Session, ei: number, name: string): Session {
  const n = name.trim(); const cur = s.exercises[ei];
  if (!n || !cur) return s;
  const ex = buildExercise({ title: n, restSec: cur.restSec, sets: cur.sets.length, ...(cur.timed ? {} : { reps: cur.sets[0]?.reps }) }, lastSets(s.history, n, s.date), cur.id);
  return { ...s, exercises: s.exercises.map((e, i) => (i === ei ? { ...ex, stepId: cur.stepId } : e)) };
}

export const removeSetFrom = (s: Session, ei: number, si: number): Session => editExercise(s, ei, (e) => ({ ...e, sets: e.sets.filter((_, i) => i !== si) }));
export const removeExerciseFrom = (s: Session, ei: number): Session => ({ ...s, exercises: s.exercises.filter((_, i) => i !== ei) });

/**
 * Finish a session. Workout: merges into an existing workout for the same routine+date (if any) so re-opening/resuming never creates duplicate entries;
 * otherwise creates a new Workout. Marks the calendar occurrence done, linked to it. Nothing done: nothing saved (no guilt).
 */
export async function finishSession(s: Session, now = Date.now()): Promise<Summary> {
  const ex = s.mode === 'workout' ? s.exercises : [];
  const summary = s.mode === 'workout' ? summarize(ex, s.startedAt, now)
    : { setsDone: s.stepState.filter((x) => x === 'done').length, setsTotal: s.steps.length, volumeKg: 0, durationMin: Math.max(1, Math.round((now - s.startedAt) / 60000)), exercisesDone: 0 };
  let saved = false;
  if (summary.setsDone > 0) {
    let linkedLogId: string | undefined;
    const payload = s.mode === 'workout'
      ? toWorkout({ title: s.title, routineId: s.routineId, itemId: s.itemId, date: s.date, exercises: ex, startedAt: s.startedAt, endedAt: now })
      : cardioWorkout({ title: s.title, routineId: s.routineId, itemId: s.itemId, date: s.date, steps: s.steps.map((x, i) => ({ title: x.title, durationSec: x.durationSec, done: s.stepState[i] === 'done' })), startedAt: s.startedAt, endedAt: now });
    if (payload) {
      const sameDay = (await logService('workouts').list(s.date)).filter((w) => !w.deletedAt && s.routineId && w.routineId === s.routineId);
      const existing = sameDay.find((w) => w.itemId === s.itemId) ?? sameDay[0];
      if (existing) {
        const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
        const kept = existing.exercises.filter((old) => !payload.exercises.some((ne) => sameName(old.name, ne.name)));
        const mergedExercises = [...kept, ...payload.exercises];
        const extraDur = sameDay.filter((w) => w.id !== existing.id).reduce((a, w) => a + (w.durationMin || 0), 0);
        const totalKcal = mergedExercises.reduce((sum, e) => sum + e.sets.reduce((a, x) => a + (x.done ? (x.kcal ?? 0) : 0), 0), 0);
        await logService('workouts').update(existing.id, {
          itemId: existing.itemId ?? s.itemId,
          durationMin: (existing.durationMin || 0) + extraDur + payload.durationMin,
          endedAt: payload.endedAt,
          exercises: mergedExercises,
          ...(totalKcal > 0 ? { kcalBurned: Math.round(totalKcal) } : {}),
        });
        for (const dup of sameDay) if (dup.id !== existing.id) await logService('workouts').remove(dup.id);
        linkedLogId = existing.id;
      } else {
        linkedLogId = (await logService('workouts').create(payload)).record.id;
      }
    }
    await setOccurrenceStatus(s.itemId, s.date, 'done', linkedLogId ? { linkedLogId } : {});
    saved = true;
  }
  useLive.getState().update(s.key, (c) => ({ ...c, rest: undefined, hold: undefined, stepTimer: undefined, finished: { summary, saved } }));
  return summary;
}

/** The workout saved from this occurrence (for "past workouts show lifts"). */
export async function workoutFor(itemId: string, date: DateKey): Promise<Workout | undefined> {
  return (await logService('workouts').list(date)).find((w) => w.itemId === itemId);
}
