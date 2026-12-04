import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// i18n (pulled in by the log toasts) writes <html lang>: a bare stand-in is enough in node
vi.hoisted(() => { (globalThis as unknown as { document: unknown }).document = { documentElement: {} }; });
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import type { FoodLogEntry } from '../../lib/db/entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { logService } from '../../lib/log';
import { useSettings } from '../../store/settings';
import { applyPrefs, resetPrefs, startPrefSync, stopPrefSync } from '../sync/prefs.ts';
import { dayTotals, sameAsYesterday } from './diary.ts';
import { customOk, readMacroPref } from './macroPreset.ts';
import { QUICK_RECENTS, quickEntry, quickPatch, quickRecents, quickRepeat, quickValid } from './quickAdd.ts';
import { macroTargets } from './targets.ts';

let n = 0;
const entry = (o: Partial<FoodLogEntry> = {}): FoodLogEntry => ({
  id: `e${++n}`, createdAt: `2026-11-12T08:0${n % 10}:00.000Z`, updatedAt: '2026-11-12T08:00:00.000Z', date: '2026-11-12', meal: 'breakfast', name: 'Oats', grams: 40, kcal: 150, source: 'manual',
  nutrients: { kcal: 150, protein: 5 }, foodRef: { kind: 'food', id: 'oats' }, time: '08:00', ...o,
});

describe('Just calories (quick add)', () => {
  it('kcal is required and bounded; macros are optional but bounded when given', () => {
    expect([quickValid({ kcal: 300 }), quickValid({ kcal: 0 }), quickValid({ kcal: NaN }), quickValid({ kcal: 5001 }), quickValid({ kcal: 300, protein: -1 }), quickValid({ kcal: 300, fat: 1001 }), quickValid({ kcal: 300, protein: 20, carbs: null })])
      .toEqual([true, false, false, false, false, false, true]);
  });
  it('is a foodLog entry flagged quick that counts toward kcal and the macros given only', () => {
    const e = quickEntry({ kcal: 300 }, 'lunch', '2026-11-13', '12:30', 'Quick calories');
    expect(e).toMatchObject({ quick: true, meal: 'lunch', date: '2026-11-13', name: 'Quick calories', kcal: 300, grams: 0, source: 'manual', foodRef: { kind: 'custom' }, nutrients: { kcal: 300 } });
    const full = quickEntry({ kcal: 250.4, name: '  Bar  ', protein: 12, carbs: 30.55, fat: 0 }, 'snack', '2026-11-13', '16:00', 'x');
    expect(full).toMatchObject({ name: 'Bar', kcal: 250, nutrients: { kcal: 250, protein: 12, carbs: 30.6, fat: 0 } });
    const t = dayTotals([{ ...e, id: 'a', createdAt: '', updatedAt: '' }, { ...full, id: 'b', createdAt: '', updatedAt: '' }]);
    expect(t.totals.kcal).toBe(550);
    expect(t.totals.protein).toBe(12); // a macro she did not give stays unknown, never 0
    expect(t.unknownCount.protein).toBe(1);
  });
  it('edit patch changes name, energy, macros; a cleared macro becomes unknown again', () => {
    const e = { ...quickEntry({ kcal: 300, protein: 10 }, 'lunch', '2026-11-13', '12:30', 'Q'), id: 'q', createdAt: '', updatedAt: '' } as FoodLogEntry;
    const p = quickPatch(e, { kcal: 320, name: '', protein: null, carbs: 40 }, { meal: 'dinner', time: '19:00', date: '2026-11-13' }, 'Q');
    expect(p).toMatchObject({ meal: 'dinner', kcal: 320, name: 'Q', nutrients: { kcal: 320, carbs: 40 } });
    expect(p.nutrients).not.toHaveProperty('protein');
  });
  it('recents: newest first, same quick add once, quick only, at most four; repeat is a new quick entry', () => {
    const mk = (kcal: number, date: string, name = 'Q', extra: Partial<FoodLogEntry> = {}) => entry({ quick: true, name, kcal, date, nutrients: { kcal }, grams: 0, ...extra });
    const list = [mk(300, '2026-11-10'), mk(300, '2026-11-12'), mk(200, '2026-11-11'), entry(), mk(100, '2026-11-09', 'A'), mk(110, '2026-11-08', 'B'), mk(120, '2026-11-07', 'C'), mk(400, '2026-11-12', 'Q', { deletedAt: 'x' })];
    const r = quickRecents(list);
    expect(r.map((x) => x.kcal)).toEqual([300, 200, 100, 110]);
    expect(r).toHaveLength(QUICK_RECENTS);
    const again = quickRepeat(r[0], 'dinner', '2026-11-13', '19:00');
    expect(again).toMatchObject({ quick: true, meal: 'dinner', date: '2026-11-13', kcal: 300, source: 'repeat' });
    expect('id' in again).toBe(false);
  });
  it('same as yesterday keeps the quick flag', () => {
    const q = entry({ quick: true, name: 'Q', grams: 0 });
    expect(sameAsYesterday([q], 'breakfast', '2026-11-13', '09:00')[0].quick).toBe(true);
  });
});

describe('macro presets', () => {
  const base = { kcal: 2000, weightKg: 60 };
  it('no pref, null, garbage or an old install stay balanced (the EFSA ranges)', () => {
    const plain = macroTargets(base);
    for (const p of [null, undefined, {}, { preset: 'nope' }, 'x', 3, { preset: 'custom' }, { preset: 'custom', mode: 'pct', p: 50, c: 50, f: 50 }]) expect(macroTargets({ ...base, macroPref: p })).toEqual(plain);
    expect(plain).toMatchObject({ preset: 'balanced', carbsG: { min: 225, max: 300 }, fatG: { min: 45, max: 80 }, protein: { min: 50, max: 96, basis: 'weight' }, proteinG: 50 });
    expect(readMacroPref(null)).toEqual({ preset: 'balanced' });
  });
  it('higher protein: 25-35 % of energy and at least 1.2 g/kg; the target rises', () => {
    const hp = macroTargets({ ...base, macroPref: { preset: 'higherProtein' } });
    expect(hp.preset).toBe('higherProtein');
    expect(hp.protein.min).toBe(125); // 25 % of 2000 kcal / 4
    expect(hp.protein.max).toBe(175);
    expect(hp.proteinG).toBe(125);
    expect(hp.protein.min).toBeGreaterThan(macroTargets(base).protein.min);
    // a heavy woman on few calories: the 1.2 g/kg floor wins over 25 %
    const heavy = macroTargets({ kcal: 1500, weightKg: 100, macroPref: { preset: 'higherProtein' } });
    expect(heavy.protein.min).toBe(120);
    expect(heavy.protein.max).toBeGreaterThanOrEqual(heavy.protein.min);
    // no weight: percent of energy only
    expect(macroTargets({ kcal: 2000, macroPref: { preset: 'higherProtein' } }).protein).toMatchObject({ min: 125, max: 175, basis: 'energy' });
  });
  it('lower carb: carbs 25-40 %, fat takes more', () => {
    const lc = macroTargets({ ...base, macroPref: { preset: 'lowerCarb' } });
    expect(lc.carbsG).toEqual({ min: 125, max: 200 });
    expect(lc.fatG.min).toBeGreaterThan(macroTargets(base).fatG.min);
    expect(lc.protein).toEqual(macroTargets(base).protein);
  });
  it('custom in % (must add up to 100) and in grams; a band of 10 % around her numbers', () => {
    expect(customOk({ mode: 'pct', p: 30, c: 40, f: 30 })).toBe(true);
    expect(customOk({ mode: 'pct', p: 30, c: 40, f: 31 })).toBe(false);
    expect(customOk({ mode: 'g', p: 0, c: 0, f: 0 })).toBe(false);
    const pct = macroTargets({ ...base, macroPref: { preset: 'custom', mode: 'pct', p: 30, c: 40, f: 30 } });
    expect(pct.protein).toMatchObject({ min: 135, max: 165 }); // 150 g +-10 %
    expect(pct.carbsG).toEqual({ min: 180, max: 220 });
    expect(pct.fatG).toEqual({ min: 60, max: 73 });
    const g = macroTargets({ ...base, macroPref: { preset: 'custom', mode: 'g', p: 100, c: 200, f: 60 } });
    expect(g.protein).toMatchObject({ min: 90, max: 110 });
    expect(g.carbsG).toEqual({ min: 180, max: 220 });
  });
  it('protein is never below the EFSA PRI of 0.83 g/kg when the weight is known, in any preset', () => {
    const low = macroTargets({ kcal: 2000, weightKg: 80, macroPref: { preset: 'custom', mode: 'g', p: 40, c: 300, f: 70 } });
    expect(low.protein.min).toBe(Math.round(0.83 * 80));
    expect(low.proteinRaised).toBe(true);
    for (const preset of ['balanced', 'higherProtein', 'lowerCarb'] as const) for (const kg of [45, 60, 90, 130]) for (const kcal of [1200, 2000, 3500])
      expect(macroTargets({ kcal, weightKg: kg, macroPref: { preset } }).protein.min).toBeGreaterThanOrEqual(Math.round(0.83 * kg));
  });
  it('syncs as its own record, merges from another device, resets with Restart', async () => {
    if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
    stopPrefSync(); await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); await getDb();
    useSettings.setState({ macroPref: null, calorieGoal: null } as never);
    await startPrefSync();
    expect(await repos.settings.get('pref:macroPref' as never)).toBeUndefined(); // an install without the record stays balanced
    expect(useSettings.getState().macroPref).toBeNull();
    useSettings.getState().setMacroPref({ preset: 'higherProtein' });
    await new Promise((r) => setTimeout(r, 50));
    expect(((await repos.settings.get('pref:macroPref' as never)) as unknown as { value: unknown }).value).toEqual({ preset: 'higherProtein' });
    await repos.settings.put({ id: 'pref:macroPref', value: { preset: 'lowerCarb' } } as never, { silent: true }); // another device
    await applyPrefs();
    expect(useSettings.getState().macroPref).toEqual({ preset: 'lowerCarb' });
    useSettings.getState().setMacroPref(null);
    await new Promise((r) => setTimeout(r, 50));
    expect(((await repos.settings.get('pref:macroPref' as never)) as unknown as { value: unknown }).value).toBeNull();
    useSettings.setState({ macroPref: { preset: 'lowerCarb' } } as never);
    await resetPrefs();
    expect(useSettings.getState().macroPref).toBeNull();
    stopPrefSync();
  });
});
