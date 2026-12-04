import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { resetTrackerCache } from '../../lib/sync/tracker.ts';
import { logScalpSession, removeScalpSession, setScalpRedness, setScalpWeeks, syncNextScalp, updateScalpSession } from './needleActions.ts';
import { scalpCalId } from '../../lib/hair/scalpNeedling.ts';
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

const session1 = () => repos.hairLog.put({ id: 'h1', kind: 'needling', date: '2026-11-01', depth: 1.5 } as never);
const calItem = async (id: string) => (await repos.calendarItems.get(id));

describe('scalp microneedling store and calendar', () => {
  it('logs into hairLog, never into the face store', async () => {
    await logScalpSession('2026-11-02', 0.6, 'clinic');
    const hair = (await repos.hairLog.all()).filter((e) => e.kind === 'needling');
    expect(hair).toHaveLength(1);
    expect(hair[0]).toMatchObject({ date: '2026-11-02', depth: 0.6, setting: 'clinic' });
    expect((await repos.skinLog.all()).filter((e) => e.kind === 'treatment')).toHaveLength(0);
  });
  it('the calendar item follows the gap, the session date and a deletion; nothing is created on its own', async () => {
    await session1();
    await syncNextScalp();
    expect(await calItem(scalpCalId('h1'))).toBeUndefined();
    await putOnceOnCalendar({ id: scalpCalId('h1'), date: '2026-11-15', title: 'Next' }, 'Next', '');
    await setScalpWeeks('h1', 3);
    expect((await calItem(scalpCalId('h1')))?.recurrence.startDate).toBe('2026-11-22');
    await updateScalpSession('h1', { date: '2026-11-08' });
    expect((await calItem(scalpCalId('h1')))?.recurrence.startDate).toBe('2026-11-29');
    await removeScalpSession('h1');
    expect((await calItem(scalpCalId('h1')))?.deletedAt).toBeTruthy();
  });
  it('the redness check is kept per day and the same tap clears it; a missing session is ignored', async () => {
    await session1();
    await setScalpRedness('h1', 1, 'mild');
    expect((await repos.hairLog.get('h1'))?.redness).toEqual({ '1': 'mild' });
    await setScalpRedness('h1', 1, null);
    expect((await repos.hairLog.get('h1'))?.redness).toEqual({});
    await setScalpRedness('nope', 0, 'red');
    expect(await repos.hairLog.get('nope')).toBeUndefined();
  });
});
