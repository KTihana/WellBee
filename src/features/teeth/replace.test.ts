import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';

vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} });
const { useToast } = await import('../../lib/log');
const { newOneToday, newToothbrush } = await import('./actions.ts');
const { dayKeyOf } = await import('../nutrition/diary.ts');
const { teethRecords } = await import('../../lib/teethData.ts');

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });
const events = async () => (await repos.teethLog.all()).filter((e) => e.kind === 'replace');

describe('New one today', () => {
  it('logs a replacement with its time, starts the product today (exact day) and adds a done Calendar item', async () => {
    const p = await repos.teethShelf.put({ name: 'Floss', type: 'floss', openedOn: '2026-01-01', startWhen: { kind: 'year', y: 2025 } } as never);
    await newOneToday(p);
    const ev = await events();
    expect(ev).toHaveLength(1);
    expect(ev[0]).toMatchObject({ productId: p.id, productType: 'floss', date: dayKeyOf(), name: 'Floss' });
    expect(ev[0].at).toMatch(/T/);
    const after = await repos.teethShelf.get(p.id);
    expect(after?.openedOn).toBe(dayKeyOf());
    expect(after?.startWhen).toBeUndefined();
    const cal = (await repos.calendarItems.all()).filter((i) => i.id.startsWith('teeth-new:'));
    expect(cal).toHaveLength(1);
    expect(cal[0]).toMatchObject({ status: 'done', type: 'custom' });
  });
  it('is history: a second one is a second row, never an overwrite', async () => {
    const p = await repos.teethShelf.put({ name: 'Brush', type: 'brush' } as never);
    await newOneToday(p); await newOneToday(p);
    expect(await events()).toHaveLength(2);
    expect(teethRecords(await repos.teethLog.all(), []).replacements).toHaveLength(2);
  });
  it('one Undo takes back the event, the new start and the Calendar item', async () => {
    const p = await repos.teethShelf.put({ name: 'Brush', type: 'brush', openedOn: '2026-08-01' } as never);
    await newOneToday(p);
    const undo = useToast.getState().toast?.undo;
    expect(undo).toBeTruthy();
    expect(await undo!.undo()).toBe(true);
    expect(await events()).toHaveLength(0);
    expect((await repos.teethShelf.get(p.id))?.openedOn).toBe('2026-08-01');
    expect((await repos.calendarItems.all()).filter((i) => i.id.startsWith('teeth-new:'))).toHaveLength(0);
  });
  it('"New toothbrush" renews the newest brush, or puts a new one on the shelf', async () => {
    await newToothbrush();
    const shelf = await repos.teethShelf.all();
    expect(shelf).toHaveLength(1);
    expect(shelf[0].type).toBe('brush');
    expect(shelf[0].openedOn).toBe(dayKeyOf());
    await newToothbrush();
    expect(await repos.teethShelf.all()).toHaveLength(1);
    expect(await events()).toHaveLength(2);
  });
});
