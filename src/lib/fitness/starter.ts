/** Ready-made routines for the first time Fitness opens (pure): picked from the DNA inputs and what she has, with a suggested week. No questions. */
import type { Equipment, Routine, RoutineStep } from '../db/entities.ts';
import { available, exerciseById, exerciseName, GYM_EQUIPMENT, type Exercise } from './library.ts';
import { DEFAULTS, generatePlan, strengthWeekdays, walkWeekdays, type DnaFitness } from './plan.ts';

export type NewRoutine = Omit<Routine, 'id' | 'createdAt' | 'updatedAt'>;
export interface Starter { key: 'leg' | 'full' | 'knee' | 'walk'; routine: NewRoutine; /** ISO weekdays 1..7 it is scheduled on; empty = ready but not scheduled */ days: number[] }
export interface StarterInput {
  lang: string; names: { leg: string; full: string; knee: string; incline: string; easy: string };
  /** what she owns (null = unknown: dumbbells) */ have?: Equipment[] | null; place?: 'home' | 'gym';
  dna?: DnaFitness | null; pregnant?: boolean; newId: () => string;
}

export const WALK_MIN = 35;
export const DEFAULT_TIME = '17:30';

const LEG: string[][] = [['hip-thrust', 'glute-bridge'], ['dumbbell-romanian-deadlift', 'band-good-morning', 'bodyweight-squat'], ['bulgarian-split-squat', 'dumbbell-split-squat', 'split-squat'], ['goblet-squat', 'bodyweight-squat'], ['calf-raise']];
const KNEE: string[][] = [['hip-thrust', 'glute-bridge'], ['dumbbell-romanian-deadlift', 'band-good-morning', 'single-leg-glute-bridge'], ['leg-curl', 'single-leg-glute-bridge', 'glute-bridge'], ['calf-raise']];

/** Is the DNA hinting at joint care (GDF5 and friends)? Then the walk is an incline walk, not running. */
export const jointCare = (dna?: DnaFitness | null): boolean => !!dna?.warmUp?.markers.length;

function stepFor(e: Exercise, lang: string, id: string, o: { sets?: number; reps?: number } = {}): RoutineStep {
  const [lo, hi] = e.reps;
  if (e.unit === 'sec') return { id, title: exerciseName(e, lang), exerciseRef: e.id, sets: o.sets ?? 3, durationSec: o.reps ?? Math.round((lo + hi) / 2), restSec: e.restSec }; // a hold: seconds, not reps
  return { id, title: exerciseName(e, lang), exerciseRef: e.id, sets: o.sets ?? 3, reps: o.reps ?? Math.round((lo + hi) / 2), restSec: e.restSec };
}

function pickList(lists: string[][], have: Equipment[], i: StarterInput, repMid?: number): RoutineStep[] {
  const used = new Set<string>();
  const out: RoutineStep[] = [];
  lists.forEach((ids, n) => {
    const e = ids.map(exerciseById).find((x): x is Exercise => !!x && available(x, have) && !used.has(x.id));
    if (!e) return;
    used.add(e.id);
    out.push(stepFor(e, i.lang, i.newId(), { sets: n === 0 ? 4 : 3, reps: e.pattern === 'accessory' ? undefined : repMid }));
  });
  return out;
}

export function starterRoutines(i: StarterInput): Starter[] {
  const have: Equipment[] = i.place === 'gym' ? GYM_EQUIPMENT : i.have?.length ? i.have.filter((q) => q !== 'none') : DEFAULTS.equipment;
  const dna = i.dna ?? null;
  const repMid = dna?.repRange ? Math.round((dna.repRange.min + dna.repRange.max) / 2) : undefined;
  const base = { kind: 'workout' as const, defaultTime: DEFAULT_TIME, source: 'wellbee' as const };

  const plan = generatePlan({ goals: [], strengthDays: 3, minutes: 40, place: i.place ?? 'home', equipment: have, dna, pregnant: i.pregnant });
  const a = plan.sessions.find((s) => s.id === 'A' && s.kind === 'strength');
  const fullSteps: RoutineStep[] = (a?.exercises ?? []).filter((x) => !x.warmUp).map((x) => stepFor(exerciseById(x.exerciseId)!, i.lang, i.newId(), { sets: x.sets, reps: x.reps }));
  const leg = pickList(LEG, have, i, repMid);
  const knee = pickList(KNEE, have, i, repMid);

  const gap = !!dna?.recovery || !!i.pregnant;
  const strengthDays = strengthWeekdays(2, gap).map((d) => d + 1);
  const walkDays = walkWeekdays(2, strengthDays.map((d) => d - 1)).map((d) => d + 1);
  const walkEx = exerciseById(jointCare(dna) && available(exerciseById('incline-walk')!, have) ? 'incline-walk' : 'brisk-walk')!;
  const walkName = walkEx.id === 'incline-walk' ? i.names.incline : i.names.easy;

  const out: Starter[] = [];
  if (leg.length >= 3) out.push({ key: 'leg', routine: { ...base, name: i.names.leg, steps: leg, defaultDurationMin: 45, defaultRepeat: { kind: 'weekdays', days: [strengthDays[0]] } }, days: [strengthDays[0]] });
  if (fullSteps.length >= 3) out.push({ key: 'full', routine: { ...base, name: i.names.full, steps: fullSteps, defaultDurationMin: 40, defaultRepeat: { kind: 'weekdays', days: [strengthDays[1]] } }, days: [strengthDays[1]] });
  if (knee.length >= 3) out.push({ key: 'knee', routine: { ...base, name: i.names.knee, steps: knee, defaultDurationMin: 35, defaultRepeat: { kind: 'none' } }, days: [] });
  out.push({ key: 'walk', routine: { kind: 'custom', name: walkName, steps: [{ id: i.newId(), title: exerciseName(walkEx, i.lang), exerciseRef: walkEx.id, durationSec: WALK_MIN * 60 }], defaultTime: DEFAULT_TIME, defaultDurationMin: WALK_MIN, defaultRepeat: { kind: 'weekdays', days: walkDays }, source: 'wellbee' }, days: walkDays });
  return out;
}
