import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { logService } from '../../lib/log';
import type { InventoryItem, SupplementStackItem } from '../../lib/db/entities.ts';
import { DEFAULT_STACK, dnaAvoidFor, isOwned, parseDose, pregnancyView, slotFields, slotOf } from '../../lib/supplements/stack.ts';
import { labelMax } from '../../lib/supplements/shelf.ts';
import { perDay, unitsPerTick } from '../../lib/supplements/stock.ts';
import { afterTick, afterUntick, isLow, listAction, LOW_DAYS, refillAmount, refilled } from '../../lib/supplements/stock.ts';
import { tickItem } from '../inventory/actions.ts';
import { addSuggestion, refill, saveItem, setGroup, takenOn, toggle } from './actions.ts';

vi.hoisted(() => { (globalThis as Record<string, unknown>).document = { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} }; });

const D = '2026-11-10';
const stack = () => logService('supplements');
const stockOf = async (s: SupplementStackItem) => (await logService('inventory').get(s.inventoryItemId!)) as InventoryItem;
const shopping = () => logService('shoppingList').list();
const fresh = async (id: string) => (await stack().get(id))!;

describe('stock maths', () => {
  it('counts down per tick, never below zero, and untick only gives back what a tick took', () => {
    expect(afterTick(10)).toEqual({ quantity: 9, counted: true });
    expect(afterTick(0)).toEqual({ quantity: 0, counted: false });
    expect(afterUntick(9, true)).toBe(10);
    expect(afterUntick(0, false)).toBe(0);
  });
  it('is low at about a week of supply', () => {
    expect(isLow(8, 1)).toBe(false);
    expect(isLow(LOW_DAYS, 1)).toBe(true);
    expect(isLow(14, 2)).toBe(true);
    expect(isLow(16, 2)).toBe(false);
  });
  it('adds to the list once per low spell and removes the automatic entry when stock is back up', () => {
    expect(listAction({ quantity: 7, perDay: 1, listed: false, onList: false })).toBe('add');
    expect(listAction({ quantity: 6, perDay: 1, listed: true, onList: true })).toBeNull();
    expect(listAction({ quantity: 6, perDay: 1, listed: true, onList: false })).toBeNull(); // bought or removed by hand: not again
    expect(listAction({ quantity: 66, perDay: 1, listed: true, onList: true })).toBe('remove');
    expect(listAction({ quantity: 40, perDay: 1, listed: false, onList: false })).toBeNull();
  });
  it('refill uses the last pack size', () => {
    expect(refillAmount({ packSize: 60 })).toBe(60);
    expect(refillAmount({})).toBe(0);
    expect(refilled({ quantity: 5, packSize: 60 })).toBe(65);
  });
});

describe('stack helpers', () => {
  it('groups by time of day', () => {
    expect(slotOf({ timesOfDay: ['evening'] })).toBe('evening');
    expect(slotOf({ timesOfDay: ['noon'], withFood: true })).toBe('food');
    expect(slotOf({ timesOfDay: ['morning'] })).toBe('morning');
    for (const s of ['morning', 'food', 'evening'] as const) expect(slotOf(slotFields(s))).toBe(s);
    expect(DEFAULT_STACK.map((d) => d.key)).toEqual(['d3k2', 'omega3', 'magnesium']);
  });
  it('owned = added by her; pre-filled guide ids only after she adds them or gives them a stock count', () => {
    expect(isOwned({ id: 'b3f1-random' })).toBe(true);
    expect(isOwned({ id: 'supp-d3k2' })).toBe(false);
    expect(isOwned({ id: 'supp-magnesium', ownedOn: '2026-11-12' })).toBe(true);
    expect(isOwned({ id: 'supp-omega3', inventoryItemId: 'inv-1' })).toBe(true);
  });
  it('pregnancy mode hides unsafe items and flags the unknown, claiming nothing', () => {
    expect(pregnancyView({ pregnancySafe: null }, 'off')).toBe('show');
    expect(pregnancyView({ pregnancySafe: null }, 'pregnant')).toBe('flag');
    expect(pregnancyView({ pregnancySafe: true }, 'trying')).toBe('show');
    expect(pregnancyView({ pregnancySafe: false }, 'pregnant')).toBe('hide');
  });
  it('parses doses and matches DNA avoid slugs', () => {
    expect(parseDose('300 mg')).toEqual({ dose: 300, doseUnit: 'mg' });
    expect(parseDose('2000IU')).toEqual({ dose: 2000, doseUnit: 'IU' });
    expect(parseDose('')).toEqual({ dose: 0, doseUnit: 'mg' });
    expect(dnaAvoidFor('Iron', [{ value: 'iron_unless_lab_deficient' }])).toBe('iron_unless_lab_deficient');
    expect(dnaAvoidFor('Vitamin D3 + K2', [{ value: 'vitamin_k_swings_if_on_warfarin' }])).toBe('vitamin_k_swings_if_on_warfarin');
    expect(dnaAvoidFor('Magnesium', [{ value: 'iron_unless_lab_deficient' }])).toBeNull();
  });
});

describe('supplements end to end (fake IndexedDB)', () => {
  beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

  it('nothing is pre-filled: the stack starts empty', async () => {
    expect(await stack().list()).toEqual([]);
  });

  it('a recommendation becomes hers on one tap and then counts as owned; an old pre-filled guide item is claimed in place', async () => {
    await addSuggestion({ name: 'Zinc', dose: 15, doseUnit: 'mg', slot: 'food', reason: 'guide:zinc' });
    const zinc = (await stack().list()).find((x) => x.name === 'Zinc')!;
    expect(isOwned(zinc)).toBe(true);
    expect(slotOf(zinc)).toBe('food');
    // an item an older version pre-filled (stable id, no ownedOn): not hers until added
    await stack().create({ id: 'supp-omega3', name: 'Omega-3', dose: 1000, doseUnit: 'mg', ...slotFields('food'), schedule: { kind: 'everyNDays', startDate: D, interval: 1 }, reason: 'guide:omega3' } as never);
    const old = (await stack().list()).find((x) => x.id === 'supp-omega3')!;
    expect(isOwned(old)).toBe(false);
    await addSuggestion({ name: 'Omega-3', dose: 1000, doseUnit: 'mg', slot: 'food', reason: 'guide:omega3' });
    const claimed = (await stack().list()).filter((x) => x.name === 'Omega-3');
    expect(claimed).toHaveLength(1);
    expect(claimed[0].id).toBe('supp-omega3');
    expect(isOwned(claimed[0])).toBe(true);
  });

  it('ticks, unticks and counts the pill down and back up; all taken then undo', async () => {
    await saveItem(null, { name: 'Magnesium', dose: 300, doseUnit: 'mg', slot: 'evening', count: 30, pack: 60 });
    let s = (await stack().list())[0];
    await toggle(s, D);
    expect((await takenOn(D)).length).toBe(1);
    expect((await stockOf(s)).quantity).toBe(29);
    await toggle(s, D);
    expect((await takenOn(D)).length).toBe(0);
    expect((await stockOf(s)).quantity).toBe(30);
    await saveItem(null, { name: 'Omega-3', dose: 1000, doseUnit: 'mg', slot: 'food', count: null, pack: null }); // no count: ticking just ticks
    const all = await stack().list();
    await setGroup('All', all, D, true);
    expect((await takenOn(D)).length).toBe(2);
    expect((await stockOf(s)).quantity).toBe(29);
    await setGroup('All', all, D, false);
    expect((await takenOn(D)).length).toBe(0);
    expect((await stockOf(s)).quantity).toBe(30);
    s = await fresh(s.id);
  });

  it('Today and Nutrition share one state: a tick counts stock down once, a twice-a-day product has two slots, run-out and stopped items are not owned/active', async () => {
    await saveItem(null, { name: 'Hericium', dose: 2, doseUnit: 'capsules', slot: 'morning', count: 10, pack: 10 });
    const m = (await stack().list())[0];
    await stack().create({ name: 'Hericium', dose: 2, doseUnit: 'capsules', ...slotFields('evening'), groupKey: 'g1', schedule: { kind: 'everyNDays', startDate: D, interval: 1 }, reason: 'self' } as never);
    await stack().update(m.id, { groupKey: 'g1' } as never);
    const recs = (await stack().list()).filter((x) => x.name === 'Hericium');
    expect(recs.map(slotOf).sort()).toEqual(['evening', 'morning']); // one tick per slot
    await toggle(recs.find((r) => slotOf(r) === 'morning')!, D);
    expect((await takenOn(D)).length).toBe(1);
    expect((await stockOf(m)).quantity).toBe(8); // once, by its 2 capsules
    await toggle(recs.find((r) => slotOf(r) === 'morning')!, D); // the same record and action from either screen: untick
    expect((await stockOf(m)).quantity).toBe(10);
    expect(isOwned({ id: 'x', ranOutAt: '2026-11-01' })).toBe(false);
  });

  it('a tick takes the slot amount off the count (2 capsules = 2), untick gives back what it took, days left follow the amounts', async () => {
    await saveItem(null, { name: 'Zink', dose: 2, doseUnit: 'capsules', slot: 'morning', count: 20, pack: 60 });
    const s = (await stack().list())[0];
    expect(unitsPerTick(s)).toBe(2);
    expect(perDay(s)).toBe(2);
    await toggle(s, D);
    expect((await stockOf(s)).quantity).toBe(18);
    await stack().update(s.id, { dose: 1, doseUnit: 'capsule' }); // she changes the amount: the earlier tick still gives back its 2
    await toggle(s, D);
    expect((await stockOf(s)).quantity).toBe(20);
    await toggle(await fresh(s.id), D);
    expect((await stockOf(s)).quantity).toBe(19);
    expect(unitsPerTick({ dose: 300, doseUnit: 'mg' })).toBe(1);
    expect(afterTick(1, 2)).toEqual({ quantity: 0, counted: true });
    expect(labelMax('1 capsule daily with liquid. Do not take other zinc.')).toBe(1);
    expect(labelMax('nothing here')).toBeNull();
  });

  it('goes on the shopping list once at about 7 days, and the bought tick offers the refill', async () => {
    await saveItem(null, { name: 'Magnesium', dose: 300, doseUnit: 'mg', slot: 'evening', count: 9, pack: 60 }, { priceId: 'magnesium_caps' });
    const s = (await stack().list())[0];
    expect(await shopping()).toHaveLength(0);
    await toggle(s, '2026-11-10'); // 8 left
    expect(await shopping()).toHaveLength(0);
    await toggle(s, '2026-11-11'); // 7 left: low
    let list = await shopping();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ name: 'Magnesium', source: 'low-stock', inventoryItemId: s.inventoryItemId, store: expect.any(String) });
    await toggle(s, '2026-11-12'); // 6 left: still one entry
    expect(await shopping()).toHaveLength(1);
    await toggle(s, '2026-11-12'); // untick puts it back: 7 left, no duplicate
    expect(await shopping()).toHaveLength(1);

    await tickItem(list[0]); // bought: leaves the list, no new food stock, row offers the refill
    expect(await shopping()).toHaveLength(0);
    expect((await logService('inventory').list()).filter((i) => i.kind !== 'supplement')).toHaveLength(0);
    expect((await stockOf(s)).boughtOn).toBeTruthy();
    expect(refillAmount(await stockOf(s))).toBe(60);
    await refill(s); // +60
    const after = await stockOf(s);
    expect(after.quantity).toBe(7 + 60);
    expect(after.boughtOn).toBeUndefined();
    expect(await shopping()).toHaveLength(0);
    await toggle(s, '2026-11-13');
    expect(await shopping()).toHaveLength(0); // plenty again
  });

  it('removes the automatic entry again when the count is raised by hand', async () => {
    await saveItem(null, { name: 'Zinc', dose: 15, doseUnit: 'mg', slot: 'food', count: 3, pack: 60 });
    const s = (await stack().list())[0];
    expect(await shopping()).toHaveLength(1);
    await saveItem(s, { name: 'Zinc', dose: 15, doseUnit: 'mg', slot: 'food', count: 50, pack: 60 });
    expect(await shopping()).toHaveLength(0);
  });
});

describe('supplements shopping list', () => {
  it('adds a supplement-kind entry with a note; Got it makes a stack item and Undo reverses both', async () => {
    const { addToSuppList, gotIt } = await import('./actions.ts');
    await addToSuppList('Vitamin K2', 'the 60 caps one');
    const items = await shopping();
    const it = items.find((i) => i.name === 'Vitamin K2')!;
    expect(it.kind).toBe('supplement'); expect(it.note).toBe('the 60 caps one');
    const before = (await logService('supplements').list()).length;
    await gotIt(it);
    expect((await shopping()).find((i) => i.id === it.id)).toBeUndefined();
    expect((await logService('supplements').list()).length).toBe(before + 1);
  });
});

describe('shopping lists stay apart', () => {
  it('recipe ingredients dedupe against the food list only; low-stock supplement entries are marked and migrated', async () => {
    const { addManyToList } = await import('../inventory/actions.ts');
    const { isFoodListItem } = await import('../../lib/inventory/listKind.ts');
    const { migrateSuppListKinds } = await import('./actions.ts');
    const svc = logService('shoppingList');
    await svc.create({ name: 'Zinc', checked: false, kind: 'supplement', source: 'manual' });
    await svc.create({ name: 'Retinol', checked: false, kind: 'skin', source: 'manual' });
    expect(await addManyToList([{ name: 'Zinc' }, { name: 'Retinol' }])).toBe(2); // different lists: both are new on the food list
    expect(await addManyToList([{ name: 'Zinc' }])).toBe(0); // now on the food list too
    const stock = await logService('inventory').create({ kind: 'supplement', name: 'Iron', quantity: 3, unit: 'pcs', packSize: 30, prices: [], addedOn: '2026-11-12' } as never);
    const old = await svc.create({ name: 'Iron', checked: false, inventoryItemId: stock.record.id, source: 'low-stock' }); // made before kind existed
    expect(isFoodListItem(old.record, new Set([stock.record.id]))).toBe(false);
    await migrateSuppListKinds();
    expect((await svc.get(old.record.id))?.kind).toBe('supplement');
  });
});
