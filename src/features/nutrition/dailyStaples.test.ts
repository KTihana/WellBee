import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { logService, useToast } from '../../lib/log';
import { DAILY_STAPLES, entriesOfStaple, isALot, piecesLogged, SELENIUM, stapleStates, supplementsWith, type StapleRecord } from '../../lib/dailyStaples.ts';
import type { SupplementStackItem } from '../../lib/db/entities.ts';
import { dayTotals } from './diary.ts';
import { toggleStaple } from './dailyStaples.ts';
import { entryFromFood } from './foodEntry.ts';
import { getFood } from '../../lib/foods';

vi.hoisted(() => { (globalThis as Record<string, unknown>).document = { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} }; });

const D = '2026-11-13';
const nut = DAILY_STAPLES[0];
const food = () => logService('foodLog');
const day = () => food().list(D);
const supp = (name: string, extra: Partial<SupplementStackItem> = {}) => ({ id: name, name, dose: 1, doseUnit: 'mg', timesOfDay: ['morning'], schedule: { kind: 'everyNDays', startDate: D, interval: 1 }, createdAt: D, updatedAt: D, ...extra }) as SupplementStackItem;

describe('daily staple: Brazil nut', () => {
  beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); useToast.setState({ toast: null }); });

  it('is on by default with one nut a day, off after a removal record, and honours the saved amount', () => {
    expect(stapleStates([])[0]).toMatchObject({ on: true, pieces: 1 });
    const r = (o: Partial<StapleRecord>) => ({ id: 'staple:brazil-nut', staple: 'brazil-nut', on: true, pieces: 1, at: '', createdAt: '', updatedAt: '', ...o }) as StapleRecord;
    expect(stapleStates([r({ on: false })])[0].on).toBe(false);
    expect(stapleStates([r({ pieces: 2 })])[0].pieces).toBe(2);
    expect(stapleStates([r({ pieces: 99 })])[0].pieces).toBe(1); // nonsense falls back to the default
  });

  it('ticking logs 1 nut (5 g) in Snacks with its selenium; unticking removes it; Undo brings it back', async () => {
    await toggleStaple(nut, 1, D, await day());
    const [e] = await day();
    expect(e).toMatchObject({ meal: 'snack', grams: 5, pieces: 1, unit: 'piece', foodRef: { kind: 'food', id: nut.foodId }, date: D });
    expect(e.nutrients.se).toBeGreaterThan(50);
    expect(entriesOfStaple(await day(), nut)).toHaveLength(1);
    await toggleStaple(nut, 1, D, await day());
    expect(await day()).toHaveLength(0);
    const toast = useToast.getState().toast!;
    expect(await toast.undo!.undo()).toBe(true);
    expect(await day()).toHaveLength(1);
  });

  it('a double tap in the same moment logs once', async () => {
    const list = await day();
    await Promise.all([toggleStaple(nut, 1, D, list), toggleStaple(nut, 1, D, list)]);
    expect(await day()).toHaveLength(1);
  });

  it('its selenium counts in the day totals (Nutrition targets read the same entries)', async () => {
    const before = dayTotals(await day()).totals.se;
    await toggleStaple(nut, 1, D, await day());
    const after = dayTotals(await day()).totals.se!;
    expect(before).toBeNull();
    expect(after).toBeGreaterThan(50);
    expect(after).toBeLessThan(120);
  });

  it('the quiet line shows from 3 nuts a day, not at 1 or 2 (also for nuts she logged by hand)', async () => {
    const f = (await getFood(nut.foodId!))!;
    const add = (n: number) => food().create(entryFromFood(f, n * 5, 'snack', D, '10:00', 'Brazil nut', undefined, 'manual', n));
    await add(2);
    expect(isALot(nut, piecesLogged(await day(), nut))).toBe(false);
    await add(1);
    expect(piecesLogged(await day(), nut)).toBe(3);
    expect(isALot(nut, 3)).toBe(true);
    expect(isALot(nut, 2)).toBe(false);
  });

  it('Today and Nutrition show the same state: both read the one food entry of that day', async () => {
    await toggleStaple(nut, 1, D, await day());
    const today = entriesOfStaple(await day(), nut).length > 0; // Today card
    const diary = entriesOfStaple(await food().list(D), nut).length > 0; // Diary card
    expect(today).toBe(true);
    expect(diary).toBe(today);
    expect(entriesOfStaple(await food().list('2026-11-12'), nut)).toHaveLength(0); // another day is untouched
  });

  it('finds a supplement that has selenium (name or an active), ignoring stopped and used-up ones', () => {
    const stack = [
      supp('Multivitamin', { actives: [{ name: 'Selenium (as selenomethionine)', amount: 55, unit: 'µg' }] }),
      supp('Selenium 200'),
      supp('Zinc', { actives: [{ name: 'Zinc', amount: 15, unit: 'mg' }] }),
      supp('Old selenium', { stoppedOn: '2026-10-01' }),
      supp('Gone selenium', { ranOutAt: '2026-11-01' }),
    ];
    expect(supplementsWith(SELENIUM, stack).map((s) => s.name)).toEqual(['Multivitamin', 'Selenium 200']);
    expect(supplementsWith(SELENIUM, [supp('Zinc')])).toHaveLength(0);
  });
});
