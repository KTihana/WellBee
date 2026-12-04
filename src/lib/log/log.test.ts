import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { deleteDatabase, getDb } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { LogService, type Clock } from './service.ts';

/** Manual clock: timers fire only when the test advances time. */
function fakeClock(): Clock & { advance(ms: number): void } {
  let t = 1_000_000; let seq = 0; const q = new Map<number, { at: number; fn: () => void }>();
  return {
    now: () => t,
    setTimeout: (fn, ms) => { q.set(++seq, { at: t + ms, fn }); return seq; },
    clearTimeout: (h) => { q.delete(h as number); },
    advance(ms) { t += ms; for (const [k, v] of [...q]) if (v.at <= t) { q.delete(k); v.fn(); } },
  };
}
const tick = () => new Promise((r) => setTimeout(r, 20));

let clock: ReturnType<typeof fakeClock>;
let svc: LogService<import('../db/entities.ts').WaterEntry>;
beforeEach(async () => {
  await deleteDatabase();
  session.unlock(await importAesKey(randomBytes(32)));
  clock = fakeClock();
  svc = new LogService(repos.waterLog, { clock, undoMs: 6000 });
});

describe('logging layer', () => {
  it('create then undo removes the record', async () => {
    const { record, undo } = await svc.create({ date: '2026-11-08', ml: 250 });
    expect((await svc.list('2026-11-08')).map((r) => r.ml)).toEqual([250]);
    expect(await undo.undo()).toBe(true);
    expect(await svc.get(record.id)).toBeUndefined();
    expect(await undo.undo()).toBe(false); // only once
  });

  it('edit then undo restores the exact previous state (history and updatedAt too)', async () => {
    const { record } = await svc.create({ date: '2026-11-08', ml: 250 });
    const before = await repos.waterLog.get(record.id);
    const { undo, record: edited } = await svc.update(record.id, { ml: 400 });
    expect(edited.ml).toBe(400);
    expect(edited.history).toHaveLength(1);
    await undo.undo();
    expect(await repos.waterLog.get(record.id)).toEqual(before);
  });

  it('delete is soft, undo restores, and the data is never in the list while deleted', async () => {
    const { record } = await svc.create({ date: '2026-11-08', ml: 250 });
    const { undo } = await svc.remove(record.id);
    expect(await svc.list('2026-11-08')).toHaveLength(0);
    expect((await repos.waterLog.get(record.id))?.deletedAt).toBeTruthy();
    expect(await undo.undo()).toBe(true);
    expect((await svc.list('2026-11-08')).map((r) => r.id)).toEqual([record.id]);
    expect((await repos.waterLog.get(record.id))?.deletedAt).toBeUndefined();
  });

  it('after the undo window the deletion is permanent and undo no longer works', async () => {
    const { record } = await svc.create({ date: '2026-11-08', ml: 250 });
    const { undo } = await svc.remove(record.id);
    clock.advance(5000);
    expect(await repos.waterLog.get(record.id)).toBeDefined(); // still inside the window
    clock.advance(1500);
    await tick();
    expect(await repos.waterLog.get(record.id)).toBeUndefined();
    expect(await undo.undo()).toBe(false);
  });

  it('expired soft-deletes are purged lazily (e.g. after a reload lost the timer)', async () => {
    const { record } = await svc.create({ date: '2026-11-08', ml: 250 });
    await svc.remove(record.id);
    const fresh = new LogService(repos.waterLog, { clock, undoMs: 6000 }); // no timer
    clock.advance(7000);
    expect(await fresh.list('2026-11-08')).toHaveLength(0);
    await tick();
    expect(await repos.waterLog.get(record.id)).toBeUndefined();
  });

  it('undo of an edit is refused once the window has passed', async () => {
    const { record } = await svc.create({ date: '2026-11-08', ml: 250 });
    const { undo } = await svc.update(record.id, { ml: 300 });
    clock.advance(6001);
    expect(await undo.undo()).toBe(false);
    expect((await svc.get(record.id))?.ml).toBe(300);
  });

  it('keeps every version, newest first (no cap), encrypted with the record', async () => {
    const { record } = await svc.create({ date: '2026-11-08', ml: 100 });
    for (const ml of [200, 300, 400, 500]) await svc.update(record.id, { ml });
    const h = await svc.history(record.id);
    expect(h.map((v) => v.data.ml)).toEqual([400, 300, 200, 100]);
    const raw = await (await getDb()).get('waterLog', record.id);
    expect(Object.keys(raw).sort()).toEqual(['ct', 'date', 'id', 'iv', 'updatedAt', 'v']);
  });

  it('a no-change edit adds no history', async () => {
    const { record } = await svc.create({ date: '2026-11-08', ml: 100 });
    await svc.update(record.id, { ml: 100 });
    expect(await svc.history(record.id)).toHaveLength(0);
  });
});
