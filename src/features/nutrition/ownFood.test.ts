import { describe, expect, it } from 'vitest';
import { ownProduct, ownValid } from './ownFood.ts';

describe('ownProduct', () => {
  it('per portion: scales to 100 g, keeps the portion, logs the portion grams', () => {
    const { draft, grams } = ownProduct({ name: ' Lentil stew ', kcal: 300, protein: 15, basis: 'portion', portionG: 250 }, 'own-x');
    expect(draft.nutrients).toEqual({ kcal: 120, protein: 6 });
    expect(draft.servingG).toBe(250); expect(grams).toBe(250); expect(draft.name).toBe('Lentil stew'); expect(draft.code).toBe('own-x');
  });
  it('per 100 g: as typed, logs 100 g, no serving', () => {
    const { draft, grams } = ownProduct({ name: 'Bar', kcal: 400, carbs: 50, fat: 0, basis: 'per100' }, 'own-y');
    expect(draft.nutrients).toEqual({ kcal: 400, carbs: 50, fat: 0 });
    expect(draft.servingG).toBeUndefined(); expect(grams).toBe(100);
  });
  it('a macro left empty stays unknown, never 0', () => { expect(Object.keys(ownProduct({ name: 'x', kcal: 100, basis: 'per100' }).draft.nutrients)).toEqual(['kcal']); });
});

describe('ownValid', () => {
  it('needs a name and kcal', () => {
    expect(ownValid({ name: '', kcal: 100, basis: 'per100' })).toBe(false);
    expect(ownValid({ name: 'a', kcal: 0, basis: 'per100' })).toBe(false);
    expect(ownValid({ name: 'a', kcal: 100, basis: 'per100' })).toBe(true);
  });
  it('rejects absurd amounts', () => {
    expect(ownValid({ name: 'a', kcal: 100, protein: 2000, basis: 'per100' })).toBe(false);
    expect(ownValid({ name: 'a', kcal: 100, basis: 'portion', portionG: 0 })).toBe(false);
  });
});
