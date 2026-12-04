import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { resetTrackerCache } from '../../lib/sync/tracker.ts';
import { calId, removeTreatment, setNeedleWeeks, setRedness, syncNextSession, updateSession } from './moreActions.ts';
import { putOnceOnCalendar } from '../calendar/routines.ts';

vi.hoisted(() => { (globalThis as Record<string, unknown>).document = { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {}, visibilityState: 'hidden' }; });
const g = globalThis as unknown as Record<string, unknown>;
beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  const ls = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => { ls.set(k, v); }, removeItem: (k: string) => { ls.delete(k); }, clear: () => ls.clear() } });
  g.window = { addEventListener() {}, removeEventListener() {}, localStorage: globalThis.localStorage };
});
beforeEach(async () => {
  await deleteDatabase(); resetTrackerCache();
  session.unlock(await importAesKey(randomBytes(32)));
  await getDb();
});

const session1 = () => repos.skinLog.put({ id: 's1', kind: 'treatment', date: '2026-11-01', treatment: 'microneedling', depth: 0.5, weeks: 4 } as never);
const calItem = async (id: string) => (await repos.calendarItems.get(id));

describe('microneedling next-session calendar item', () => {
  it('follows the gap, the session date and a deletion', async () => {
    await session1();
    await putOnceOnCalendar({ id: calId('s1'), date: '2026-11-29', title: 'Next' }, 'Next', '');
    expect((await calItem(calId('s1')))?.recurrence.startDate).toBe('2026-11-29');
    await setNeedleWeeks('s1', 6);
    expect((await calItem(calId('s1')))?.recurrence.startDate).toBe('2026-12-13');
    await updateSession('s1', { date: '2026-11-08' });
    expect((await calItem(calId('s1')))?.recurrence.startDate).toBe('2026-12-20');
    await removeTreatment('s1');
    expect((await calItem(calId('s1')))?.deletedAt).toBeTruthy();
  });
  it('a newer session takes over from the old one; nothing is created when there was no item', async () => {
    await session1();
    await syncNextSession();
    expect(await calItem(calId('s1'))).toBeUndefined();
    await putOnceOnCalendar({ id: calId('s1'), date: '2026-11-29', title: 'Next' }, 'Next', '');
    await repos.skinLog.put({ id: 's2', kind: 'treatment', date: '2026-11-20', treatment: 'microneedling', weeks: 2 } as never);
    await syncNextSession();
    expect((await calItem(calId('s1')))?.deletedAt).toBeTruthy();
  });
});

describe('skin writes on a session that is gone', () => {
  it('do nothing (no kind-less record is created)', async () => {
    await setNeedleWeeks('gone', 5); await setRedness('gone', 1, 'mild'); await updateSession('gone', { date: '2026-11-02' });
    expect(await repos.skinLog.get('gone')).toBeUndefined();
    await session1(); await removeTreatment('s1');
    await setNeedleWeeks('s1', 5); await updateSession('s1', { depth: 1 });
    const r = await repos.skinLog.get('s1');
    expect(r?.weeks).toBe(4); expect(r?.depth).toBe(0.5);
  });
});
