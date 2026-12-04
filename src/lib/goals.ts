import type { ActivityDay, BodyEntry, DateKey, SleepEntry, Workout } from './db/entities.ts';
import type { GoalKind, GoalMilestone, UserGoal } from './db/goal-entities.ts';
import { weightPoints } from './fitness.ts';
import { entryMinutes, nightsOf } from './sleep.ts';
import { addDays } from './recurrence.ts';

/**
 * Goals with milestones (pure). A measurable goal (weight, steps, workouts, sleep) reads its number from the logs; a milestone is reached
 * when that number gets to its value, and then stays reached (`doneOn` is written once). A custom goal has only milestones she ticks.
 * Everything here is optional for her: milestones are suggested, never required.
 */
export const GOAL_KINDS: readonly GoalKind[] = ['weight', 'steps', 'workouts', 'sleep', 'custom'];
export const isMeasurable = (k: GoalKind): boolean => k !== 'custom';
/** Days the rolling numbers (steps, workouts, sleep) look back. */
export const WINDOW_DAYS = 7;
export const MAX_SUGGESTED = 4;

/** The smallest sensible step per kind (weight 0.5 kg, steps 500, workouts 1, sleep 15 min) and a typical start when nothing is logged yet. */
const UNIT: Record<GoalKind, number> = { weight: 0.5, steps: 500, workouts: 1, sleep: 15, custom: 1 };
const IDEAL_STEP: Record<GoalKind, number> = { weight: 2, steps: 1000, workouts: 1, sleep: 30, custom: 1 };
export const DEFAULT_START: Partial<Record<GoalKind, number>> = { steps: 5000, workouts: 1, sleep: 390 };
export const DEFAULT_TARGET: Partial<Record<GoalKind, number>> = { steps: 8000, workouts: 3, sleep: 450 };

const roundTo = (n: number, unit: number) => Math.round(n / unit) * unit;
const clean = (n: number) => Math.round(n * 100) / 100;

/** Milestone values on the way from `start` to `target`: even steps (at most 4), the last one is the target. Empty when start = target. */
export function suggestMilestones(kind: GoalKind, start: number | undefined, target: number | undefined): number[] {
  if (!isMeasurable(kind) || target == null) return [];
  const from = start ?? DEFAULT_START[kind];
  if (from == null || from === target) return [];
  const diff = target - from;
  const n = Math.min(MAX_SUGGESTED, Math.max(1, Math.round(Math.abs(diff) / IDEAL_STEP[kind])));
  const out: number[] = [];
  for (let i = 1; i < n; i++) {
    const v = clean(roundTo(from + (diff * i) / n, UNIT[kind]));
    if (v !== from && v !== target && !out.includes(v) && (diff > 0 ? v > from && v < target : v < from && v > target)) out.push(v);
  }
  out.push(clean(target));
  return out;
}

export interface GoalData { body: Pick<BodyEntry, 'date' | 'weightKg' | 'updatedAt'>[]; activity: Pick<ActivityDay, 'date' | 'steps' | 'deletedAt'>[]; workouts: Pick<Workout, 'date' | 'deletedAt'>[]; sleep: SleepEntry[]; today: DateKey }

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

/** Where she is now, from the logs, or undefined when there is nothing to read. Weight: latest weigh-in (kg). Steps: average of the days logged in the last 7. Workouts: sessions in the last 7 days. Sleep: average night (minutes) in the last 7 days. */
export function currentValue(kind: GoalKind, d: GoalData): number | undefined {
  const from = addDays(d.today, -(WINDOW_DAYS - 1));
  const inWin = (date: DateKey) => date >= from && date <= d.today;
  switch (kind) {
    case 'weight': { const p = weightPoints(d.body.filter((e) => e.date <= d.today)); return p.length ? p[p.length - 1].kg : undefined; }
    case 'steps': { const v = d.activity.filter((a) => !a.deletedAt && inWin(a.date) && (a.steps ?? 0) > 0).map((a) => a.steps!); return v.length ? Math.round(mean(v)) : undefined; }
    case 'workouts': return d.workouts.filter((w) => !w.deletedAt && inWin(w.date)).length;
    case 'sleep': { const v = nightsOf(d.sleep.filter((s) => !s.deletedAt && inWin(s.date))).map((s) => entryMinutes(s)).filter((m): m is number => !!m && m > 0); return v.length ? Math.round(mean(v)) : undefined; }
    default: return undefined;
  }
}

/** Which way the goal goes: up (reach at least) or down (reach at most). */
export const goingUp = (g: Pick<UserGoal, 'start' | 'target'>): boolean => g.start == null || g.target == null || g.target >= g.start;

/** Is the number at or past this milestone? */
export function reachedBy(g: Pick<UserGoal, 'start' | 'target' | 'kind'>, m: GoalMilestone, cur: number | undefined): boolean {
  if (!isMeasurable(g.kind) || cur == null || m.value == null) return false;
  return goingUp(g) ? cur >= m.value : cur <= m.value;
}

/** Milestones not yet marked that the number has reached: the caller writes `doneOn` for them (once; later dips never un-tick). */
export function newlyReached(g: UserGoal, cur: number | undefined): string[] {
  return g.milestones.filter((m) => !m.doneOn && reachedBy(g, m, cur)).map((m) => m.id);
}

export const milestoneDone = (g: UserGoal, m: GoalMilestone, cur: number | undefined): boolean => !!m.doneOn || reachedBy(g, m, cur);

export interface GoalProgress { done: number; total: number; /** 0 to 1 */ fraction: number }
/** The slim bar and the "2 of 4". Measurable goals fill from the real number (start to target); with no number yet, or a custom goal, from the ticked milestones. */
export function progressOf(g: UserGoal, cur: number | undefined): GoalProgress {
  const total = g.milestones.length;
  const done = g.milestones.filter((m) => milestoneDone(g, m, cur)).length;
  let fraction = total ? done / total : 0;
  if (isMeasurable(g.kind) && cur != null && g.start != null && g.target != null && g.target !== g.start) {
    fraction = (cur - g.start) / (g.target - g.start);
  }
  return { done, total, fraction: Math.max(0, Math.min(1, fraction)) };
}
