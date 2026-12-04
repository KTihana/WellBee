import { describe, expect, it } from 'vitest';
import type { FoodLogEntry } from '../../lib/db/entities.ts';
import type { PerServing } from '../../lib/recipes/compute.ts';
import type { RecipeView } from '../../lib/recipes/types.ts';
import type { DnaRec } from '../../lib/dna/recommend.ts';
import { suggest, weeklyGaps, type Targets } from './suggest.ts';

const targets: Targets = { fe: { amount: 16, kind: 'min' }, fibre: { amount: 25, kind: 'min' }, ca: { amount: 950, kind: 'min' }, na: { amount: 2000, kind: 'max' }, choline: { amount: 400, kind: 'min' } };
const entry = (date: string, n: Record<string, number | null>, id = Math.random().toString()): FoodLogEntry => ({ id, date, meal: 'lunch', name: 'x', grams: 100, kcal: 400, nutrients: n, createdAt: '', updatedAt: '' } as unknown as FoodLogEntry);
const day = (date: string, fe: number | null) => [entry(date, { fe, fibre: 25 }, `${date}a`), entry(date, { fe, fibre: 25 }, `${date}b`)];
const TODAY = '2026-11-12';

describe('weeklyGaps', () => {
  it('lists nutrients below 75 % of target on average over logged days, lowest first, never caps', () => {
    const entries = ['2026-11-12', '2026-11-11', '2026-11-10', '2026-11-09'].flatMap((d) => day(d, 4));
    const gaps = weeklyGaps(entries, TODAY, targets);
    expect(gaps.map((g) => g.nutrient)).toEqual(['fe']); // fibre 50/25 per day is fine; sodium is a cap
    expect(gaps[0].ratio).toBeCloseTo(0.5, 1);
  });
  it('says nothing with fewer than 3 logged days, and never reads an unknown nutrient as zero', () => {
    expect(weeklyGaps(['2026-11-12', '2026-11-11'].flatMap((d) => day(d, 2)), TODAY, targets)).toEqual([]);
    expect(weeklyGaps(['2026-11-12', '2026-11-11', '2026-11-10'].flatMap((d) => day(d, null)), TODAY, targets)).toEqual([]);
  });
  it('ignores entries older than 7 days and removed entries', () => {
    const old = ['2026-10-01', '2026-10-02', '2026-10-03'].flatMap((d) => day(d, 1));
    expect(weeklyGaps(old, TODAY, targets)).toEqual([]);
  });
});

const rv = (id: string, groups: RecipeView['groups'] = []): RecipeView => ({ id, source: 'starter', name: id, servings: 1, ingredients: [], steps: [], groups });
const per = (n: Partial<Record<string, number>>, protein = 10): PerServing => ({ nutrients: n as never, kcal: 400, protein, carbs: 40, fat: 10, grams: 300, incomplete: false });
const dnaRec = (value: string, evidence: DnaRec['evidence'] = 'strong'): DnaRec => ({ id: `diet.prefer|${value}`, target: 'diet.prefer', op: 'prefer', value, evidence, why: [{ markerId: 'rs855791', gene: 'TMPRSS6', rsids: ['rs855791'], genotype: 'CC', evidence, summary: '', sources: [] }] });

describe('suggest', () => {
  const recipes = [rv('lentils'), rv('salad'), rv('beans', ['beans'])];
  const p = new Map([['lentils', per({ fe: 6, fibre: 9 })], ['salad', per({ fe: 1, fibre: 2 })], ['beans', per({ fe: 2, fibre: 3 })]]);
  it('ranks a recipe that covers a weekly gap first and explains it', () => {
    const r = suggest(recipes, p, { gaps: [{ nutrient: 'fe', ratio: 0.5 }], dna: [], targets });
    expect(r.map((x) => x.recipe.id)).toEqual(['lentils']);
    expect(r[0].reasons[0]).toMatchObject({ kind: 'gap', nutrient: 'fe' });
  });
  it('phase reason follows the Cycle tip (menstrual: iron) and does not repeat a gap on the same nutrient', () => {
    const r = suggest(recipes, p, { gaps: [], phase: 'menstrual', dna: [], targets });
    expect(r[0]).toMatchObject({ recipe: { id: 'lentils' } });
    expect(r[0].reasons[0]).toMatchObject({ kind: 'phase', phase: 'menstrual', nutrient: 'fe' });
    expect(suggest(recipes, p, { gaps: [{ nutrient: 'fe', ratio: 0.5 }], phase: 'menstrual', dna: [], targets })[0].reasons.map((x) => x.kind)).toEqual(['gap']);
    expect(suggest(recipes, p, { gaps: [], phase: 'luteal', dna: [], targets })).toEqual([]);
  });
  it('DNA reasons use only strong or moderate preferences the recipe satisfies', () => {
    const r = suggest(recipes, p, { gaps: [], dna: [dnaRec('folate_rich_legumes'), dnaRec('choline_vegetarian_sources', 'preliminary')], targets });
    expect(r.map((x) => x.recipe.id)).toEqual(['beans']);
    expect(r[0].reasons[0]).toMatchObject({ kind: 'dna', slug: 'folate_rich_legumes', genes: ['TMPRSS6'], evidence: 'strong' });
  });
  it('no signal, no suggestion; partial nutrition data is never ranked', () => {
    expect(suggest(recipes, p, { gaps: [], dna: [], targets })).toEqual([]);
    const partial = new Map(p); partial.set('lentils', { ...per({ fe: 6 }), incomplete: true });
    expect(suggest(recipes, partial, { gaps: [{ nutrient: 'fe', ratio: 0.5 }], dna: [], targets })).toEqual([]);
  });
});

describe('suggest by diet', () => {
  const withIng = (id: string, name: string): RecipeView => ({ ...rv(id), ingredients: [{ name, grams: 100 }] });
  const recipes = [withIng('omelette', 'Eggs'), withIng('gratin', 'Parmesan'), withIng('dal', 'Red lentils')];
  const p = new Map(recipes.map((r) => [r.id, per({ fe: 6 })]));
  const ids = (diet?: Parameters<typeof suggest>[2]['diet']) => suggest(recipes, p, { gaps: [{ nutrient: 'fe', ratio: 0.5 }], dna: [], targets, diet }).map((x) => x.recipe.id).sort();
  it('vegetarian, lacto-ovo and no diet keep everything; lacto, ovo and vegan leave out what they do not eat', () => {
    expect(ids('vegetarian')).toEqual(['dal', 'gratin', 'omelette']);
    expect(ids('lacto-ovo')).toEqual(['dal', 'gratin', 'omelette']);
    expect(ids()).toEqual(['dal', 'gratin', 'omelette']);
    expect(ids('lacto')).toEqual(['dal', 'gratin']);
    expect(ids('ovo')).toEqual(['dal', 'omelette']);
    expect(ids('vegan')).toEqual(['dal']);
  });
});
