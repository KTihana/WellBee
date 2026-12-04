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
import { brushDone, setBleeding, setGum, skipStep, tapStep } from './actions.ts';
import type { TickRow } from './data.ts';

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

describe('Teeth past-day logging', () => {
  it('tapStep records ticks for the past day without mutating today', async () => {
    await tapStep(TODAY, 'am', 'brush', [], ['brush']);
    await tapStep(PAST, 'am', 'brush', [], ['brush']);
    await tapStep(PAST, 'am', 'interdental', [], ['brush', 'interdental']);

    const all = await repos.teethLog.all();
    const pastTicks = all.filter((e) => !e.deletedAt && e.kind === 'tick' && e.date === PAST);
    const todayTicks = all.filter((e) => !e.deletedAt && e.kind === 'tick' && e.date === TODAY);

    expect(pastTicks.map((t) => t.step).sort()).toEqual(['brush', 'interdental']);
    expect(todayTicks.map((t) => t.step)).toEqual(['brush']);
  });

  it('setBleeding records on a past day tick', async () => {
    await tapStep(PAST, 'pm', 'brush', [], ['brush']);
    const all = await repos.teethLog.all();
    const tick = all.find((e) => !e.deletedAt && e.kind === 'tick' && e.date === PAST && e.step === 'brush');
    expect(tick).toBeTruthy();

    await setBleeding(tick!.id, 'little');
    const updated = await repos.teethLog.get(tick!.id);
    expect(updated?.bleeding).toBe('little');
  });

  it('setGum records chips on a past day', async () => {
    await setGum(PAST, ['swollen', 'tender']);
    await setGum(TODAY, ['sensitive']);

    const pastGum = await repos.teethLog.get(`gum:${PAST}`);
    const todayGum = await repos.teethLog.get(`gum:${TODAY}`);

    expect(pastGum?.chips).toEqual(['swollen', 'tender']);
    expect(todayGum?.chips).toEqual(['sensitive']);
  });

  it('skipStep records skip for a past day', async () => {
    await skipStep(PAST, 'pm', 'mouthwash', [], ['brush', 'mouthwash']);
    const skip = await repos.teethLog.get(`skipstep:${PAST}:pm:mouthwash`);
    expect(skip).toBeTruthy();
    expect(skip?.date).toBe(PAST);
  });

  it('brushDone records brushed seconds for a past day', async () => {
    await brushDone(PAST, 'am', [], ['brush'], 120);
    const all = await repos.teethLog.all();
    const tick = all.find((e) => !e.deletedAt && e.kind === 'tick' && e.date === PAST && e.step === 'brush');
    expect(tick).toBeTruthy();
    expect(tick?.seconds).toBe(120);
  });
});
