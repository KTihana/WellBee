import { describe, expect, it } from 'vitest';
import starter from '../../data/recipes/starter.json';
import foods from '../../data/foods/price-foods.json';
import { NUTRIENT_KEYS, type Food } from '../foods/types.ts';
import { perServing } from './compute.ts';
import { activeFlags, flagsHit, flagsOfName } from './dnaFlags.ts';
import { cookWithWhatYouHave, matchRecipe } from './match.ts';
import { gramsFrom, parseAmount, parseIngredientLine, parseRecipeText, toGrams } from './paste.ts';
import { groupsOfId } from './groups.ts';
import { starterRecipes, tidyName } from './starter.ts';
import type { DnaProfile } from '../dna/types.ts';

const T = '2026-11-10';
const food = (id: string, n: Partial<Record<(typeof NUTRIENT_KEYS)[number], number | null>>): Food => ({
  id, en: id, nutrients: Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, n[k] ?? null])) as Food['nutrients'],
} as Food);

describe('starter recipes', () => {
  const list = starterRecipes('en');
  it('ships about 30, every ingredient is a known price-foods id, unique ids, steps in both languages', () => {
    expect(list.length).toBeGreaterThanOrEqual(30);
    const ids = new Set((foods as { id: string }[]).map((f) => f.id));
    expect(new Set(list.map((r) => r.id)).size).toBe(list.length);
    for (const r of list) { expect(r.steps.length).toBeGreaterThan(0); for (const i of r.ingredients) expect(ids.has(i.priceId!), `${r.id} ${i.priceId}`).toBe(true); }
    for (const r of starterRecipes('hr')) { expect(r.name).toBeTruthy(); expect(r.steps.length).toBeGreaterThan(0); }
    expect((starter as unknown[]).length).toBe(list.length);
  });
  it('follow the DNA food rules: no dairy, no oxalate foods, no fava', () => {
    const all = new Set(['dairy', 'oxalate', 'fava'] as const);
    for (const lang of ['en', 'hr'] as const) for (const r of starterRecipes(lang)) {
      expect(flagsHit(r.ingredients.map((i) => ({ name: i.name })), new Set(all)), `${lang} ${r.id}`).toEqual([]);
      for (const i of r.ingredients) expect(i.priceId).not.toMatch(/spinach|chard|yogurt|cheese|milk_2|^butter$|kefir|skyr|beet|sweet_potato|almond|tahini|sesame/);
    }
  });
  it('tidies names', () => { expect(tidyName('Rocket (arugula)')).toBe('Rocket'); expect(tidyName('Jaja (10 kom, M/L)')).toBe('Jaja'); });
});

describe('macros per serving', () => {
  it('sums by grams and divides by servings; unknown stays null', () => {
    const oats = food('oats', { kcal: 380, protein: 13, carbs: 66, fat: 7 });
    const milk = food('milk', { kcal: 40, protein: 1, carbs: 5, fat: 1.5 });
    const p = perServing([{ food: oats, grams: 100 }, { food: milk, grams: 200 }], 2);
    expect(p.kcal).toBe(230); // (380 + 80) / 2
    expect(p.protein).toBe(7.5);
    expect(p.grams).toBe(150);
    expect(p.nutrients.fibre).toBeNull();
    expect(p.incomplete).toBe(false);
    expect(perServing([{ food: food('x', {}), grams: 50 }], 1).incomplete).toBe(true);
    expect(perServing([{ food: oats, grams: 100 }], 0).kcal).toBe(380);
  });
});

describe('matching with the inventory', () => {
  const lentil = starterRecipes('en').find((r) => r.id === 's-red-lentil-soup')!;
  const stock = (...names: string[]) => names.map((name) => ({ name }));
  it('staples count as at home, missing ones are listed', () => {
    const m = matchRecipe(lentil, stock('Red lentils', 'Carrots', 'Onion'), T);
    expect(m.missing.map((i) => i.priceId)).toEqual(['canned_tomatoes']);
    expect(m.ready).toBe(false);
    expect(matchRecipe(lentil, stock('Red lentils', 'Carrots', 'Onion', 'Canned tomatoes'), T).ready).toBe(true);
  });
  it('same-kitchen ids and explicit price ids match', () => {
    const omelette = starterRecipes('en').find((r) => r.id === 's-veg-omelette')!;
    const m = matchRecipe(omelette, [{ name: 'Organic eggs', priceId: 'eggs_organic' }, { name: 'Mushrooms' }, { name: 'Bell peppers' }, { name: 'Parsley' }], T);
    expect(m.ready).toBe(true);
  });
  it('ranks ready first, use-soon items ahead, then 1-2 buys; nothing without stock', () => {
    const all = starterRecipes('en');
    expect(cookWithWhatYouHave(all, [], T)).toEqual({ ready: [], almost: [] });
    const items = [{ name: 'Tofu', expiry: '2026-11-10' }, { name: 'Broccoli' }, { name: 'Carrots' }, { name: 'Brown rice' }, { name: 'Bell peppers' }, { name: 'Onion' }, { name: 'Zucchini' }, { name: 'Ginger' }];
    const c = cookWithWhatYouHave(all, items, T);
    expect(c.ready.map((m) => m.recipe.id)).toContain('s-tofu-stirfry');
    expect(c.ready[0]!.soon).toContain('Tofu');
    expect(c.almost.every((m) => m.missing.length >= 1 && m.missing.length <= 2)).toBe(true);
    expect(c.ready.every((m) => m.ready)).toBe(true);
  });
});

describe('paste parser', () => {
  it('parses a headed English recipe', () => {
    const p = parseRecipeText(`Lentil soup\nServes 4\nIngredients\n- 200 g red lentils\n- 2 carrots\n- 1/2 cup oats\n1 tbsp olive oil\nsalt\nMethod\n1. Chop the carrots.\n2. Simmer everything for 20 minutes.`);
    expect(p.name).toBe('Lentil soup');
    expect(p.servings).toBe(4);
    expect(p.ingredients).toEqual([
      { amount: 200, unit: 'g', name: 'red lentils' }, { amount: 2, name: 'carrots' }, { amount: 0.5, unit: 'cup', name: 'oats' },
      { amount: 1, unit: 'tbsp', name: 'olive oil' }, { name: 'salt' },
    ]);
    expect(p.steps).toEqual(['Chop the carrots.', 'Simmer everything for 20 minutes.']);
  });
  it('parses Croatian headings and trailing amounts', () => {
    const p = parseRecipeText(`Juha od leće\nPorcija: 2\nSastojci:\nleća 150g\n2 žlice ulja\nmrkva 200 g\nPriprema\nKuhaj sve 20 minuta.`);
    expect(p.servings).toBe(2);
    expect(p.ingredients.map((i) => [i.name, i.amount, i.unit])).toEqual([['leća', 150, 'g'], ['ulja', 2, 'žlice'], ['mrkva', 200, 'g']]);
    expect(p.steps).toEqual(['Kuhaj sve 20 minuta.']);
  });
  it('works without headings', () => {
    const p = parseRecipeText(`Quick bowl\n150 g rice\n1 avocado\nCook the rice and top with sliced avocado.`);
    expect(p.name).toBe('Quick bowl');
    expect(p.ingredients.map((i) => i.name)).toEqual(['rice', 'avocado']);
    expect(p.steps.length).toBe(1);
  });
  it('single lines and grams', () => {
    expect(parseIngredientLine('200g oats')).toEqual({ amount: 200, unit: 'g', name: 'oats' });
    expect(toGrams(1.5, 'dl')).toBe(150);
    expect(toGrams(2, undefined)).toBeNull();
    expect(toGrams(2, 'bunch')).toBeNull();
  });
});

describe('DNA flags', () => {
  const profile = { lists: { 'diet.watch': [{ op: 'flag', value: 'lactose_dairy', evidence: 'strong', traces: [] }, { op: 'flag', value: 'high_oxalate_foods', evidence: 'moderate', traces: [] }] } } as unknown as DnaProfile;
  it('turns on from the profile lists only', () => {
    expect([...activeFlags(profile)].sort()).toEqual(['dairy', 'oxalate']);
    expect(activeFlags(null).size).toBe(0);
  });
  it('dairy and spinach trip, plant milk and peanut butter do not, eggs are fine', () => {
    expect(flagsOfName('Greek yogurt').has('dairy')).toBe(true);
    expect(flagsOfName('Mlijeko 2,8%').has('dairy')).toBe(true);
    expect(flagsOfName('Feta', 'dairy').has('dairy')).toBe(true);
    expect(flagsOfName('Oat drink milk').has('dairy')).toBe(false);
    expect(flagsOfName('Peanut butter').has('dairy')).toBe(false);
    expect(flagsOfName('Eggs').size).toBe(0);
    expect(flagsOfName('Špinat').has('oxalate')).toBe(true);
    const act = activeFlags(profile);
    expect(flagsHit([{ name: 'Spinach' }, { name: 'Rice' }], act)).toEqual(['oxalate']);
    expect(flagsHit([{ name: 'Spinach' }], new Set())).toEqual([]);
  });
});

describe('food groups and whole-food tag', () => {
  it('groups follow the ingredients; kale is cruciferous and a green', () => {
    expect(groupsOfId('kale')).toEqual(['cruciferous', 'greens']);
    expect(groupsOfId('walnuts')).toEqual(['nuts']);
    expect(groupsOfId('flaxseed_ground')).toEqual(['flax']);
    expect(groupsOfId('frozen_blueberries')).toEqual(['berries']);
    expect(groupsOfId('turmeric')).toEqual(['herbs']);
    expect(groupsOfId('salt_iodised')).toEqual([]);
    expect(groupsOfId('lentils_red')).toEqual(['beans']);
    expect(groupsOfId('oats_rolled')).toEqual(['grains']);
  });
  it('tags whole-food plant-based (no oil, salt, soy sauce, eggs, dairy)', () => {
    const all = starterRecipes('en');
    const by = (id: string) => all.find((r) => r.id === id)!;
    expect(by('s-kale-bean-stew').wholeFood).toBe(true);
    expect(by('s-overnight-oats').wholeFood).toBe(true);
    expect(by('s-tofu-stirfry').wholeFood).toBe(false); // soy sauce and oil
    expect(by('s-veg-omelette').wholeFood).toBe(false); // eggs
    expect(all.filter((r) => r.wholeFood).length).toBeGreaterThanOrEqual(15);
    expect(by('s-kale-bean-stew').groups).toEqual(['beans', 'cruciferous', 'greens', 'veg', 'herbs']);
  });
  it('whole-food recipes cover many groups between them', () => {
    const seen = new Set(starterRecipes('en').filter((r) => r.wholeFood).flatMap((r) => r.groups!));
    expect(seen.size).toBe(10);
  });
});

describe('units and fractions', () => {
  it('parses fractions, mixed numbers, unicode and ranges', () => {
    expect(parseAmount('½')).toBe(0.5);
    expect(parseAmount('1 1/2')).toBe(1.5);
    expect(parseAmount('1½')).toBe(1.5);
    expect(parseAmount('3/4')).toBe(0.75);
    expect(parseAmount('2,5')).toBe(2.5);
    expect(parseAmount('0')).toBeUndefined();
    expect(parseIngredientLine('2-3 cloves garlic')).toEqual({ amount: 2.5, unit: 'cloves', name: 'garlic' });
    expect(parseIngredientLine('1 1/2 cups rolled oats')).toEqual({ amount: 1.5, unit: 'cups', name: 'rolled oats' });
    expect(parseIngredientLine('½ tsp ground turmeric')).toEqual({ amount: 0.5, unit: 'tsp', name: 'ground turmeric' });
  });
  it('handles cans, notes and brackets', () => {
    expect(parseIngredientLine('a can of chickpeas')).toEqual({ amount: 1, unit: 'can', name: 'chickpeas' });
    expect(parseIngredientLine('1 (15-ounce) can no-salt-added black beans, drained and rinsed')).toEqual({ amount: 1, unit: 'can', name: 'black beans', hint: { amount: 15, unit: 'ounce' } });
    expect(parseIngredientLine('2 cups chopped kale, stems removed')).toEqual({ amount: 2, unit: 'cups', name: 'chopped kale' });
    expect(parseIngredientLine('salt, to taste')).toEqual({ name: 'salt' });
    expect(parseIngredientLine('2 eggs')).toEqual({ amount: 2, name: 'eggs' });
    expect(parseIngredientLine('')).toBeNull();
  });
  it('metric and US amounts become grams with sensible densities', () => {
    expect(gramsFrom(250, 'g', { name: 'lentils' })).toBe(250);
    expect(gramsFrom(1, 'kg', { name: 'potatoes' })).toBe(1000);
    expect(gramsFrom(2, 'dl', { name: 'water' })).toBe(200);
    expect(gramsFrom(8, 'oz', { name: 'tofu' })).toBe(227);
    expect(gramsFrom(1, 'lb', { name: 'carrots' })).toBe(454);
    expect(gramsFrom(1, 'cup', { name: 'rolled oats' })).toBeGreaterThan(80);
    expect(gramsFrom(1, 'cup', { name: 'rolled oats' })).toBeLessThan(100);
    expect(gramsFrom(1, 'cup', { name: 'water' })).toBe(240);
    expect(gramsFrom(1, 'cup', { name: 'flour' })).toBe(127);
    expect(gramsFrom(2, 'cups', { name: 'chopped kale' })).toBe(144);
    expect(gramsFrom(1, 'tbsp', { name: 'ground flaxseed' })).toBe(7);
    expect(gramsFrom(1, 'tsp', { name: 'turmeric' })).toBe(2);
    expect(gramsFrom(1, 'tbsp', { name: 'olive oil' })).toBe(14);
    expect(gramsFrom(3, 'cloves', { name: 'garlic' })).toBe(12);
    expect(gramsFrom(2, undefined, { name: 'eggs' })).toBeNull();
    expect(gramsFrom(1, 'bunch', { name: 'parsley' })).toBeNull();
  });
  it('a can takes its size from the bracket (oz or g), unknown without one', () => {
    expect(gramsFrom(1, 'can', { name: 'black beans', hint: { amount: 15, unit: 'ounce' } })).toBe(425);
    expect(gramsFrom(2, 'cans', { name: 'chickpeas', hint: { amount: 400, unit: 'g' } })).toBe(800);
    expect(gramsFrom(1, 'can', { name: 'chickpeas' })).toBeNull();
  });
  it('a pasted cookbook page end to end', () => {
    const p = parseRecipeText(`Spiced lentil bowl\nMakes 4 servings\nIngredients\nFor the base:\n1 1/2 cups dry green lentils\n2 Tbsp. ground flaxseed\n1 (15-ounce) can chickpeas, drained\n3-4 cloves garlic\n½ tsp cumin\n2 cups chopped kale\nDirections\n1. Simmer the lentils for 20 minutes.\n2. Fold in the kale.`);
    expect(p.servings).toBe(4);
    expect(p.ingredients.map((i) => [i.name, i.amount, i.unit])).toEqual([
      ['dry green lentils', 1.5, 'cups'], ['ground flaxseed', 2, 'tbsp.'.replace('.', '')], ['chickpeas', 1, 'can'], ['garlic', 3.5, 'cloves'], ['cumin', 0.5, 'tsp'], ['chopped kale', 2, 'cups'],
    ]);
    expect(p.steps).toEqual(['Simmer the lentils for 20 minutes.', 'Fold in the kale.']);
  });
});
