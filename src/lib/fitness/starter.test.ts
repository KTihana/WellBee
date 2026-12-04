import { describe, expect, it } from 'vitest';
import { starterRoutines } from './starter.ts';

let n = 0;
const base = { lang: 'en', names: { leg: 'Leg day', full: 'Full body', knee: 'Knee-safe lower body', incline: 'Incline walk', easy: 'Easy walk' }, newId: () => `s${n++}` };

describe('starter routines', () => {
  it('fresh profile: Leg day, Full body, Knee-safe and an easy walk, no questions asked', () => {
    const r = starterRoutines(base);
    expect(r.map((x) => x.routine.name)).toEqual(['Leg day', 'Full body', 'Knee-safe lower body', 'Easy walk']);
    for (const s of r.filter((x) => x.routine.kind === 'workout')) { expect(s.routine.steps.length).toBeGreaterThanOrEqual(3); expect(s.routine.steps.every((x) => x.sets && (x.reps || x.durationSec) && x.exerciseRef)).toBe(true); }
    expect(r[3].routine.steps[0]).toMatchObject({ exerciseRef: 'brisk-walk', durationSec: 35 * 60 });
  });
  it('suggested week: two strength days, two walks, no two on the same day, Knee-safe left unscheduled', () => {
    const r = starterRoutines(base);
    const days = r.flatMap((x) => x.days);
    expect(new Set(days).size).toBe(days.length);
    expect(days).toHaveLength(4);
    expect(r.find((x) => x.key === 'knee')!.days).toEqual([]);
  });
  it('GDF5 style joint-care marker: the walk is an incline walk (when a treadmill is there)', () => {
    const dna = { warmUp: { markers: [{ id: 'm', gene: 'GDF5', genotype: 'AA', evidence: 'moderate' as const }] } };
    expect(starterRoutines({ ...base, dna, place: 'gym' }).at(-1)!.routine).toMatchObject({ name: 'Incline walk' });
    expect(starterRoutines({ ...base, dna, place: 'gym' }).at(-1)!.routine.steps[0].exerciseRef).toBe('incline-walk');
    expect(starterRoutines({ ...base, dna }).at(-1)!.routine.name).toBe('Easy walk'); // no machines at home
  });
  it('ACTN3 rep range sets the reps of the big lifts', () => {
    const dna = { repRange: { min: 8, max: 12, markers: [] } };
    expect(starterRoutines({ ...base, dna })[0].routine.steps[0].reps).toBe(10);
  });
  it('Croatian names come from the library', () => {
    expect(starterRoutines({ ...base, lang: 'hr' })[3].routine.steps[0].title).toBe('Brzi hod');
  });
});
