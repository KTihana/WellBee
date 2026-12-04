/**
 * Progress coach: one quiet suggestion per exercise from the last 1-3 logged sessions of it (double progression). Pure: no clock, no storage.
 * Nothing is applied here; the UI shows the suggestion and the person taps "Use".
 *
 *  - add:     every set reached the top of the rep range (and the effort was not maxed out) -> a small step up in load
 *             (+2.5 kg upper / +5 kg lower for barbell and machine, the next dumbbell step, +1 rep for bodyweight); reps restart at the low end
 *  - hold:    inside the range but not at the top everywhere -> nothing to suggest (the sets are already filled from last time)
 *  - below:   reps under the range once -> keep the load; twice in a row -> one step lighter
 *  - deload:  two stalled sessions in a row (no more load or reps than the session before) -> about 10% lighter
 *  - lighter: a cycle "lighter" day (src/lib/phase-plan.ts) never adds load; it holds
 * Evidence: only the load increase is backed (res.fit.progression, ACSM 2009 position stand, docs/evidence/research.json).
 * Deload and "below range" are common coaching practice without a cited trial, so they carry no evidence label.
 * DNA: the rep range follows `fitness.emphasis` (power 5-10, endurance volume 8-15, the numbers of the ACTN3 marker) only when the engine gives it.
 */
import type { DateKey, Workout } from '../db/entities.ts';

export type Equipment = 'barbell' | 'machine' | 'dumbbell' | 'bodyweight';
export type Emphasis = 'power' | 'endurance';
export type CoachKind = 'add' | 'below' | 'deload' | 'hold';
export type CoachReason = 'topOfRange' | 'topOfRangeReps' | 'belowRange' | 'belowRangeTwice' | 'stalled' | 'lighterDay';
export interface EvidenceRef { id: string; level: 'strong' | 'moderate' | 'emerging' }

/** The evidence entry the load increase leans on (checked against docs/evidence/research.json in the tests). */
export const PROGRESSION_EVIDENCE: EvidenceRef = { id: 'res.fit.progression', level: 'moderate' };

export const DEFAULT_RANGE: [number, number] = [8, 12];
export const EMPHASIS_RANGE: Record<Emphasis, [number, number]> = { power: [5, 10], endurance: [8, 15] };
export const UPPER_STEP_KG = 2.5;
export const LOWER_STEP_KG = 5;
export const DELOAD_FACTOR = 0.9;
/** Effort (1-10) from this value up counts as "nothing left in the tank": no increase. */
export const MAX_EFFORT = 9;

export interface PastSet { reps: number; weightKg?: number }
export interface PastSession { date: DateKey; sets: PastSet[]; effort?: number }

export interface Meta { equipment?: Equipment; lower?: boolean; repRange?: [number, number] }

export interface CoachInput {
  /** newest first, 1-3 sessions */
  sessions: PastSession[];
  name: string;
  /** exercise metadata (library or routine step); anything missing is guessed from the name */
  meta?: Meta;
  /** DNA fitness.emphasis, when the engine exposes it */
  emphasis?: Emphasis;
  /** a cycle "lighter" day: never add load */
  lighterDay?: boolean;
}

export interface Suggestion {
  kind: CoachKind;
  reason: CoachReason;
  /** weight for every set (absent for bodyweight) */
  weightKg?: number;
  repsLo: number;
  repsHi: number;
  /** what "Use" puts into each set */
  reps: number;
  /** the previous session's top set, for the Why? text */
  from: { reps: number; weightKg?: number };
  range: [number, number];
  /** absent for suggestions without a cited source */
  evidence?: EvidenceRef;
}

const LOWER = /squat|deadlift|lunge|thrust|leg|calf|calves|glute|hamstring|step.?up|čuč|mrtvo|iskora|nož|listov|glut/i;
const BODYWEIGHT = /push.?up|pull.?up|chin.?up|dip|plank|sit.?up|crunch|burpee|sklek|zgib|propadanj|trbušnj/i;
const DUMBBELL = /dumbbell|\bdb\b|bučic/i;
const MACHINE = /machine|cable|press|pulldown|smith|sprava|kolotur/i;

/** Equipment and lower/upper guessed from the name and whether a weight was ever logged. Library metadata wins when given. */
export function classifyExercise(name: string, hasWeight: boolean, meta?: Meta): { equipment: Equipment; lower: boolean } {
  const equipment: Equipment = meta?.equipment ?? (!hasWeight || BODYWEIGHT.test(name) ? 'bodyweight' : DUMBBELL.test(name) ? 'dumbbell' : MACHINE.test(name) ? 'machine' : 'barbell');
  return { equipment, lower: meta?.lower ?? LOWER.test(name) };
}

/** The next dumbbell on a typical rack: 1 kg steps under 10 kg, 2.5 kg up to 25 kg, 5 kg above. */
export const dumbbellStep = (kg: number): number => (kg < 10 ? 1 : kg < 25 ? 2.5 : 5);

const round2 = (n: number) => Math.round(n * 100) / 100;
const roundTo = (n: number, inc: number) => round2(Math.round(n / inc) * inc);

/** The sets of the last `n` saved sessions (newest first) that did this exercise: only done sets, before `beforeDate` when given. */
export function recentSessions(workouts: Workout[], name: string, beforeDate?: DateKey, n = 3): PastSession[] {
  const same = (a: string) => a.trim().toLowerCase() === name.trim().toLowerCase();
  const out: PastSession[] = [];
  const sorted = workouts.filter((w) => !w.deletedAt && (!beforeDate || w.date < beforeDate))
    .sort((a, b) => (b.date + (b.startedAt ?? '')).localeCompare(a.date + (a.startedAt ?? '')));
  for (const w of sorted) {
    const ex = w.exercises.find((e) => same(e.name));
    const sets = (ex?.sets ?? []).filter((s) => s.done && s.reps != null).map((s) => ({ reps: s.reps as number, ...(s.weightKg != null ? { weightKg: s.weightKg } : {}) }));
    if (!sets.length) continue;
    out.push({ date: w.date, sets, ...(w.perceivedEffort ? { effort: w.perceivedEffort } : {}) });
    if (out.length >= n) break;
  }
  return out;
}

const topWeight = (s: PastSession): number => Math.max(0, ...s.sets.map((x) => x.weightKg ?? 0));
const repsAt = (s: PastSession, kg: number): number => s.sets.filter((x) => (x.weightKg ?? 0) === kg).reduce((a, x) => a + x.reps, 0);
const minReps = (s: PastSession): number => Math.min(...s.sets.map((x) => x.reps));

/** Did session `a` do more than the session `b` before it: heavier, or the same weight with more reps? */
export function beat(a: PastSession, b: PastSession): boolean {
  const wa = topWeight(a), wb = topWeight(b);
  if (wa !== wb) return wa > wb;
  return repsAt(a, wa) > repsAt(b, wb);
}

/** Lifts that went up: finished exercises that beat the same exercise in the session before. First-time exercises do not count. */
export function liftsUp(done: { name: string; sets: { reps: number; weightKg?: number; done: boolean }[] }[], workouts: Workout[], date: DateKey): number {
  let n = 0;
  for (const e of done) {
    const sets = e.sets.filter((s) => s.done).map((s) => ({ reps: s.reps, ...(s.weightKg != null ? { weightKg: s.weightKg } : {}) }));
    const prev = recentSessions(workouts, e.name, date, 1)[0];
    if (sets.length && prev && beat({ date, sets }, prev)) n++;
  }
  return n;
}

/** The suggestion for today, or null when there is nothing worth saying (no history, or the usual sets are already right). */
export function suggest(input: CoachInput): Suggestion | null {
  const [s0, s1, s2] = input.sessions;
  if (!s0) return null;
  const hasWeight = input.sessions.some((s) => s.sets.some((x) => !!x.weightKg));
  const { equipment, lower } = classifyExercise(input.name, hasWeight, input.meta);
  const range: [number, number] = input.emphasis ? EMPHASIS_RANGE[input.emphasis] : input.meta?.repRange ?? DEFAULT_RANGE;
  const [lo, hi] = range;
  const bw = equipment === 'bodyweight';
  const kg = bw ? 0 : topWeight(s0);
  const from = { reps: Math.max(...s0.sets.map((x) => x.reps)), ...(bw ? {} : { weightKg: kg }) };
  const base = { range, from, repsLo: lo, repsHi: hi };
  const step = equipment === 'dumbbell' ? dumbbellStep(kg) : lower ? LOWER_STEP_KG : UPPER_STEP_KG;
  const weight = (w: number) => (bw ? {} : { weightKg: w });

  // stalled twice in a row: this session and the one before it both did no more than the session before them
  if (s1 && s2 && !beat(s0, s1) && !beat(s1, s2)) {
    if (bw) {
      const reps = Math.max(1, Math.round(minReps(s0) * DELOAD_FACTOR));
      return { ...base, kind: 'deload', reason: 'stalled', reps, ...weight(0) };
    }
    return { ...base, kind: 'deload', reason: 'stalled', ...weight(roundTo(kg * DELOAD_FACTOR, equipment === 'dumbbell' ? dumbbellStep(kg * DELOAD_FACTOR) : UPPER_STEP_KG)), reps: Math.min(hi, Math.max(lo, minReps(s0))) };
  }
  const allTop = s0.sets.every((x) => x.reps >= hi);
  const effortMaxed = (s0.effort ?? 0) >= MAX_EFFORT;
  if (allTop) {
    if (input.lighterDay || effortMaxed) return { ...base, kind: 'hold', reason: input.lighterDay ? 'lighterDay' : 'topOfRange', reps: minReps(s0), ...weight(kg) };
    if (bw) return { ...base, kind: 'add', reason: 'topOfRangeReps', reps: minReps(s0) + 1, evidence: PROGRESSION_EVIDENCE, ...weight(0) };
    return { ...base, kind: 'add', reason: 'topOfRange', reps: lo, evidence: PROGRESSION_EVIDENCE, ...weight(round2(kg + step)) };
  }
  if (s0.sets.some((x) => x.reps < lo)) {
    if (s1 && s1.sets.some((x) => x.reps < lo) && topWeight(s1) === kg && !bw) {
      return { ...base, kind: 'below', reason: 'belowRangeTwice', reps: lo, weightKg: Math.max(0, round2(kg - step)) };
    }
    return { ...base, kind: 'hold', reason: 'belowRange', reps: minReps(s0), ...weight(kg) };
  }
  return { ...base, kind: 'hold', reason: 'topOfRange', reps: minReps(s0), ...weight(kg) };
}

/** Only these are worth a line in the UI; "hold" means the sets are already as suggested. */
export const worthShowing = (s: Suggestion | null): s is Suggestion => !!s && s.kind !== 'hold';

/** Apply a suggestion to the sets of the exercise: same number of sets, reps and kg set; done flags untouched. */
export function applySuggestion<T extends { reps: number; weightKg?: number }>(sets: T[], s: Suggestion): T[] {
  return sets.map((x) => {
    const { weightKg: _w, ...rest } = x; void _w;
    return { ...rest, reps: s.reps, ...(s.weightKg != null && s.weightKg > 0 ? { weightKg: s.weightKg } : {}) } as T;
  });
}

/**
 * The rep range to coach inside. DNA (`fitness.repRange`, only when the engine exposes it) wins; then the routine step's planned reps
 * (the top of the range, the low end from the library or two below); then the library default; else the generic 8-12.
 */
export function repRangeFor(o: { dna?: [number, number]; planned?: number; library?: [number, number] }): [number, number] {
  if (o.dna) return o.dna;
  if (o.planned && o.planned >= 1) {
    const lo = o.library ? Math.min(o.library[0], o.planned) : Math.max(1, o.planned - 2);
    return [lo, o.planned];
  }
  return o.library ?? DEFAULT_RANGE;
}
