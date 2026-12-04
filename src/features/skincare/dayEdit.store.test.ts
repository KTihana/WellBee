import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document = { documentElement: {} }; }); // the i18n module sets <html lang>
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { dayId, resetDay, setDayAdd, setDayNight, setDayOrder, setDaySkip } from './dayStore.ts';
const skipId = (d: string) => `skip:${d}`, swapId = (d: string) => `swap:${d}`;

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });
const D = '2026-11-20';

describe('edits of one day are stored as that date\'s own records', () => {
  it('add, order, skip and night each write their record and never touch the routine records', async () => {
    await repos.skinLog.put({ id: 'routine:pm', kind: 'routine', when: 'pm', ids: ['a', 'b'], removed: [] } as never);
    await setDayAdd(D, 'pm', 'p1', true);
    await setDayOrder(D, 'pm', ['b', 'a']);
    await setDaySkip(D, 'a');
    await setDayNight(D, 'R', 'C');
    const day = await repos.skinLog.get(dayId(D));
    expect(day?.dayAdd).toEqual({ pm: ['p1'] }); expect(day?.dayOrder).toEqual({ pm: ['b', 'a'] });
    expect((await repos.skinLog.get(skipId(D)))?.skipped).toEqual(['a']);
    expect((await repos.skinLog.get(swapId(D)))?.night).toBe('R');
    const base = await repos.skinLog.get('routine:pm');
    expect(base?.ids).toEqual(['a', 'b']); // the base routine is untouched
  });
  it('adding the same product twice keeps one, and taking it off removes it', async () => {
    await setDayAdd(D, 'am', 'p1', true); await setDayAdd(D, 'am', 'p1', true);
    expect((await repos.skinLog.get(dayId(D)))?.dayAdd?.am).toEqual(['p1']);
    await setDayAdd(D, 'am', 'p1', false);
    expect((await repos.skinLog.get(dayId(D)))?.dayAdd?.am).toEqual([]);
  });
  it('choosing the plan\'s own night clears the swap', async () => {
    await setDayNight(D, 'R', 'C'); await setDayNight(D, 'C', 'C');
    expect(await repos.skinLog.get(swapId(D))).toBeUndefined();
  });
  it('Back to plan drops all three records of that day and nothing of other days', async () => {
    await setDayAdd(D, 'pm', 'p1', true); await setDaySkip(D, 'a'); await setDayNight(D, 'G', 'C');
    await setDayAdd('2026-11-21', 'pm', 'p2', true);
    await resetDay(D);
    for (const id of [dayId(D), skipId(D), swapId(D)]) expect(await repos.skinLog.get(id)).toBeUndefined();
    expect((await repos.skinLog.get(dayId('2026-11-21')))?.dayAdd?.pm).toEqual(['p2']);
  });
});
