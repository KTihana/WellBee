import { describe, expect, it } from 'vitest';
import { DEFAULT_PROFILE, mergeProfiles } from './profile.ts';
import { breaksDiet, DIETS, dietOf, dietRules, fitsDiet } from './diet.ts';
import type { Profile } from './db/entities.ts';

const prof = (o: Record<string, unknown>) => ({ ...DEFAULT_PROFILE, id: 'main', createdAt: 'a', updatedAt: 'b', ...o }) as unknown as Profile;

describe('diet', () => {
  it('defaults to vegetarian and lists vegetarian first', () => {
    expect(DEFAULT_PROFILE.diet).toBe('vegetarian');
    expect(DIETS[0]).toBe('vegetarian');
    expect(dietOf(undefined)).toBe('vegetarian');
  });
  it('migrates the old fixed lacto-ovo on read, but keeps a chosen one', () => {
    expect(dietOf({ diet: 'lacto-ovo' })).toBe('vegetarian');
    expect(dietOf({ diet: 'lacto-ovo', dietChosen: true })).toBe('lacto-ovo');
    expect(dietOf({ diet: 'vegan', dietChosen: true })).toBe('vegan');
    expect(dietOf({ diet: 'nonsense' })).toBe('vegetarian');
  });
  it('sync: an old device sending its fixed lacto-ovo never flips a chosen diet, either way round', () => {
    const chosen = prof({ diet: 'vegan', dietChosen: true, updatedAt: '2026-01-01' });
    const legacy = prof({ diet: 'lacto-ovo', updatedAt: '2026-06-01' }); // newer, but never a choice
    expect(dietOf(mergeProfiles(chosen, legacy))).toBe('vegan');
    expect(dietOf(mergeProfiles(legacy, chosen))).toBe('vegan');
    expect(dietOf(mergeProfiles(legacy, prof({ diet: 'vegetarian' })))).toBe('vegetarian');
    const m = mergeProfiles(chosen, legacy);
    expect(m.diet).toBe('vegan'); expect(m.dietChosen).toBe(true);
  });
  const dairy = { name: 'Greek yoghurt' }, egg = { name: 'Eggs' }, honey = { name: 'Honey' }, tofu = { name: 'Tofu' }, oat = { name: 'Oat milk' };
  it('filters per option', () => {
    const fits = (d: (typeof DIETS)[number], x: { name: string }) => fitsDiet(d, [x]);
    for (const d of ['vegetarian', 'lacto-ovo', 'pescatarian', 'omnivore'] as const) for (const x of [dairy, egg, honey, tofu]) expect(fits(d, x)).toBe(true);
    expect(fits('lacto', dairy)).toBe(true); expect(fits('lacto', egg)).toBe(false); expect(fits('lacto', honey)).toBe(true);
    expect(fits('ovo', dairy)).toBe(false); expect(fits('ovo', egg)).toBe(true);
    expect(fits('vegan', dairy)).toBe(false); expect(fits('vegan', egg)).toBe(false); expect(fits('vegan', honey)).toBe(false);
    expect(fits('vegan', tofu)).toBe(true); expect(fits('vegan', oat)).toBe(true);
    expect(breaksDiet('vegan', 'Bread', 'baked', false)).toBe(true);
    expect(breaksDiet('ovo', 'Sir', 'dairy')).toBe(true);
    expect(breaksDiet('lacto', 'Jaja')).toBe(true);
  });
  it('rules: only omnivore allows meat', () => {
    for (const d of DIETS) expect(dietRules(d).noMeat).toBe(d !== 'omnivore');
  });
});
