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
import { checkId, finishGuided, ITEM_ID, routineTo, setFeel, stepsId, tapAddon, tapStep } from './actions.ts';
import { addPhoto, logMassage, setPhotoDate } from './moreActions.ts';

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

describe('Skincare past-day logging and photo date updates', () => {
  it('tapStep, setFeel and tapAddon on a past day do not mutate today', async () => {
    await tapStep('pm', TODAY, ['c1', 'm1'], 'c1');
    await setFeel(TODAY, 'great');
    await tapAddon(TODAY, 'body-1');

    await tapStep('pm', PAST, ['c1', 'm1'], 'm1');
    await tapStep('pm', PAST, ['c1', 'm1'], 'c1');
    await setFeel(PAST, 'good');
    await tapAddon(PAST, 'lips-1');

    expect((await repos.skinLog.get(stepsId(PAST, 'pm')))?.stepsDone).toEqual(['c1', 'm1']);
    expect((await repos.skinLog.get(stepsId(TODAY, 'pm')))?.stepsDone).toEqual(['c1']);
    expect((await repos.skinLog.get(checkId(PAST)))?.feel).toBe('good');
    expect((await repos.skinLog.get(checkId(TODAY)))?.feel).toBe('great');
    expect((await repos.skinLog.get(`addon:${PAST}`))?.stepsDone).toEqual(['lips-1']);
    expect((await repos.skinLog.get(`addon:${TODAY}`))?.stepsDone).toEqual(['body-1']);

    const done = (await repos.calendarCompletions.all()).filter((r) => !r.deletedAt && r.itemId === ITEM_ID.pm && r.status === 'done');
    expect(done.map((r) => r.date)).toEqual([PAST]);
  });

  it('finishGuided records ticks for the passed past day', async () => {
    await finishGuided('am', PAST, ['c1', 's1'], ['c1'], ['s1']);
    const rec = await repos.skinLog.get(stepsId(PAST, 'am'));
    expect(rec?.stepsDone).toEqual(['c1']);
    expect(rec?.stepsSkipped).toEqual(['s1']);
    expect(await repos.skinLog.get(stepsId(TODAY, 'am'))).toBeUndefined();
  });

  it('setPhotoDate updates a stored photo date and logMassage accepts a past date', async () => {
    const p = await repos.photos.put({ date: TODAY, kind: 'skin', blobId: 'b1', mime: 'image/jpeg', width: 100, height: 100, tags: [] } as never);
    await setPhotoDate(p.id, PAST);
    expect((await repos.photos.get(p.id))?.date).toBe(PAST);

    await logMassage(5, PAST);
    const massages = (await repos.skinLog.all()).filter((e) => !e.deletedAt && e.kind === 'massage');
    expect(massages.map((m) => [m.date, m.minutes])).toEqual([[PAST, 5]]);
  });

  it('addPhoto returns the stored photo id for a past date', async () => {
    const gAny = globalThis as Record<string, unknown>;
    const prevBitmap = gAny.createImageBitmap;
    const prevDoc = gAny.document;
    gAny.createImageBitmap = async () => ({ width: 20, height: 20, close() {} });
    gAny.document = { ...(prevDoc as object), createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {} }), toBlob: (cb: (b: Blob | null) => void) => cb(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' })) }) };
    try {
      const id = await addPhoto(new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }), PAST);
      expect(id).toBeTruthy();
      expect((await repos.photos.get(id!))?.date).toBe(PAST);
    } finally {
      gAny.createImageBitmap = prevBitmap;
      gAny.document = prevDoc;
    }
  });

  it('routineTo includes day only when provided and drops dnaDemo', () => {
    expect(routineTo('pm', false, '?dnaDemo=1&foo=bar', PAST)).toBe(`/skincare/routine/pm?foo=bar&day=${PAST}`);
    expect(routineTo('am', true, `?day=${PAST}`)).toBe('/skincare/routine/am?lazy=1');
  });
});
