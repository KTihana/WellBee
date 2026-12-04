import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document = { documentElement: {} }; }); // the i18n module sets <html lang>
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { useToast } from '../../lib/log';
import { maskUsesOf } from '../../lib/skin/masks.ts';
import { removeUse, setMaskUseDate, usedTonight } from './maskActions.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); useToast.getState().dismiss(); });
const D = '2026-11-20';
const shelf = async (extra: object) => repos.skinShelf.put({ name: 'Hydro Hyaluron', type: 'mask', ...extra } as never);
const uses = async () => maskUsesOf(await repos.skinLog.all());

describe('Used tonight', () => {
  it('logs a dated entry, counts one off a counted pack, and does not touch the routine records', async () => {
    const p = await shelf({ packLeft: 2 });
    await repos.skinLog.put({ id: 'routine:pm', kind: 'routine', when: 'pm', ids: ['a'], removed: [] } as never);
    await usedTonight(p, D);
    expect((await uses()).map((u) => [u.productId, u.date, u.counted])).toEqual([[p.id, D, true]]);
    expect((await repos.skinShelf.get(p.id))?.packLeft).toBe(1);
    expect((await repos.skinLog.get('routine:pm'))?.ids).toEqual(['a']);
  });
  it('a pack without a count stays uncounted; an empty pack stays at zero', async () => {
    const a = await shelf({}); const b = await shelf({ name: 'Empty', packLeft: 0 });
    await usedTonight(a, D); await usedTonight(b, D);
    expect((await repos.skinShelf.get(a.id))?.packLeft).toBeUndefined();
    expect((await repos.skinShelf.get(b.id))?.packLeft).toBe(0);
    expect((await uses()).every((u) => !u.counted)).toBe(true);
  });
  it('Undo removes the entry and puts the count back', async () => {
    const p = await shelf({ packLeft: 2 });
    await usedTonight(p, D);
    expect(await useToast.getState().toast?.undo?.undo()).toBe(true);
    expect(await uses()).toEqual([]);
    expect((await repos.skinShelf.get(p.id))?.packLeft).toBe(2);
  });
  it('the history lists the newest first, and removing a use gives the mask back (Undo takes it off again)', async () => {
    const p = await shelf({ packLeft: 3 });
    await usedTonight(p, '2026-11-10'); const p2 = (await repos.skinShelf.get(p.id))!; await usedTonight(p2, '2026-11-18');
    const list = await uses(); expect(list.map((u) => u.date)).toEqual(['2026-11-18', '2026-11-10']);
    const now = (await repos.skinShelf.get(p.id))!; expect(now.packLeft).toBe(1);
    await removeUse(list[0], now);
    expect((await uses()).map((u) => u.date)).toEqual(['2026-11-10']);
    expect((await repos.skinShelf.get(p.id))?.packLeft).toBe(2);
    expect(await useToast.getState().toast?.undo?.undo()).toBe(true);
    expect((await uses()).length).toBe(2);
    expect((await repos.skinShelf.get(p.id))?.packLeft).toBe(1);
  });
});

describe('single-use count', () => {
  it('Used counts one off, the last one says so, and Undo brings it back', async () => {
    const p = await shelf({ name: 'Hydro sheet mask', packLeft: 2 });
    await usedTonight(p, D);
    expect((await repos.skinShelf.get(p.id))?.packLeft).toBe(1);
    await usedTonight((await repos.skinShelf.get(p.id))!, D);
    expect((await repos.skinShelf.get(p.id))?.packLeft).toBe(0);
    expect(useToast.getState().toast?.message).toMatch(/Last one used/);
    expect(await useToast.getState().toast?.undo?.undo()).toBe(true);
    expect((await repos.skinShelf.get(p.id))?.packLeft).toBe(1);
    expect((await uses()).length).toBe(1);
  });
  it('a sheet mask that was never counted is one use: Used takes it to 0', async () => {
    const p = await shelf({ name: 'Rice Tuchmaske' });
    await usedTonight(p, D);
    expect((await repos.skinShelf.get(p.id))?.packLeft).toBe(0);
    expect((await uses())[0].counted).toBe(true);
  });
  it('a tube or jar (singleUse off) only logs: no count, never used up', async () => {
    const p = await shelf({ name: 'Pflegemaske', packLeft: 3, singleUse: false });
    await usedTonight(p, D); await usedTonight(p, D);
    expect((await repos.skinShelf.get(p.id))?.packLeft).toBe(3);
    expect((await uses()).every((u) => !u.counted)).toBe(true);
    expect((await uses()).length).toBe(2);
  });
  it('can log a mask use directly to a past date and move an existing use with setMaskUseDate', async () => {
    const p = await shelf({ name: 'Recovery mask', packLeft: 2, singleUse: false });
    await usedTonight(p, '2026-04-12');
    const [logged] = await uses();
    expect(logged.date).toBe('2026-04-12');
    await setMaskUseDate(logged.id, '2026-04-10');
    await usedTonight(p, '2026-04-08');
    expect((await uses()).map((u) => u.date)).toEqual(['2026-04-10', '2026-04-08']);
  });
});
