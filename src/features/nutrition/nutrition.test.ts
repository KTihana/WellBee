import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { FoodLogEntry } from '../../lib/db/entities.ts';
import { getFood } from '../../lib/foods';
import { dayTotals, eatingOutEntry, eatingOutEstimate, mealForHour, rankSuggestions, readEatOutSize, sameAsYesterday, scaleNutrients } from './diary.ts';
import { defaultGrams } from './foodEntry.ts';
import { amountText, defaultUnit, entryPieceGrams, gramsToPieces, pieceGramsFromLabel, pieceInfo, piecesToGrams } from './pieces.ts';
import { entryFromFood } from './foodEntry.ts';
import { STAPLES } from './staples.ts';
import { CARB_PCT_RANGE, FAT_PCT_RANGE, dailyTargets, energyTargetKcal, FIXED_TARGETS, macroTargets } from './targets.ts';

let n = 0;
const entry = (o: Partial<FoodLogEntry> & { date: string; name: string }): FoodLogEntry => ({
  id: `e${++n}`, createdAt: `${o.date}T08:00:00.000Z`, updatedAt: `${o.date}T08:00:00.000Z`, meal: 'breakfast', grams: 100, kcal: 100, source: 'manual',
  nutrients: { kcal: 100 }, foodRef: { kind: 'food', id: `u-${o.name}` }, time: '08:00', ...o,
});

describe('suggestion ranking', () => {
  const today = '2026-11-08';
  it('ranks by distinct days, then recency, uses the latest portion, caps at 3', () => {
    const es = [
      entry({ date: '2026-11-07', name: 'oats', grams: 40 }), entry({ date: '2026-11-06', name: 'oats', grams: 50 }), entry({ date: '2026-11-05', name: 'oats', grams: 60 }),
      entry({ date: '2026-11-07', name: 'yogurt' }), entry({ date: '2026-11-04', name: 'yogurt' }),
      entry({ date: '2026-11-07', name: 'banana' }),
      entry({ date: '2026-11-03', name: 'apple' }),
      entry({ date: '2026-11-07', name: 'lunchy', meal: 'lunch' }),      // other slot
      entry({ date: '2026-10-01', name: 'old' }), entry({ date: '2026-10-02', name: 'old' }), entry({ date: '2026-10-03', name: 'old' }), // outside 14 days
    ];
    const r = rankSuggestions(es, 'breakfast', today);
    expect(r.map((s) => s.name)).toEqual(['oats', 'yogurt', 'banana']);
    expect(r[0].days).toBe(3);
    expect(r[0].grams).toBe(40); // latest (Nov 7), not the most common
  });
  it('counts a repeat on the same day once, skips eating out and excluded items', () => {
    const es = [
      entry({ date: '2026-11-07', name: 'tea' }), entry({ date: '2026-11-07', name: 'tea', time: '09:00' }),
      entry({ date: '2026-11-06', name: 'oats' }), entry({ date: '2026-11-07', name: 'out', source: 'eating-out', foodRef: undefined, grams: 0 }),
    ];
    const r = rankSuggestions(es, 'breakfast', today, new Set(['food:u-oats']));
    expect(r.map((s) => [s.name, s.days])).toEqual([['tea', 1]]);
  });
  it('is empty for a new user', () => { expect(rankSuggestions([], 'lunch', today)).toEqual([]); });
  it('picks a meal slot from the hour', () => {
    expect([8, 12, 16, 19, 23, 3].map(mealForHour)).toEqual(['breakfast', 'lunch', 'snack', 'dinner', 'snack', 'snack']);
  });
});

describe('same as yesterday', () => {
  it('copies only the slot, re-dates to today and marks it as a repeat', () => {
    const y = [entry({ date: '2026-11-07', name: 'oats', grams: 40 }), entry({ date: '2026-11-07', name: 'soup', meal: 'lunch' }), entry({ date: '2026-11-07', name: 'gone', deletedAt: 'x' })];
    const out = sameAsYesterday(y, 'breakfast', '2026-11-08', '09:15');
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ date: '2026-11-08', time: '09:15', meal: 'breakfast', name: 'oats', grams: 40, source: 'repeat' });
    expect('id' in out[0]).toBe(false);
  });
  it('scales snapshots and keeps null as null', () => {
    expect(scaleNutrients({ kcal: 100, fe: null }, 100, 50)).toEqual({ kcal: 50, fe: null });
  });
});

describe('day totals with unknown values', () => {
  it('sums known values only and never turns unknown into 0', () => {
    const t = dayTotals([
      entry({ date: 'd', name: 'a', nutrients: { kcal: 100, fe: 2, b12: null } }),
      entry({ date: 'd', name: 'b', nutrients: { kcal: 50, fe: null } }),
      entry({ date: 'd', name: 'c', nutrients: { kcal: 10 }, deletedAt: 'x' }),
    ]);
    expect(t.totals.kcal).toBe(150);
    expect(t.totals.fe).toBe(2);
    expect(t.unknownCount.fe).toBe(1); // "incomplete"
    expect(t.totals.b12).toBeNull();   // nobody knew it: unknown, not 0
    expect(t.totals.i).toBeNull();
    expect(t.entries).toBe(2);
  });
  it('empty day: everything null', () => { expect(dayTotals([]).totals.kcal).toBeNull(); });
});

describe('eating out estimate', () => {
  it('gives increasing ranges by size and plausible macro ranges', () => {
    const [s, m, l] = (['S', 'M', 'L'] as const).map((z) => eatingOutEstimate('dinner', z));
    expect(s.kcal[1]).toBeLessThanOrEqual(m.kcal[0] + 1); expect(m.kcal[1]).toBeLessThanOrEqual(l.kcal[0] + 1);
    expect(m.kcal).toEqual([975, 1450]); // Urban 2016: 1205 +- 0.5 SD (465), rounded to 25
    expect(s.kcal).toEqual([750, 975]); expect(l.kcal).toEqual([1450, 1675]);
    expect(m.protein[0]).toBeLessThan(m.protein[1]);
    expect(m.fat[0]).toBeLessThan(m.fat[1]);
    expect(m.protein[1] * 4 + m.carbs[0] * 4 + m.fat[0] * 9).toBeGreaterThan(0);
  });
  it('makes an entry with the midpoint, marked eating-out, micronutrients unknown', () => {
    const e = eatingOutEntry('lunch', 'M', '2026-11-08', '13:00', 'Ate out');
    expect(e.source).toBe('eating-out');
    expect(e.kcal).toBe(Math.round((975 + 1450) / 2));
    expect(e.eatingOut?.size).toBe('M');
    expect(e.nutrients.fe).toBeUndefined();
    const d = dayTotals([{ ...e, id: 'x', createdAt: '', updatedAt: '' }]);
    expect(d.totals.fe).toBeNull();
    expect(d.unknownCount.fe).toBe(0); // estimates are not 'incomplete' real foods
    expect(d.estimated).toBe(1);
  });
  it('snacks are smaller than dinners', () => { expect(eatingOutEstimate('snack', 'L').kcal[1]).toBeLessThan(eatingOutEstimate('dinner', 'S').kcal[0]); });
});

describe('targets come from the evidence baseline', () => {
  const baseline = JSON.parse(readFileSync('docs/evidence/baseline.json', 'utf8')) as { items: { id: string; value: { amount?: number; tableMJperDay?: Record<string, Record<string, number>> } }[] };
  const byId = new Map(baseline.items.map((i) => [i.id, i.value]));
  it('every fixed target equals its baseline value', () => {
    for (const [k, t] of Object.entries(FIXED_TARGETS)) expect(byId.get(t!.baselineId)?.amount, k).toBe(t!.amount);
  });
  it('energy is the EFSA PAL 1.6 row for 18-29', () => {
    expect(energyTargetKcal(29)).toBe(Math.round(byId.get('bl.nutr.energy')!.tableMJperDay!['18-29']['1.6'] * 238.83));
  });
  it('protein needs her weight; no weight means no target (never invented)', () => {
    expect(dailyTargets({}).protein).toBeUndefined();
    expect(dailyTargets({ weightKg: 60 }).protein?.amount).toBe(Math.round(0.83 * 60));
    expect(dailyTargets({}).i).toBeUndefined(); // iodine is not tracked from food
  });
});

describe('starter ideas', () => {
  it('every staple exists in the food DB with data', async () => {
    for (const list of Object.values(STAPLES)) for (const s of list) { const f = await getFood(s.id); expect(f, s.id).not.toBeNull(); expect(f!.nutrients.kcal).not.toBeNull(); }
  });
});

describe('short names', () => {
  it('shortens database names for chips and rows', async () => {
    const { shortName } = await import('./diary.ts');
    expect(shortName('Oats, whole grain, rolled, old fashioned')).toBe('Oats, whole grain');
    expect(shortName('Bananas, ripe and slightly ripe, raw')).toBe('Bananas');
    expect(shortName('Chickpeas (garbanzo beans, bengal gram), canned')).toBe('Chickpeas, canned');
    expect(shortName('Zobene pahuljice (Biovega)')).toBe('Zobene pahuljice');
  });
});

describe('display names', () => {
  it('short names strip brackets (also unbalanced) and qualifiers', async () => {
    const { displayName, shortName } = await import('./diary.ts');
    expect(shortName('Chickpeas (garbanzo beans, bengal gram), canned, sodium added, drained and rinsed')).toBe('Chickpeas, canned');
    expect(shortName('Chickpeas (garbanzo beans')).toBe('Chickpeas');
    expect(shortName('Slanutak (slanutak, bengalski), konzerviran, sa soli')).toBe('Slanutak, konzerviran');
    expect(displayName('zobelix (delicia)', 'off-123')).toBe('Zobelix (Delicia)');
    expect(displayName('zobena kaša banana (one day more)', 'off-9')).toBe('Zobena kaša banana (One Day More)');
    expect(displayName('Oats, whole grain, rolled', 'u-1')).toBe('Oats, whole grain');
  });
  it('ate-out estimates do not flag micronutrients as incomplete next to real foods', () => {
    const real = entry({ date: 'd', name: 'a', nutrients: { kcal: 100, fe: 2 } });
    const out = { ...entry({ date: 'd', name: 'o', source: 'eating-out', foodRef: undefined }), nutrients: { kcal: 700, protein: 30 } };
    const t = dayTotals([real, out]);
    expect(t.unknownCount.fe).toBe(0); expect(t.totals.fe).toBe(2); expect(t.estimated).toBe(1);
  });
});

describe('default portion', () => {
  it('never preselects a huge unit; prefers last grams, then a plausible serving, then a dry serving, then 100 g', async () => {
    const oats = (await getFood('u-169705'))!; // SR "Oats": the only portion is 1 cup = 156 g of dry grain, 389 kcal/100 g
    expect(oats.portions[0].grams).toBe(156);
    expect(defaultGrams(oats)).toBe(50);          // not 156 g (607 kcal)
    expect(defaultGrams(oats, 40)).toBe(40);      // last used wins
    const milk = (await getFood('u-746772'))!;     // 1 cup = 246 g of a low-energy drink: fine
    expect(defaultGrams(milk)).toBe(246);
    const hummus = (await getFood('u-321358'))!;   // 2 tbsp = 33.9 g, dense but small: used
    expect(defaultGrams(hummus)).toBe(34);
    const rolled = (await getFood('u-2346396'))!;  // no portions, dense grain
    expect(defaultGrams(rolled)).toBe(50);
    const spinach = (await getFood('u-1999633'))!; // no portions, not dense
    expect(defaultGrams(spinach)).toBe(100);
  });
});

describe('macro targets', () => {
  const baseline = JSON.parse(readFileSync('docs/evidence/baseline.json', 'utf8')) as { items: { id: string; value: { min?: number; max?: number } }[] };
  const v = (id: string) => baseline.items.find((i) => i.id === id)!.value;
  it('percent ranges equal the baseline', () => {
    expect([CARB_PCT_RANGE.min, CARB_PCT_RANGE.max]).toEqual([v('bl.nutr.carb').min, v('bl.nutr.carb').max]);
    expect([FAT_PCT_RANGE.min, FAT_PCT_RANGE.max]).toEqual([v('bl.nutr.fat').min, v('bl.nutr.fat').max]);
  });
  it('protein needs weight; carbs/fat ranges come from energy', () => {
    expect(macroTargets().proteinG).toBeNull();
    const m = macroTargets({ weightKg: 60 });
    expect(m.proteinG).toBe(50);
    expect(m.kcal).toBe(2149);
    expect(m.carbsG).toEqual({ min: 240, max: 320 }); // 2149 x 45/60 % / 4
    expect(m.fatG).toEqual({ min: 50, max: 85 });     // 2149 x 20/35 % / 9
    expect(m.source).toMatch(/EFSA/);
  });
});
describe('legacy ate-out size', () => {
  it('reads a stored XS (old Light) entry as S', () => {
    expect(readEatOutSize('XS')).toBe('S');
    expect(readEatOutSize('M')).toBe('M');
    expect(readEatOutSize(undefined)).toBeUndefined();
  });
});

describe('pieces', () => {
  it('converts grams and pieces both ways', () => {
    expect(piecesToGrams(2, 12.5)).toBe(25);
    expect(piecesToGrams(3, 50.3)).toBe(150.9);
    expect(gramsToPieces(25, 12.5)).toBe(2);
    expect(gramsToPieces(30, 12.5)).toBe(2.5);
    expect(gramsToPieces(1, 12.5)).toBe(0.5);
  });
  it('reads a piece weight from Open Food Facts serving labels', () => {
    expect(pieceGramsFromLabel('5 pieces (33 g)')).toBe(6.6);
    expect(pieceGramsFromLabel('1 cookie (10 g)')).toBe(10);
    expect(pieceGramsFromLabel('12.2 g (1 biscuit)')).toBe(12.2);
    expect(pieceGramsFromLabel('100 g')).toBeNull();
    expect(pieceGramsFromLabel('1 serving (30 g)')).toBeNull();
  });
  it('finds piece weights from the food database; foods without one stay grams-only', async () => {
    const ferrero = pieceInfo((await getFood('off-8000500032237'))!);
    expect(ferrero).toEqual({ grams: 12.5, counted: true });
    const egg = pieceInfo((await getFood('u-171287'))!); // Egg, whole, raw, fresh: 1 large = 50 g
    expect(egg).toEqual({ grams: 50, counted: true });
    const banana = pieceInfo((await getFood('u-1105314'))!); // "1 Banana Peeled" 115 g
    expect(banana).toEqual({ grams: 115, counted: true });
    const bread = pieceInfo((await getFood('u-335240'))!);   // 1 slice = 32.1 g
    expect(bread?.grams).toBe(32.1);
    expect(pieceInfo((await getFood('u-2346396'))!)).toBeNull(); // rolled oats: no piece
    expect(pieceInfo((await getFood('u-1999633'))!)).toBeNull(); // spinach
  });
  it('opens in pieces for counted foods, grams otherwise, and her last choice wins', () => {
    expect(defaultUnit(null)).toBe('g');
    expect(defaultUnit(null, 'piece')).toBe('g');
    expect(defaultUnit({ grams: 12.5, counted: true })).toBe('piece');
    expect(defaultUnit({ grams: 140, counted: false })).toBe('g');
    expect(defaultUnit({ grams: 12.5, counted: true }, 'g')).toBe('g');
    expect(defaultUnit({ grams: 140, counted: false }, 'piece')).toBe('piece');
  });
  it('logs grams as the source of truth with unit and pieces; repeats keep the unit; legacy entries still work', async () => {
    const f = (await getFood('off-8000500032237'))!;
    const e = entryFromFood(f, 25, 'snack', '2026-11-09', '16:00', 'Ferrero Rocher', undefined, 'manual', 2);
    expect(e).toMatchObject({ grams: 25, unit: 'piece', pieces: 2 });
    expect(e.kcal).toBe(Math.round(603 * 0.25));
    expect(entryFromFood(f, 25, 'snack', '2026-11-09', '16:00', 'Ferrero Rocher')).not.toHaveProperty('unit');
    const y = entry({ date: '2026-11-08', name: 'x', meal: 'snack', grams: 25, unit: 'piece', pieces: 2 });
    const again = sameAsYesterday([y], 'snack', '2026-11-09', '16:00')[0];
    expect(again).toMatchObject({ grams: 25, unit: 'piece', pieces: 2 });
    const legacy = entry({ date: '2026-11-08', name: 'y', meal: 'snack', grams: 100 });
    expect(entryPieceGrams(legacy)).toBeNull();
    const t = (k: 'food.pieces', o: { count: number }) => `${k}:${o.count}`;
    expect(amountText(legacy, t)).toBe('100\u00a0g');
    expect(amountText(y, t)).toBe('food.pieces:2');
    expect(entryPieceGrams(y)).toBe(12.5);
  });
});

describe('protein range resolution', () => {
  it('uses the newest Fitness weigh-in over the profile weight', async () => {
    const { resolveWeightKg } = await import('./targets.ts');
    expect(resolveWeightKg([{ date: '2026-11-01', kg: 62 }, { date: '2026-11-09', kg: 60 }], 70)).toBe(60);
  });
  it('falls back to the profile weight, then to nothing', async () => {
    const { resolveWeightKg } = await import('./targets.ts');
    expect(resolveWeightKg([], 70)).toBe(70);
    expect(resolveWeightKg([], undefined)).toBeUndefined();
  });
  it('weight known: 0.83 to 1.6 g per kg', async () => {
    const { proteinTarget } = await import('./targets.ts');
    expect(proteinTarget({ weightKg: 60 })).toEqual({ min: 50, max: 96, basis: 'weight' });
  });
  it('no weight: 15-25 % of the calorie target / 4', async () => {
    const { proteinTarget, energyTargetKcal } = await import('./targets.ts');
    const kcal = energyTargetKcal();
    expect(proteinTarget({})).toEqual({ min: Math.round(kcal * 0.15 / 4), max: Math.round(kcal * 0.25 / 4), basis: 'energy' });
  });
});

describe('quick log', () => {
  it('ideas show a short friendly name, log the database name and pieces for counted foods', async () => {
    const { stapleIdeas } = await import('./staples.ts');
    const { getFood } = await import('../../lib/foods');
    const ideas = await stapleIdeas('snack', 'en');
    for (const i of ideas) { const f = (await getFood(i.key.slice(5)))!; expect(i.name.length).toBeLessThan(16); expect(i.entry('2026-01-01', '10:00').name).toBe(f.en); }
    const banana = ideas.find((i) => i.key === 'food:u-1105314');
    if (banana?.pieces) expect(banana.entry('2026-01-01', '10:00').unit).toBe('piece');
  });
  it('a past day offers the first empty meal, else snack', async () => {
    const { mealForDay } = await import('./diary.ts');
    expect(mealForDay([])).toBe('breakfast');
    expect(mealForDay([{ meal: 'breakfast' }, { meal: 'lunch' }] as never)).toBe('dinner');
    expect(mealForDay([{ meal: 'breakfast' }, { meal: 'lunch' }, { meal: 'dinner' }] as never)).toBe('snack');
  });
});

describe('piece weights for the voice and quick-log foods', () => {
  it('apples, tomato, kiwi, bell pepper and the like have a piece weight; "two scrambled eggs" can resolve to pieces', async () => {
    const { getFood } = await import('../../lib/foods');
    const { pieceInfo } = await import('./pieces.ts');
    for (const [id, g] of [['u-1750341', 172], ['u-170457', 123], ['u-327046', 69], ['u-2258590', 164], ['u-2710824', 136]] as const) {
      const f = await getFood(id);
      expect(f, id).not.toBeNull();
      expect(pieceInfo(f!)).toMatchObject({ grams: g, counted: true });
    }
    expect(pieceInfo((await getFood('u-172187'))!)?.grams).toBe(61); // Egg, whole, cooked, scrambled: 1 large
  });
});
