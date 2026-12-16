import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import type { FoodLogEntry } from '../../lib/db/entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { LogService } from '../../lib/log/service.ts';
import { MEALS, dayTotals, eatingOutEntry } from './diary.ts';
import { editPatch, mealKcal, movePatch, neighbourMeal } from './entryEdit.ts';

const DAY = '2026-11-09';
const base = (o: Partial<FoodLogEntry>): FoodLogEntry => ({
  id: 'x', createdAt: 'c', updatedAt: 'u', date: DAY, meal: 'lunch', name: 'Ferrero Rocher', grams: 25, unit: 'piece', pieces: 2, kcal: 140, source: 'manual',
  nutrients: { kcal: 140, protein: 2 }, foodRef: { kind: 'food', id: 'off-8000500032237' }, time: '13:00', ...o,
});

describe('move patch', () => {
  it('changes only the meal and is null when already there', () => {
    expect(movePatch(base({}), 'snack')).toEqual({ meal: 'snack' });
    expect(movePatch(base({}), 'lunch')).toBeNull();
  });
  it('re-estimates ate-out entries for the new meal, keeping the size', () => {
    const out = { ...base({}), ...eatingOutEntry('dinner', 'M', DAY, '19:00', 'Ate out') } as FoodLogEntry;
    const p = movePatch(out, 'snack')!;
    expect(p.meal).toBe('snack');
    expect(p.eatingOut?.size).toBe('M');
    expect(p.kcal!).toBeLessThan(out.kcal);
  });
  it('keyboard step goes one meal up or down and stops at the ends', () => {
    expect(neighbourMeal(MEALS, 'lunch', 1)).toBe('dinner');
    expect(neighbourMeal(MEALS, 'lunch', -1)).toBe('breakfast');
    expect(neighbourMeal(MEALS, 'breakfast', -1)).toBeNull();
    expect(neighbourMeal(MEALS, 'snack', 1)).toBeNull();
  });
});

describe('edit patch', () => {
  it('rescales kcal and nutrients when the pieces change, keeps the piece unit', () => {
    const p = editPatch(base({}), { meal: 'lunch', date: DAY, time: '13:00', unit: 'piece', pieces: 4 });
    expect(p.grams).toBe(50);
    expect(p.pieces).toBe(4);
    expect(p.kcal).toBe(280);
    expect(p.nutrients?.protein).toBe(4);
  });
  it('switches a piece entry to grams and a gram entry to pieces when the food has a piece weight', () => {
    const g = editPatch(base({}), { meal: 'lunch', date: DAY, unit: 'g', grams: 50 });
    expect(g.unit).toBeUndefined(); expect(g.pieces).toBeUndefined(); expect(g.grams).toBe(50);
    const p = editPatch(base({ unit: undefined, pieces: undefined }), { meal: 'lunch', date: DAY, unit: 'piece', pieces: 3, pieceGrams: 12.5 });
    expect(p.grams).toBe(37.5); expect(p.unit).toBe('piece');
  });
  it('clearing the time leaves it unset', () => { expect(editPatch(base({}), { meal: 'lunch', date: DAY, time: '', unit: 'piece', pieces: 2 }).time).toBeUndefined(); });
});

let svc: LogService<FoodLogEntry>;
beforeEach(async () => {
  await deleteDatabase();
  session.unlock(await importAesKey(randomBytes(32)));
  svc = new LogService(repos.foodLog);
});
const day = async () => (await svc.list(DAY)).filter((e) => !e.deletedAt);
const create = (o: object) => { const { id: _i, createdAt: _c, updatedAt: _u, ...rest } = { ...base({}), ...o }; return svc.create(rest); };

describe('move, remove and Undo against the log', () => {
  it('moves Ferrero Rocher Lunch to Snacks: per-meal kcal change, totals stay, Undo restores', async () => {
    await create({ name: 'Soup', meal: 'lunch', kcal: 200, nutrients: { kcal: 200 }, unit: undefined, pieces: undefined });
    const { record } = await create({});
    let es = await day();
    expect([mealKcal(es, 'lunch'), mealKcal(es, 'snack')]).toEqual([340, 0]);
    const { undo } = await svc.update(record.id, movePatch(record, 'snack')!);
    es = await day();
    expect([mealKcal(es, 'lunch'), mealKcal(es, 'snack')]).toEqual([200, 140]);
    expect(dayTotals(es).totals.kcal).toBe(340); // Eaten today is unchanged by a move
    expect(await undo.undo()).toBe(true);
    es = await day();
    expect([mealKcal(es, 'lunch'), mealKcal(es, 'snack')]).toEqual([340, 0]);
  });
  it('remove is soft and Undo brings it back', async () => {
    const { record } = await create({});
    const { undo } = await svc.remove(record.id);
    expect(await day()).toHaveLength(0);
    await undo.undo();
    expect((await day()).map((e) => e.id)).toEqual([record.id]);
  });
});

describe('water: remove latest and Undo', () => {
  it('removes the newest glass of the day and Undo brings it back', async () => {
    const w = new LogService(repos.waterLog);
    const { latestWater, sortWater } = await import('../water/latest.ts');
    const a = await w.create({ date: DAY, time: '09:00', ml: 250 });
    await w.create({ date: DAY, time: '12:30', ml: 300 });
    const c = await w.create({ date: DAY, time: '15:10', ml: 200 });
    let list = await w.list(DAY);
    expect(latestWater(list)?.ml).toBe(200);
    const { undo } = await w.remove(latestWater(list)!.id);
    list = (await w.list(DAY)).filter((e) => !e.deletedAt);
    expect(list.reduce((s, e) => s + e.ml, 0)).toBe(550);
    expect(latestWater(list)?.ml).toBe(300);
    await undo.undo();
    list = (await w.list(DAY)).filter((e) => !e.deletedAt);
    expect(sortWater(list).map((e) => e.id).at(-1)).toBe(c.record.id);
    expect(sortWater(list)[0].id).toBe(a.record.id);
    expect(latestWater([])).toBeUndefined();
  });

  it('editPatch applies nutrientsOverride so manually added vitamins flow into dayTotals', async () => {
    const { editPatch } = await import('./entryEdit.ts');
    const { dayTotals } = await import('./diary.ts');
    const baseEntry = {
      id: 'f1',
      date: DAY,
      time: '12:30',
      meal: 'lunch' as const,
      name: 'Fortified meal',
      grams: 200,
      kcal: 420,
      nutrients: { kcal: 420, protein: 22, carbs: 45, fat: 14 },
      source: 'photo' as const,
      createdAt: '2026-12-16T12:30:00Z',
      updatedAt: '2026-12-16T12:30:00Z',
    };
    const patch = editPatch(baseEntry, {
      meal: 'lunch',
      date: DAY,
      unit: 'g',
      grams: 200,
      nutrientsOverride: { b12: 0.75, vitD: 2 },
    });
    expect(patch.nutrients).toMatchObject({ kcal: 420, protein: 22, carbs: 45, fat: 14, b12: 0.75, vitD: 2 });
    const totals = dayTotals([{ ...baseEntry, ...patch }]);
    expect(totals.totals.b12).toBe(0.75);
    expect(totals.totals.vitD).toBe(2);
  });
});
