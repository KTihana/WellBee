import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document = { documentElement: {} }; }); // the i18n module sets <html lang>
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { onShelf, countsOn } from '../../lib/products/ranOut.ts';
import { isOwned } from '../../lib/supplements/stack.ts';
import { supplementAdherence } from '../review/period.ts';
import { useToast } from '../../lib/log';
import { dayKeyOf } from '../nutrition/diary.ts';
import { addToShelf, createOnShelf, gotIt } from './actions.ts';
import { pantryRanOut, ranOut, restoreForStock, useRanOutAsk, watchRanOut } from './ranOut.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); useToast.getState().dismiss(); useRanOutAsk.getState().set(null); });
const skin = (extra: object = {}) => repos.skinShelf.put({ name: 'Gentle cleanser', type: 'cleanser', info: { brand: 'CeraVe' }, openedOn: '2026-01-05', ...extra } as never);
const entries = async () => (await repos.shoppingList.all()).filter((e) => !e.deletedAt);
const today = dayKeyOf();

describe('Ran out, skin and hair shelves', () => {
  it('"Add to shopping list": the product leaves the shelf (record kept) and is on the list with brand and name', async () => {
    const p = await skin();
    expect(await ranOut('skin', p.id, 'list')).toBe(true);
    const now = (await repos.skinShelf.get(p.id))!;
    expect(now.ranOutAt).toBe(today);
    expect(onShelf([now])).toEqual([]);
    const l = await entries();
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ name: 'Gentle cleanser', kind: 'skin', checked: false, product: { brand: 'CeraVe', type: 'cleanser' } });
  });
  it('"No thanks": off the shelf too, nothing on the list', async () => {
    const p = await repos.hairShelf.put({ name: 'Gentle shampoo', type: 'shampoo' } as never);
    await ranOut('hair', p.id, 'ignore');
    expect((await repos.hairShelf.get(p.id))?.ranOutAt).toBe(today);
    expect(await entries()).toHaveLength(0);
  });
  it('Undo in the toast brings it back and takes it off the list', async () => {
    const p = await skin();
    await ranOut('skin', p.id, 'list');
    const undo = useToast.getState().toast?.undo;
    expect(undo).toBeTruthy();
    await undo!.undo();
    expect((await repos.skinShelf.get(p.id))?.ranOutAt).toBeUndefined();
    expect(await entries()).toHaveLength(0);
  });
  it('ticking "Bought" on the list restores the same product as a fresh item (new open date), no duplicate', async () => {
    const p = await skin({ paoMonths: 6, startWhen: { kind: 'ago', years: 1 } });
    await ranOut('skin', p.id, 'list');
    const item = (await entries())[0];
    await gotIt(item, (d) => createOnShelf('skin', d));
    const all = (await repos.skinShelf.all()).filter((x) => !x.deletedAt);
    expect(all).toHaveLength(1);
    expect(all[0].id).toBe(p.id);
    expect(all[0].ranOutAt).toBeUndefined();
    expect(all[0].openedOn).toBe(today);
    expect(all[0].startWhen).toBeUndefined();
    expect(await entries()).toHaveLength(0);
  });
  it('adding the same product again from search revives it instead of duplicating', async () => {
    const p = await skin();
    await ranOut('skin', p.id, 'ignore');
    await addToShelf('skin', { name: 'Gentle cleanser', type: 'cleanser', info: { brand: 'CeraVe' } });
    const all = (await repos.skinShelf.all()).filter((x) => !x.deletedAt);
    expect(all).toHaveLength(1);
    expect(all[0].ranOutAt).toBeUndefined();
  });
  it('a different product is added normally', async () => {
    const p = await skin();
    await ranOut('skin', p.id, 'ignore');
    await addToShelf('skin', { name: 'Hydrating cleanser', type: 'cleanser', info: { brand: 'CeraVe' } });
    expect((await repos.skinShelf.all()).filter((x) => !x.deletedAt)).toHaveLength(2);
  });
  it('a product counts until the day it ran out (report, adherence)', () => {
    expect(countsOn({ ranOutAt: '2026-11-10' }, '2026-11-09')).toBe(true);
    expect(countsOn({ ranOutAt: '2026-11-10' }, '2026-11-10')).toBe(false);
    expect(countsOn({}, '2030-01-01')).toBe(true);
  });
});

describe('Ran out, supplements', () => {
  const stock = async (quantity: number) => repos.inventory.put({ kind: 'supplement', name: 'Vitamin D', quantity, unit: 'pcs', prices: [], packSize: 30 } as never);
  const supp = async (inv: string) => repos.supplements.put({ name: 'Vitamin D', dose: 1, doseUnit: 'pcs', schedule: { kind: 'everyNDays', startDate: '2026-10-01', interval: 1 }, timesOfDay: ['morning'], inventoryItemId: inv, startedOn: '2026-10-01', ownedOn: '2026-10-01' } as never);
  it('a pack going from 1 to 0 offers the choice once; already 0 offers nothing', async () => {
    const inv = await stock(1); const s = await supp(inv.id);
    const stop = watchRanOut();
    await new Promise((r) => setTimeout(r, 30));
    expect(useRanOutAsk.getState().ask).toBeNull();
    await repos.inventory.put({ ...inv, quantity: 0 } as never);
    const { emitLogChange } = await import('../../lib/log');
    emitLogChange('inventory');
    await new Promise((r) => setTimeout(r, 50));
    expect(useRanOutAsk.getState().ask).toMatchObject({ kind: 'supplement', id: s.id });
    useRanOutAsk.getState().set(null);
    emitLogChange('inventory');
    await new Promise((r) => setTimeout(r, 50));
    expect(useRanOutAsk.getState().ask).toBeNull(); // 0 -> 0: once
    stop();
  });
  it('the single-use mask count reaching 0 offers it too', async () => {
    const m = await repos.skinShelf.put({ name: 'Sheet mask', type: 'mask', packLeft: 1 } as never);
    const stop = watchRanOut();
    await new Promise((r) => setTimeout(r, 30));
    await repos.skinShelf.put({ ...m, packLeft: 0 } as never);
    const { emitLogChange } = await import('../../lib/log');
    emitLogChange('skinShelf');
    await new Promise((r) => setTimeout(r, 50));
    expect(useRanOutAsk.getState().ask).toMatchObject({ kind: 'skin', id: m.id });
    stop();
  });
  it('the last single-use mask leaves the shelf; Undo brings it back with its last one', async () => {
    const m = await repos.skinShelf.put({ name: 'Sheet mask', type: 'mask', packLeft: 0 } as never);
    await ranOut('skin', m.id, 'ignore');
    expect((await repos.skinShelf.get(m.id))?.ranOutAt).toBe(today);
    expect(await useToast.getState().toast?.undo?.undo()).toBe(true);
    const back = (await repos.skinShelf.get(m.id))!;
    expect(back.ranOutAt).toBeUndefined();
    expect(back.packLeft).toBe(1);
  });
  it('ran out: off the stack and Today; the low-stock entry stays on "list" and goes on "ignore"; Bought restores', async () => {
    const inv = await stock(0); const s = await supp(inv.id);
    const entry = await repos.shoppingList.put({ name: 'Vitamin D', checked: false, inventoryItemId: inv.id, source: 'low-stock', kind: 'supplement' } as never);
    await ranOut('supplement', s.id, 'list');
    const gone = (await repos.supplements.get(s.id))!;
    expect(gone.ranOutAt).toBe(today);
    expect(isOwned(gone)).toBe(false);
    expect((await entries()).map((e) => e.id)).toEqual([entry.id]); // no second entry
    await restoreForStock(inv.id);
    expect((await repos.supplements.get(s.id))?.ranOutAt).toBeUndefined();
    await ranOut('supplement', s.id, 'ignore');
    expect(await entries()).toHaveLength(0);
  });
  it('adherence stops counting on the day it ran out', () => {
    const base = { id: 'x1', name: 'D', dose: 1, doseUnit: 'mg', timesOfDay: ['morning'], schedule: { kind: 'everyNDays', startDate: '2026-11-01', interval: 1 }, startedOn: '2026-11-01', ownedOn: '2026-11-01', createdAt: '', updatedAt: '' };
    const a = supplementAdherence({ supplements: [base as never], completions: [] }, '2026-11-01', '2026-11-10');
    const b = supplementAdherence({ supplements: [{ ...base, ranOutAt: '2026-11-05' } as never], completions: [] }, '2026-11-01', '2026-11-10');
    expect(a.expected).toBe(10);
    expect(b.expected).toBe(5);
  });
});

describe('Ran out, pantry', () => {
  it('removes the stock; "list" adds it to the food list', async () => {
    const it = await repos.inventory.put({ kind: 'food', name: 'Oat milk', quantity: 1, unit: 'pcs', prices: [] } as never);
    await pantryRanOut(it, 'list');
    expect((await repos.inventory.get(it.id))?.deletedAt).toBeTruthy();
    expect((await entries()).map((e) => e.name)).toEqual(['Oat milk']);
  });
});
