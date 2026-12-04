import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getFood } from '../../lib/foods';
import { nutrientsFor } from '../../lib/foods/totals.ts';
import { DISH_LABELS } from './photoLabels.ts';
import { defaultAmount, fallbackQuery, photoEntries, softmax, suggest, topGuesses, vegetarianGuesses, type Guess } from './photoSuggest.ts';

// The model's own label list (models:fetch downloads it; the test falls back to our keys so it also runs on a fresh checkout).
const modelLabels = (): string[] => {
  try {
    const cfg = JSON.parse(readFileSync('models/juan1211/pratos-convnext-tiny-food101/config.json', 'utf8')) as { id2label: Record<string, string> };
    return Object.values(cfg.id2label);
  } catch { return Object.keys(DISH_LABELS); }
};
const g = (...labels: string[]): Guess[] => labels.map((label, i) => ({ label, p: 0.5 / (i + 1) }));
const veg = Object.entries(DISH_LABELS).filter(([, d]) => d.veg);

describe('Food-101 label mapping', () => {
  it('covers exactly the 101 labels of the model, each with English, Croatian and search words', () => {
    expect(Object.keys(DISH_LABELS).sort()).toEqual([...modelLabels()].sort());
    expect(Object.keys(DISH_LABELS)).toHaveLength(101);
    for (const d of Object.values(DISH_LABELS)) { expect(d.en).toBeTruthy(); expect(d.hr).toBeTruthy(); expect(d.q).toBeTruthy(); }
  });
  it('every vegetarian dish has a mapping of 1 to 4 foods, every other dish has none', () => {
    expect(veg.length).toBeGreaterThan(70);
    for (const [k, d] of Object.entries(DISH_LABELS)) {
      if (d.veg) { expect(d.parts.length, k).toBeGreaterThanOrEqual(1); expect(d.parts.length, k).toBeLessThanOrEqual(4); } else expect(d.parts, k).toEqual([]);
    }
  });
  it('meat and fish dishes are not vegetarian; ambiguous dishes show their vegetarian version', () => {
    for (const k of ['steak', 'sashimi', 'pork_chop', 'grilled_salmon', 'fried_calamari', 'hot_dog', 'chicken_wings']) expect(DISH_LABELS[k].veg, k).toBe(false);
    for (const k of ['pizza', 'hamburger', 'tacos', 'ramen', 'sushi', 'caprese_salad']) expect(DISH_LABELS[k].veg, k).toBe(true);
    expect(DISH_LABELS.hamburger.en).toMatch(/veggie/i);
  });
  it('every mapped id exists, amounts are sane, and a dish has calories', async () => {
    for (const [k, d] of veg) {
      let kcal = 0;
      for (const [id, grams] of d.parts) {
        const f = await getFood(id);
        expect(f, `${k} ${id}`).not.toBeNull();
        if (grams !== undefined) { expect(grams, k).toBeGreaterThan(0); expect(grams, k).toBeLessThanOrEqual(400); }
        kcal += nutrientsFor(f!, grams ?? defaultAmount(f!).grams).kcal ?? 0;
      }
      expect(kcal, k).toBeGreaterThan(40);
      expect(kcal, k).toBeLessThan(1200);
    }
  });
});

describe('top three ranking', () => {
  it('softmax sums to 1 and keeps the order', () => {
    const p = softmax([1, 3, 2]);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(p[1]).toBeGreaterThan(p[2]); expect(p[2]).toBeGreaterThan(p[0]);
  });
  it('topGuesses sorts by probability, ties keep the lower index', () => {
    expect(topGuesses([0.1, 0.5, 0.2, 0.2], ['a', 'b', 'c', 'd'], 3).map((x) => x.label)).toEqual(['b', 'c', 'd']);
  });
  it('shows three suggestions in model order, each with foods and calories', async () => {
    const { picks } = await suggest(g('waffles', 'pancakes', 'omelette', 'ice_cream'), 'en');
    expect(picks.map((x) => x.label)).toEqual(['waffles', 'pancakes', 'omelette']);
    for (const x of picks) { expect(x.parts.length).toBeGreaterThan(0); expect(x.kcal).toBeGreaterThan(0); }
  });
  it('meat and fish guesses are dropped and the vegetarian ones are renormalised', async () => {
    const guesses: Guess[] = [{ label: 'steak', p: 0.3 }, { label: 'waffles', p: 0.2 }, { label: 'pork_chop', p: 0.1 }, { label: 'pancakes', p: 0.1 }, { label: 'omelette', p: 0.1 }];
    const v = vegetarianGuesses(guesses);
    expect(v.meat).toBe(false);
    expect(v.guesses.map((x) => x.label)).toEqual(['waffles', 'pancakes', 'omelette']);
    expect(v.guesses.reduce((a, x) => a + x.p, 0)).toBeCloseTo(1, 6);
    expect((await suggest(guesses, 'en')).picks.map((x) => x.label)).toEqual(['waffles', 'pancakes', 'omelette']);
  });
  it('a photo that is confidently meat or fish gets no rows', async () => {
    for (const guesses of [[{ label: 'steak', p: 0.8 }, { label: 'waffles', p: 0.1 }], [{ label: 'waffles', p: 0.3 }, { label: 'sashimi', p: 0.25 }, { label: 'sushi', p: 0.05 }, { label: 'steak', p: 0.3 }]]) {
      const r = await suggest(guesses, 'en');
      expect(r.meat).toBe(true); expect(r.picks).toEqual([]);
    }
  });
  it('low confidence still shows three vegetarian rows', async () => {
    const { picks, meat } = await suggest([{ label: 'pizza', p: 0.04 }, { label: 'tacos', p: 0.03 }, { label: 'sushi', p: 0.02 }, { label: 'waffles', p: 0.01 }], 'hr');
    expect(meat).toBe(false);
    expect(picks.map((x) => x.label)).toEqual(['pizza', 'tacos', 'sushi']);
  });
  it('ambiguous dishes are composed vegetarian versions: pizza is margherita with flour, tomato sauce and mozzarella, one row with total kcal', async () => {
    const { picks } = await suggest(g('pizza'), 'en');
    const [p] = picks;
    expect(p.name).toBe('Margherita pizza');
    expect(p.parts.map((x) => x.food.id)).toEqual(['u-789890', 'u-169074', 'u-170845', 'u-171413']);
    expect(p.kcal).toBe(Math.round(p.parts.reduce((a, x) => a + (nutrientsFor(x.food, x.grams).kcal ?? 0), 0)));
    expect(p.kcal).toBeGreaterThan(400);
    expect((await suggest(g('pizza'), 'hr')).picks[0].name).toBe('Pizza margherita');
  });
  it('a single ready-made food uses its database name in the app language and her last amount', async () => {
    const { picks } = await suggest(g('hummus'), 'hr', new Map([['u-321358', 45]]));
    expect(picks[0].name.toLowerCase()).toContain('humus');
    expect(picks[0].parts[0].grams).toBe(45);
    expect(fallbackQuery(picks)).toBe('Humus');
  });
  it('empty or unknown guesses give no rows', async () => {
    expect((await suggest([], 'en')).picks).toEqual([]);
    expect((await suggest([{ label: 'not_a_dish', p: 1 }], 'en')).picks).toEqual([]);
  });
});

describe('logging a suggestion', () => {
  it('a composed dish becomes one entry per ingredient, all photo entries in the current meal', async () => {
    const { picks } = await suggest(g('caprese_salad'), 'en');
    const es = photoEntries(picks[0], 'lunch', '2026-11-12', '12:30', 'en');
    expect(es).toHaveLength(4);
    for (const e of es) { expect(e.source).toBe('photo'); expect(e.meal).toBe('lunch'); expect(e.grams).toBeGreaterThan(0); expect(e.foodRef?.kind).toBe('food'); }
    expect(es.reduce((a, e) => a + e.kcal, 0)).toBeGreaterThan(200);
    expect(Math.abs(es.reduce((a, e) => a + e.kcal, 0) - picks[0].kcal)).toBeLessThanOrEqual(es.length);
  });
  it('a single food logs one entry with its default portion', async () => {
    const { picks } = await suggest(g('guacamole'), 'en');
    const [e] = photoEntries(picks[0], 'snack', '2026-11-12', '16:00', 'en');
    expect(e.source).toBe('photo'); expect(e.grams).toBe(picks[0].parts[0].grams); expect(e.kcal).toBeGreaterThan(0);
  });
  it('counted foods open as one piece', async () => {
    const a = defaultAmount((await getFood('u-172185'))!);
    expect(a.grams).toBeGreaterThan(0);
    if (a.pieces) expect(a.pieces).toBe(1);
  });
});

describe('diet filters photo suggestions', () => {
  const guesses = g('omelette', 'waffles', 'pancakes', 'ice_cream', 'greek_salad', 'caprese_salad');
  const labels = async (diet: Parameters<typeof suggest>[4]) => (await suggest(guesses, 'en', new Map(), undefined, diet)).picks.map((x) => x.label);
  it('vegetarian and lacto-ovo keep egg and dairy dishes; lacto drops egg dishes; ovo and vegan drop dairy ones', async () => {
    expect(await labels('vegetarian')).toContain('omelette');
    expect(await labels('lacto')).not.toContain('omelette');
    expect(await labels('vegan')).not.toContain('omelette');
    expect(await labels('ovo')).not.toContain('caprese_salad');
  });
});
