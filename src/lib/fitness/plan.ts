import type { CycleModel } from '../cycle.ts';
import type { DateKey, Equipment, Goal } from '../db/entities.ts';
import { phaseAdjustments, type AdjustReason, type EvidenceRef, EVIDENCE as PHASE_EVIDENCE } from '../phase-plan.ts';
import { addDays } from '../recurrence.ts';
import { available, EXERCISES, exerciseById, GYM_EQUIPMENT, type Exercise, type Pattern } from './library.ts';

/**
 * Weekly plan generator: pure (no clock, no storage, no React). Goal + days + minutes + equipment in, a week of sessions out,
 * each with a Why? trace. Inputs from DNA come ONLY from what the engine exposes (fitness.repRange, fitness.recoveryDays,
 * fitness.injuryPrevention); nothing is invented. Evidence labels are entries of docs/evidence (plan.test.ts checks them).
 * Days are 0 = Monday .. 6 = Sunday (the ISO weekday minus one).
 */

export const EVIDENCE = {
  strength: { id: 'bl.pa.strength', level: 'strong' },
  frequency: { id: 'res.fit.strength-frequency', level: 'moderate' },
  steps: { id: 'res.fit.steps', level: 'moderate' },
  lighter: PHASE_EVIDENCE.lighter,
  pregnancy: { id: 'po.activity', level: 'strong' },
} as const satisfies Record<string, EvidenceRef>;

/** DNA-derived inputs (see `dnaFitness` in dna.ts). Each carries the markers behind it for Why?. */
export interface Marker { id: string; gene: string; genotype: string; evidence: 'strong' | 'moderate' | 'preliminary' }
export interface DnaFitness {
  /** ACTN3: rep range for compound lifts */
  repRange?: { min: number; max: number; markers: Marker[] };
  /** recovery-related markers: a rest day between hard sessions */
  recovery?: { markers: Marker[] };
  /** tendon / collagen / joint markers: a short warm-up before strength sessions */
  warmUp?: { markers: Marker[] };
  /** ACTN3: a power or an endurance lean (strong or moderate evidence only); shown as a tip, the rep range already follows it */
  emphasis?: { kind: 'power' | 'endurance'; markers: Marker[] };
}

export interface PlanInput {
  goals: Goal[];
  /** strength days per week, 1-5 (default 3) */
  strengthDays?: number;
  /** minutes per strength session (default 40) */
  minutes?: number;
  place?: 'home' | 'gym';
  /** home equipment (default dumbbells); a gym means everything */
  equipment?: Equipment[];
  /** Walks per week (default 2) and minutes each (default 45) */
  walkDays?: number;
  walkMinutes?: number;
  dna?: DnaFitness | null;
  /** days of this week (0-6) the cycle says go lighter */
  lighter?: Partial<Record<number, AdjustReason>>;
  pregnant?: boolean;
}

export const DEFAULTS = { strengthDays: 3, minutes: 40, walkDays: 2, walkMinutes: 45, place: 'home' as const, equipment: ['dumbbells'] as Equipment[] };

export interface PlanExercise { exerciseId: string; sets: number; reps: number; /** target range shown to her */ repsMin: number; repsMax: number; restSec: number; warmUp?: boolean; /** a hold (plank): `reps`, `repsMin` and `repsMax` are seconds */ hold?: boolean }
export interface PlanSession {
  id: string;
  kind: 'strength' | 'walk';
  /** weekdays 0-6 it repeats on */
  days: number[];
  minutes: number;
  exercises: PlanExercise[];
}
export interface WeekDay { day: number; kind: 'strength' | 'walk' | 'rest'; sessionId?: string; lighter?: { reason: AdjustReason; evidence: EvidenceRef } }
export type WhyKind = 'guideline' | 'goal' | 'dna' | 'cycle' | 'pregnancy' | 'equipment';
export interface WhyItem { kind: WhyKind; key: string; vars?: Record<string, string | number>; evidence?: EvidenceRef; markers?: Marker[] }
export interface Plan {
  sessions: PlanSession[];
  week: WeekDay[];
  strengthDays: number;
  walkDays: number;
  walkMinutes: number;
  /** total planned minutes in the week (strength + walks) */
  weekMinutes: number;
  warmUp: boolean;
  why: WhyItem[];
}

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Strength weekdays spread over the week; with `gap` never two days in a row (at most 3). */
export function strengthWeekdays(n: number, gap: boolean): number[] {
  const k = clamp(Math.round(n), 1, gap ? 3 : 5);
  return ({ 1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5] } as Record<number, number[]>)[k];
}

/** Walk days spread over the days that are not strength days. */
export function walkWeekdays(n: number, strength: number[]): number[] {
  const free = [0, 1, 2, 3, 4, 5, 6].filter((d) => !strength.includes(d));
  const k = Math.min(Math.max(0, Math.round(n)), free.length);
  return Array.from({ length: k }, (_, i) => free[Math.floor(((i + 0.5) * free.length) / k)]);
}

// Pregnancy: no long lying on the back (po.activity), nothing jumpy.
export const SUPINE = new Set(['dead-bug', 'glute-bridge', 'single-leg-glute-bridge', 'hip-thrust', 'hamstring-stretch']);
const COMPOUND: ReadonlySet<Pattern> = new Set(['squat', 'hinge', 'lunge', 'push', 'pull']);
const FULL_A: Pattern[] = ['squat', 'push', 'hinge', 'pull', 'core', 'lunge', 'accessory'];
const FULL_B: Pattern[] = ['lunge', 'pull', 'hinge', 'push', 'core', 'squat', 'accessory'];
const UPPER: Pattern[] = ['push', 'pull', 'push', 'pull', 'core', 'accessory'];
const LOWER: Pattern[] = ['squat', 'hinge', 'lunge', 'hinge', 'accessory', 'core'];
const WARM_UP = ['cat-cow', 'worlds-greatest-stretch', 'open-book'];

interface Ctx { have: Equipment[]; cap: 1 | 2 | 3; pregnant: boolean; sets: number; range: [number, number]; restBonus: number; strengthGoal: boolean }

function pick(pattern: Pattern, ctx: Ctx, used: Set<string>): Exercise | undefined {
  const list = EXERCISES.filter((e) => e.kind === 'strength' && e.pattern === pattern && (e.unit === 'reps' || (e.unit === 'sec' && pattern === 'core' && !ctx.pregnant)) && e.level <= ctx.cap && available(e, ctx.have) && !(ctx.pregnant && SUPINE.has(e.id)))
    .sort((a, b) => b.level - a.level || b.equipment.length - a.equipment.length); // hardest she can do; equal: prefer what uses her equipment
  const fresh = list.filter((e) => !used.has(e.id));
  return (fresh.length ? fresh : list)[0];
}

const mid = (a: number, b: number) => Math.round((a + b) / 2);
const estMin = (x: PlanExercise) => (x.warmUp ? 1.5 : (x.sets * (40 + x.restSec)) / 60 + 0.5);

function buildStrength(id: string, slots: Pattern[], ctx: Ctx, minutes: number, warm: PlanExercise[], used: Set<string>): PlanSession {
  const out: PlanExercise[] = [...warm];
  let total = warm.reduce((s, x) => s + estMin(x), 0);
  for (const pat of slots) {
    const ex = pick(pat, ctx, used);
    if (!ex || out.some((x) => x.exerciseId === ex.id)) continue;
    const compound = COMPOUND.has(ex.pattern);
    const [lo, hi] = compound ? ctx.range : ex.reps;
    const x: PlanExercise = { exerciseId: ex.id, sets: compound && ctx.strengthGoal ? Math.max(ctx.sets, 4) : ctx.sets, reps: mid(lo, hi), repsMin: lo, repsMax: hi, restSec: ex.restSec + (compound ? ctx.restBonus : 0), ...(ex.unit === 'sec' ? { hold: true } : {}) };
    if (out.length - warm.length >= 3 && total + estMin(x) > minutes) break;
    out.push(x); used.add(ex.id); total += estMin(x);
  }
  return { id, kind: 'strength', days: [], minutes: Math.max(10, Math.round(total / 5) * 5), exercises: out };
}

/** Which weekdays of the week starting `monday` are lighter days by the cycle (reuses phase-plan: late luteal, heavy flow today). */
export function lighterDays(model: CycleModel, monday: DateKey, today: DateKey, paused: boolean, flowToday?: number): Partial<Record<number, AdjustReason>> {
  const out: Partial<Record<number, AdjustReason>> = {};
  for (let d = 0; d < 7; d++) {
    const date = addDays(monday, d);
    if (date < today) continue;
    const a = phaseAdjustments({ model, today: date, paused, items: [{ id: 'w', type: 'workout', done: false }], flowToday: date === today ? flowToday : undefined }).find((x) => x.kind === 'lighter');
    if (a) out[d] = a.reason;
  }
  return out;
}

export function generatePlan(input: PlanInput): Plan {
  const pregnant = !!input.pregnant;
  const goals = input.goals ?? [];
  const strengthGoal = goals.includes('strength');
  const dna = input.dna ?? null;
  const gap = !!dna?.recovery;
  const wantDays = clamp(Math.round(input.strengthDays ?? DEFAULTS.strengthDays), 1, 5);
  const strengthDays = strengthWeekdays(pregnant ? Math.min(wantDays, 3) : wantDays, gap || pregnant);
  const minutes = clamp(Math.round(input.minutes ?? DEFAULTS.minutes), 20, 90);
  const gym = input.place === 'gym';
  const have: Equipment[] = gym ? GYM_EQUIPMENT : (input.equipment?.length ? input.equipment.filter((q) => q !== 'none') : DEFAULTS.equipment);
  const walkn = clamp(Math.round(input.walkDays ?? DEFAULTS.walkDays), 0, 7 - strengthDays.length);
  const walkmin = clamp(Math.round(input.walkMinutes ?? DEFAULTS.walkMinutes), 15, 90);
  const baseRange: [number, number] = strengthGoal ? [5, 8] : [8, 12];
  const range: [number, number] = dna?.repRange ? [dna.repRange.min, dna.repRange.max] : baseRange;
  const ctx: Ctx = { have, cap: pregnant ? 2 : strengthGoal ? 3 : 2, pregnant, sets: 3, range, restBonus: strengthGoal ? 30 : 0, strengthGoal };

  const warmUp = !!dna?.warmUp;
  const warm: PlanExercise[] = warmUp ? WARM_UP.map((id) => exerciseById(id)!).filter((e) => available(e, have)).map((e) => ({ exerciseId: e.id, sets: 1, reps: mid(...e.reps), repsMin: e.reps[0], repsMax: e.reps[1], restSec: 0, warmUp: true })) : [];

  const sessions: PlanSession[] = [];
  const used = new Set<string>();
  const upperLower = strengthDays.length >= 4;
  const kinds: [string, Pattern[]][] = upperLower ? [['A', UPPER], ['B', LOWER]] : [['A', FULL_A], ['B', FULL_B]];
  strengthDays.forEach((day, i) => {
    const [sid, slots] = kinds[i % 2];
    let s = sessions.find((x) => x.id === sid);
    if (!s) { s = buildStrength(sid, slots, ctx, minutes, warm, used); sessions.push(s); }
    s.days.push(day);
  });
  const walkdays = walkWeekdays(walkn, strengthDays);
  if (walkdays.length) {
    sessions.push({ id: 'Z', kind: 'walk', days: walkdays, minutes: walkmin, exercises: [{ exerciseId: 'brisk-walk', sets: 1, reps: walkmin, repsMin: walkmin, repsMax: walkmin, restSec: 0 }] });
  }

  const lighter = pregnant ? {} : input.lighter ?? {};
  const week: WeekDay[] = Array.from({ length: 7 }, (_, d) => {
    const s = sessions.find((x) => x.days.includes(d));
    const base: WeekDay = { day: d, kind: s?.kind ?? 'rest', ...(s ? { sessionId: s.id } : {}) };
    return s?.kind === 'strength' && lighter[d] ? { ...base, lighter: { reason: lighter[d]!, evidence: EVIDENCE.lighter } } : base;
  });
  const weekMinutes = sessions.reduce((sum, s) => sum + s.minutes * s.days.length, 0);

  const why: WhyItem[] = [];
  why.push({ kind: 'guideline', key: 'strength2', evidence: EVIDENCE.strength, vars: { days: strengthDays.length } });
  if (strengthDays.length >= 2) why.push({ kind: 'guideline', key: 'frequency', evidence: EVIDENCE.frequency });
  why.push({ kind: 'guideline', key: 'steps', evidence: EVIDENCE.steps });
  if (strengthGoal) why.push({ kind: 'goal', key: 'strength' });
  if (goals.includes('fatLoss')) why.push({ kind: 'goal', key: 'fatLoss' });
  if (goals.includes('longevity')) why.push({ kind: 'goal', key: 'longevity' });
  why.push({ kind: 'equipment', key: gym ? 'gym' : 'home' });
  if (dna?.repRange) why.push({ kind: 'dna', key: 'repRange', markers: dna.repRange.markers, vars: { min: dna.repRange.min, max: dna.repRange.max } });
  if (dna?.recovery) why.push({ kind: 'dna', key: 'recovery', markers: dna.recovery.markers });
  if (dna?.warmUp) why.push({ kind: 'dna', key: 'warmUp', markers: dna.warmUp.markers });
  const lightDays = week.filter((w) => w.lighter);
  if (lightDays.length) why.push({ kind: 'cycle', key: lightDays[0].lighter!.reason, evidence: EVIDENCE.lighter, vars: { day: lightDays[0].day } });
  if (pregnant) why.push({ kind: 'pregnancy', key: 'light', evidence: EVIDENCE.pregnancy });

  return { sessions, week, strengthDays: strengthDays.length, walkDays: walkdays.length, walkMinutes: walkmin, weekMinutes, warmUp, why };
}
