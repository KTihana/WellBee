import { describe, expect, it } from 'vitest';
import { available, EXERCISES, exerciseById, exerciseByName, searchExercises, swapSuggestions } from './library.ts';

describe('exercise library', () => {
  it('has about 60 exercises with unique ids and both languages', () => {
    expect(EXERCISES.length).toBeGreaterThanOrEqual(55);
    expect(new Set(EXERCISES.map((e) => e.id)).size).toBe(EXERCISES.length);
    for (const e of EXERCISES) {
      expect(e.name.en && e.name.hr, e.id).toBeTruthy();
      expect(e.cues.en.length, e.id).toBeGreaterThanOrEqual(2);
      expect(e.cues.en.length, e.id).toBeLessThanOrEqual(3);
      expect(e.cues.hr.length, e.id).toBe(e.cues.en.length);
      expect(e.reps[0], e.id).toBeLessThanOrEqual(e.reps[1]);
    }
  });
  it('swap ids exist, never point at itself, and cover bodyweight, dumbbells, bands, machines and cardio', () => {
    for (const e of EXERCISES) for (const id of [e.easier, e.harder]) if (id) { expect(exerciseById(id), `${e.id} -> ${id}`).toBeDefined(); expect(id).not.toBe(e.id); }
    const eq = new Set(EXERCISES.flatMap((e) => e.equipment));
    for (const q of ['dumbbells', 'bands', 'machines', 'barbell', 'kettlebell', 'bench']) expect(eq.has(q as never), q).toBe(true);
    expect(EXERCISES.some((e) => e.kind === 'cardio')).toBe(true);
    expect(EXERCISES.some((e) => e.kind === 'mobility')).toBe(true);
  });
  it('finds by name in either language, ignoring accents and case', () => {
    expect(exerciseByName('  goblet squat ')?.id).toBe('goblet-squat');
    expect(exerciseByName('Cucanj na stolici')?.id).toBe('chair-squat');
    expect(exerciseByName('nothing like this')).toBeUndefined();
    expect(searchExercises('squat')[0].name.en.toLowerCase()).toContain('squat');
    expect(searchExercises('')).toHaveLength(EXERCISES.length);
  });
  it('swaps only offer what she can do', () => {
    const cur = exerciseById('goblet-squat');
    const s = swapSuggestions(cur, ['dumbbells']);
    expect(s.length).toBeGreaterThan(0);
    for (const e of s) expect(available(e, ['dumbbells'])).toBe(true);
    expect(s.map((e) => e.id)).not.toContain('barbell-back-squat');
  });
});
