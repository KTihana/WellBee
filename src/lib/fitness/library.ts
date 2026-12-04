import raw from '../../data/fitness/exercises.json';
import type { Equipment } from '../db/entities.ts';

/** Offline exercise library (src/data/fitness/exercises.json): plain form cues, swaps and defaults. Pure and typed. */
export type ExerciseKind = 'strength' | 'cardio' | 'mobility';
export type Pattern = 'squat' | 'hinge' | 'lunge' | 'push' | 'pull' | 'core' | 'accessory' | 'mobility' | 'cardio';
export type Muscle = 'quads' | 'glutes' | 'hamstrings' | 'calves' | 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'core' | 'hips' | 'heart';
export type Lang = 'en' | 'hr';

export interface Exercise {
  id: string;
  name: Record<Lang, string>;
  muscles: Muscle[];
  /** everything needed (none = bodyweight) */
  equipment: Exclude<Equipment, 'none'>[];
  kind: ExerciseKind;
  pattern: Pattern;
  /** 1 easy .. 3 hardest */
  level: 1 | 2 | 3;
  /** what the rep range counts: repetitions, seconds held or minutes */
  unit: 'reps' | 'sec' | 'min';
  reps: [number, number];
  restSec: number;
  cues: Record<Lang, string[]>;
  easier?: string;
  harder?: string;
}

export const EXERCISES: readonly Exercise[] = raw as unknown as Exercise[];
const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));

export const exerciseById = (id: string | undefined): Exercise | undefined => (id ? BY_ID.get(id) : undefined);
export const exerciseName = (e: Exercise, lang: string): string => e.name[lang === 'hr' ? 'hr' : 'en'];

const norm = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

/** HR names used before the wording was refined; steps saved with them still find their exercise. */
const OLD_HR: Record<string, string> = { 'goblet cucanj': 'goblet-squat', 'rumunjsko mrtvo dizanje s utezima': 'dumbbell-romanian-deadlift', 'iskorak unatrag s utezima': 'dumbbell-reverse-lunge', 'iskorak u mjestu s utezima': 'dumbbell-split-squat', 'hod uzbrdo na traci': 'incline-walk', 'podizanje kukova': 'glute-bridge', 'podizanje kukova na jednoj nozi': 'single-leg-glute-bridge' };

/** The exercise whose EN or HR name equals `name` (case and accent insensitive). Lets old free-text steps find their cues. */
export function exerciseByName(name: string): Exercise | undefined {
  const n = norm(name);
  if (OLD_HR[n]) return BY_ID.get(OLD_HR[n]);
  return n ? EXERCISES.find((e) => norm(e.name.en) === n || norm(e.name.hr) === n) : undefined;
}

/** Can this exercise be done with what she has? Bodyweight always; `equipment` is what she owns (or the gym: everything). */
export function available(e: Exercise, have: readonly Equipment[]): boolean {
  return e.equipment.every((q) => have.includes(q));
}

/** Everything a gym offers. */
export const GYM_EQUIPMENT: Equipment[] = ['dumbbells', 'bands', 'barbell', 'machines', 'kettlebell', 'bench'];

/** Search by name (either language) and muscle id; empty query lists all. Best matches (prefix) first. */
export function searchExercises(query: string, opts: { kind?: ExerciseKind } = {}): Exercise[] {
  const q = norm(query);
  const pool = EXERCISES.filter((e) => !opts.kind || e.kind === opts.kind);
  if (!q) return [...pool];
  const score = (e: Exercise) => {
    const names = [norm(e.name.en), norm(e.name.hr)];
    if (names.some((n) => n.startsWith(q))) return 0;
    if (names.some((n) => n.includes(q))) return 1;
    if (e.muscles.some((m) => m.startsWith(q))) return 2;
    return 3;
  };
  return pool.map((e) => [e, score(e)] as const).filter(([, s]) => s < 3).sort((a, b) => a[1] - b[1]).map(([e]) => e);
}

/** Swap ideas for a current exercise: its easier / harder ones first, then others of the same pattern she can do. */
export function swapSuggestions(current: Exercise | undefined, have: readonly Equipment[], limit = 6): Exercise[] {
  if (!current) return [];
  const seen = new Set<string>([current.id]);
  const out: Exercise[] = [];
  const add = (e: Exercise | undefined) => { if (e && !seen.has(e.id) && available(e, have)) { seen.add(e.id); out.push(e); } };
  add(exerciseById(current.easier)); add(exerciseById(current.harder));
  for (const e of EXERCISES) if (e.pattern === current.pattern && e.kind === current.kind) add(e);
  return out.slice(0, limit);
}
