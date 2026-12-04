import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as Record<string, unknown>).document = { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {}, visibilityState: 'hidden' }; });

import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { useToast } from '../../lib/log';
import { resetTrackerCache } from '../../lib/sync/tracker.ts';
import { checkId, finishGuided, logWash, setFeel, setScalp, tapStep } from './actions.ts';
import { scalpNeedleApi } from './needleActions.ts';

const g = globalThis as unknown as Record<string, unknown>;
beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  const ls = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => { ls.set(k, v); }, removeItem: (k: string) => { ls.delete(k); }, clear: () => ls.clear() } });
  g.window = { addEventListener() {}, removeEventListener() {}, setTimeout, clearTimeout, localStorage: globalThis.localStorage };
});
beforeEach(async () => {
  await deleteDatabase();
  resetTrackerCache();
  session.unlock(await importAesKey(randomBytes(32)));
  await getDb();
  useToast.getState().dismiss();
});

const PAST = '2026-04-10';
const TODAY = '2026-04-12';

describe('Hair care past-day logging', () => {
  it('tapStep, setFeel, setScalp and logWash on a past day record for PAST without mutating TODAY', async () => {
    await tapStep(TODAY, ['s1', 'c1'], 's1');
    await setFeel(TODAY, 'great');
    await setScalp(TODAY, 'fresh');

    await tapStep(PAST, ['s1', 'c1'], 'c1');
    await setFeel(PAST, 'good');
    await setScalp(PAST, 'oily');
    await logWash(PAST);

    expect((await repos.hairLog.get(`steps:${PAST}`))?.stepsDone).toEqual(['c1']);
    expect((await repos.hairLog.get(`steps:${TODAY}`))?.stepsDone).toEqual(['s1']);
    expect((await repos.hairLog.get(checkId(PAST)))?.feel).toBe('good');
    expect((await repos.hairLog.get(checkId(TODAY)))?.feel).toBe('great');
    expect((await repos.hairLog.get(`scalp:${PAST}`))?.scalp).toBe('oily');
    expect((await repos.hairLog.get(`scalp:${TODAY}`))?.scalp).toBe('fresh');
    const cal = await repos.calendarItems.all();
    const pastWash = cal.find((c) => !c.deletedAt && c.recurrence.startDate === PAST && c.type === 'haircare');
    const todayWash = cal.find((c) => !c.deletedAt && c.recurrence.startDate === TODAY && c.type === 'haircare');
    expect(pastWash).toBeTruthy();
    expect(todayWash).toBeUndefined();
  });

  it('finishGuided records steps for the past day', async () => {
    await finishGuided(PAST, ['s1', 'c1'], ['s1'], ['c1']);
    const rec = await repos.hairLog.get(`steps:${PAST}`);
    expect(rec?.stepsDone).toEqual(['s1']);
    expect(rec?.stepsSkipped).toEqual(['c1']);
    expect(await repos.hairLog.get(`steps:${TODAY}`)).toBeUndefined();
  });

  it('scalpNeedleApi logs session on the past day', async () => {
    await scalpNeedleApi.log(PAST, 1.0, 'home');
    const sessions = (await repos.hairLog.all()).filter((e) => !e.deletedAt && e.kind === 'needling');
    expect(sessions.length).toBe(1);
    expect(sessions[0].date).toBe(PAST);
    expect(sessions[0].depth).toBe(1.0);
  });
});
