import { describe, expect, it } from 'vitest';
import { NUTRIENT_KEYS, foodIndexInfo, getFood, getFoodByBarcode, getFoodForPriceId, loadFoodDb, nutrientTotals, search, totalsFor, glycemicLoad } from './index.ts';
import type { Food } from './types.ts';

const stub = (id: string, n: Partial<Record<(typeof NUTRIENT_KEYS)[number], number>>): Food => ({
  id, source: 'usda-sr', en: id, hr: null, nameHrSource: null, category: 'other', barcode: null, portions: [],
  nutrients: Object.fromEntries(NUTRIENT_KEYS.map((k) => [k, n[k] ?? null])) as Food['nutrients'],
  vegetarian: true, vegan: null, dailyDozen: null, plantSpecies: null, gi: null, giSource: null, glPer100g: null, absorb: [], priceId: null, tags: [],
});

describe('totals (pure)', () => {
  const a = stub('a', { kcal: 100, protein: 10, fe: 2 });
  const b = stub('b', { kcal: 50, protein: 5 });
  const byId = new Map([[a.id, a], [b.id, b]]);
  it('sums per grams and never counts unknown as 0', () => {
    const t = nutrientTotals([{ foodId: 'a', grams: 200 }, { foodId: 'b', grams: 100 }, { foodId: 'zz', grams: 50 }], byId);
    expect(t.totals.kcal).toBe(250);
    expect(t.totals.fe).toBe(4);          // only a knows iron
    expect(t.unknownCount.fe).toBe(1);    // b did not
    expect(t.totals.zn).toBeNull();       // nobody knows zinc
    expect(t.missing).toEqual(['zz']);
    expect(t.grams).toBe(300);
  });
  it('gl is null without a published GI', () => {
    expect(glycemicLoad(a, 100)).toBeNull();
    expect(glycemicLoad({ ...a, glPer100g: 10 }, 150)).toBe(15);
  });
});

describe('food database', () => {
  it('has the expected shape and column order', async () => {
    const idx = await foodIndexInfo();
    expect(idx.nutrients.map((n) => n.key)).toEqual([...NUTRIENT_KEYS]);
    const db = await loadFoodDb();
    expect(db.foods.length).toBeGreaterThan(3000);
    for (const f of db.foods) {
      expect(f.id && f.en).toBeTruthy();
      expect(Object.keys(f.nutrients)).toHaveLength(NUTRIENT_KEYS.length);
      expect(f.nutrients.kcal).not.toBeNull();
    }
    expect(new Set(db.foods.map((f) => f.id)).size).toBe(db.foods.length);
  });
  it('contains only vegetarian-compatible foods', async () => {
    const db = await loadFoodDb();
    expect(db.foods.every((f) => f.vegetarian !== false)).toBe(true);
    expect(db.foods.some((f) => /\b(beef|chicken|pork|gelatin|salmon)\b/i.test(f.en))).toBe(false);
  });
  it('searches EN and HR without diacritics', async () => {
    expect((await search('banana'))[0]?.food.en).toMatch(/^Bananas/);
    const hr = await search('jabuke');
    expect(hr.length).toBeGreaterThan(0);
    expect(hr[0].food.en).toMatch(/^Apples/);
    expect((await search('brokula')).some((h) => /^Broccoli/.test(h.food.en))).toBe(true);
    expect((await search('sljive')).some((h) => /^Plums/.test(h.food.en))).toBe(true); // š/ž/č/ć/đ folded
    expect(await search('zzzzqq')).toEqual([]);
  });
  it('looks up by id, barcode and price id', async () => {
    const db = await loadFoodDb();
    const banana = await getFoodForPriceId('banana');
    expect(banana?.en).toBe('Bananas, raw');
    expect((await getFood(banana!.id))?.id).toBe(banana!.id);
    expect(banana!.priceId).toBe('banana');
    expect(banana!.hr).toBe('Banane');
    expect(await getFood('nope')).toBeNull();
    expect(await getFoodForPriceId('retinol_serum')).toBeNull();
    const withCode = db.foods.find((f) => f.barcode);
    if (withCode) expect((await getFoodByBarcode(withCode.barcode!))?.id).toBe(withCode.id);
    expect(await getFoodByBarcode('0000000000000')).toBeNull();
  });
  it('totals real foods and keeps unknowns null', async () => {
    const banana = (await getFoodForPriceId('banana'))!;
    const t = await totalsFor([{ foodId: banana.id, grams: 118 }]);
    expect(t.totals.kcal).toBeGreaterThan(90);
    expect(t.totals.kcal).toBeLessThan(120);
    expect(t.totals.i).toBeNull(); // USDA has no iodine for most foods: unknown, not 0
    expect(t.unknownCount.i).toBe(1);
  });
  it('only publishes a GI for foods with a sourced value', async () => {
    const db = await loadFoodDb();
    const withGi = db.foods.filter((f) => f.gi != null);
    expect(withGi.length).toBeGreaterThan(5);
    expect(withGi.length).toBeLessThan(40);
    // every GI carries its source (test food, country, year); no GI without one and no source without a GI
    expect(withGi.every((f) => f.giSource && /Sydney GI database/.test(f.giSource))).toBe(true);
    expect(db.foods.filter((f) => f.gi == null).every((f) => f.glPer100g == null && f.giSource == null)).toBe(true);
    expect((await foodIndexInfo()).giSource).toMatch(/Sydney/);
    expect((await foodIndexInfo()).giSource).toMatch(/Atkinson/);
    // values that could not be verified against a matching test food stay null
    const lentils = db.foods.find((f) => /^Lentils, mature seeds, cooked, boiled, without salt/.test(f.en));
    expect(lentils?.gi).toBeNull();
    expect(db.foods.find((f) => f.en === 'Bananas, raw')?.gi).toBe(47);
  });
  it('every food has a Croatian name with a known source', async () => {
    const db = await loadFoodDb();
    const bad = db.foods.filter((f) => !f.hr || !f.hr.trim() || !f.nameHrSource);
    expect(bad.map((f) => f.id)).toEqual([]);
    expect(db.foods.every((f) => ['curated', 'machine', 'off'].includes(f.nameHrSource!))).toBe(true);
    expect(db.foods.find((f) => f.id === (db.index.priceMap.banana))?.nameHrSource).toBe('curated');
    expect(db.foods.filter((f) => f.nameHrSource === 'machine').length).toBeGreaterThan(3000);
  });
  it('price map covers the previously unmapped food items, or leaves them honestly unmapped', async () => {
    const idx = await foodIndexInfo();
    const mapped = ['kefir_plain', 'skyr', 'soy_yogurt', 'herbal_tea_chamomile', 'herbal_tea_mint', 'ginger_tea', 'rooibos', 'still_water', 'coffee_ground', 'nut_mix', 'rice_cakes_whole'];
    for (const id of mapped) {
      const f = await getFoodForPriceId(id);
      expect(f, id).not.toBeNull();
      expect(f!.vegetarian, id).not.toBe(false);
    }
    expect((await getFoodForPriceId('nut_mix'))!.en).toMatch(/mixed nuts/);
    expect((await getFoodForPriceId('rice_cakes_whole'))!.en).toMatch(/rice cakes, brown rice/);
    // no honest match: documented in scripts/foods/price-map.mjs
    for (const id of ['quark', 'spelt_bread', 'muesli_nosugar', 'couscous', 'vegetable_stock', 'nutritional_yeast', 'sparkling_water']) expect(idx.priceMap[id], id).toBeNull();
    // every mapped id exists
    const db = await loadFoodDb();
    for (const [pid, fid] of Object.entries(idx.priceMap)) if (fid) expect(db.byId.has(fid), pid).toBe(true);
  });
  it('Daily Dozen + plant species flags look right', async () => {
    const db = await loadFoodDb();
    const get = (re: RegExp) => db.foods.find((f) => re.test(f.en))!;
    expect(get(/^Blueberries, raw/).dailyDozen).toBe('berries');
    expect(get(/^Kale, raw/).dailyDozen).toBe('greens');
    expect(get(/^Broccoli, raw/).dailyDozen).toBe('cruciferous');
    expect(get(/^Lentils, raw/).dailyDozen).toBe('beans');
    expect(get(/^Seeds, flaxseed/).dailyDozen).toBe('flax');
    expect(get(/^Bananas, raw/).plantSpecies).toBe('banana');
    expect(get(/^Bananas, raw/).absorb).toContain('nonheme-iron');
  });
  it('finds restored vegetarian everyday foods in EN and HR', async () => {
    for (const [q, re] of [
      ['fried cheese', /fried cheese|mozzarella sticks/i],
      ['pohani sir', /fried cheese|mozzarella sticks/i],
      ['fries', /french fries/i],
      ['pomfrit', /french fried|french fries/i],
      ['sweet potato fries', /sweet potato/i],
      ['pomfrit od batata', /sweet potato/i],
      ['hash browns', /hash brown/i],
      ['onion rings', /onion rings/i],
      ['pohani kolutici luka', /onion rings/i],
      ['croquettes', /croquette/i],
      ['kroketi', /croquette/i],
      ['pizza', /pizza/i],
      ['margherita', /pizza/i],
      ['pizza sa sirom', /pizza/i],
      ['grilled cheese', /grilled cheese/i],
      ['tost sa sirom', /grilled cheese/i],
      ['burek', /burek/i],
      ['burek sa sirom', /burek/i],
      ['mac and cheese', /macaroni and cheese/i],
      ['makaroni sa sirom', /macaroni and cheese/i],
      ['quesadilla', /cheese quesadilla/i],
      ['nachos', /nachos, with cheese/i],
      ['veggie burger', /veggie burger/i],
      ['falafel', /falafel/i],
      ['jogobella', /jogobella/i],
      ['jogobela', /jogobella/i],
      ['cokolino', /cokolino/i],
      ['strukli', /strukli/i],
      ['domacica', /domacica/i],
      ['cedevita', /cedevita/i],
      ['vindija', /vindija/i],
      ['vindi', /vindi/i],
      ['ajvar', /ajvar/i],
    ] as const) {
      const hits = await search(q, 20);
      const clean = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      expect(hits.some((h) => (re.test(clean(h.food.en)) || re.test(clean(h.food.hr ?? ''))) && h.food.nutrients.kcal != null && h.food.portions.length > 0), q).toBe(true);
    }
    const mozz = await getFood('u-169015');
    expect(mozz?.vegetarian).toBe(true);
    expect(mozz?.portions.some((p) => p.unit === 'piece' && p.grams === 31)).toBe(true);

    const friedCheese = await getFood('c-fried-cheese');
    expect(friedCheese?.vegetarian).toBe(true);
    expect(friedCheese?.nutrients.kcal).toBe(320);
    expect(friedCheese?.portions.some((p) => p.unit === 'serving' && p.grams === 125)).toBe(true);

    const fries = await getFood('c-french-fries');
    expect(fries?.vegetarian).toBe(true);
    expect(fries?.nutrients.kcal).toBe(289);
    expect(fries?.portions.some((p) => p.label === 'Small')).toBe(true);

    const pizza = await getFood('c-cheese-pizza');
    expect(pizza?.vegetarian).toBe(true);
    expect(pizza?.nutrients.kcal).toBe(268);

    const burek = await getFood('c-cheese-burek');
    expect(burek?.vegetarian).toBe(true);
    expect(burek?.nutrients.kcal).toBe(290);
  });
});
