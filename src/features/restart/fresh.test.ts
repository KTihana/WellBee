import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { blobs } from '../../lib/db/blobs.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { STORE_NAMES } from '../../lib/db/schema.ts';
import { resetTrackerCache } from '../../lib/sync/tracker.ts';
import { useSettings } from '../../store/settings';

const g = globalThis as unknown as Record<string, unknown>;
beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  const ls = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (k: string) => ls.get(k) ?? null, setItem: (k: string, v: string) => { ls.set(k, v); }, removeItem: (k: string) => { ls.delete(k); }, clear: () => ls.clear(), get length() { return ls.size; }, key: (i: number) => [...ls.keys()][i] ?? null } });
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, value: { clear() {}, getItem: () => null, setItem() {}, removeItem() {} } });
  g.window = { addEventListener() {}, removeEventListener() {}, localStorage: globalThis.localStorage };
  g.document = { visibilityState: 'hidden', addEventListener() {}, removeEventListener() {}, documentElement: {} };
});
beforeEach(async () => {
  await deleteDatabase(); resetTrackerCache();
  session.unlock(await importAesKey(randomBytes(32)));
  await getDb();
});
afterEach(async () => { await new Promise((res) => setTimeout(res, 30)); }); // let the settings store finish its own saving
const r = () => import('./restart.ts');

async function fill() {
  const bytes = new Uint8Array([1, 2, 3, 4]);
  const dna = await blobs.put(bytes);
  const photo = await blobs.put(new Uint8Array([9]));
  await repos.dnaGenotypes.setMain({ packing: 'wb-genotypes-v1', snpCount: 4, source: 'import', blobId: dna } as never);
  await repos.dnaProfile.setMain({ engineVersion: 1, markerDbVersion: 1, computedAt: 'x', profile: {} } as never);
  await repos.profile.setMain({ goals: ['sleep'], heightCm: 168, setupDoneAt: new Date().toISOString() } as never);
  await repos.waterLog.put({ id: 'w1', date: '2026-11-09', ml: 250 } as never);
  await repos.routines.put({ id: 'mine', name: 'My routine', steps: [] } as never);
  await repos.routines.put({ id: 'starter-x', name: 'Starter', steps: [] } as never);
  await repos.recipes.put({ id: 'rec1', name: 'Soup' } as never);
  await repos.labs.put({ id: 'lab1' } as never);
  await repos.photos.put({ id: 'ph1', blobId: photo } as never);
  await repos.skinShelf.put({ id: 'sh1', name: 'Gel' } as never);
  await repos.bodyLog.put({ id: 'b1', date: '2026-11-09', weightKg: 60 } as never);
  await repos.settings.put({ id: 'pref:waterGoal', value: 10 } as never);
  await repos.settings.put({ id: 'pref:sections', value: ['mind'] } as never);
  await repos.settings.put({ id: 'pref:order:today', value: ['b'] } as never);
  await repos.settings.put({ id: 'fav:apple', on: true } as never);
  await repos.kv.put({ id: 'wellbee-fitness', value: '{}' } as never);
  await repos.kv.put({ id: 'wellbee-settings', value: '{"state":{"theme":"mono"}}' } as never);
  localStorage.setItem('wellbee.pmsHeadsUp.dismissed', '1');
  localStorage.setItem('wellbee-settings', '{}');
  useSettings.setState({ theme: 'mono', waterGoalGlasses: 10, pregnancy: 'pregnant', hiddenSections: ['mind'] });
  return { dna, photo };
}

describe('Start fresh, keep DNA', () => {
  it('keeps DNA and settings, empties everything else, and a second run does nothing', async () => {
    const { dna, photo } = await fill();
    await new Promise((res) => setTimeout(res, 5));
    const { restartEverywhere, follow, MARKER } = await r();
    await restartEverywhere(undefined, 'fresh');
    // DNA readable
    expect((await repos.dnaGenotypes.getMain())?.blobId).toBe(dna);
    expect(await blobs.get(dna)).toEqual(new Uint8Array([1, 2, 3, 4]));
    expect(await repos.dnaProfile.getMain()).toBeDefined();
    // everything else empty
    const keptSettings = ['restart:at', 'pref:sections', 'pref:order:today'];
    for (const s of STORE_NAMES) {
      const ids = (await (await getDb()).getAllKeys(s)) as string[];
      if (s === 'dnaGenotypes' || s === 'dnaProfile') continue;
      if (s === 'settings') expect(ids.sort()).toEqual(keptSettings.sort());
      else if (s === 'blobs') expect(ids).toEqual([dna]);
      else if (s === 'kv') expect(ids).toEqual(['wellbee-settings']);
      else if (s === 'routines') expect(ids).toEqual(['starter-x']);
      else expect(ids, s).toEqual([]);
    }
    expect(await blobs.get(photo)).toBeUndefined();
    expect(await repos.settings.get(MARKER)).toBeDefined();
    expect(localStorage.getItem('wellbee.pmsHeadsUp.dismissed')).toBeNull();
    expect(localStorage.getItem('wellbee-settings')).not.toBeNull();
    const st = useSettings.getState();
    expect(st.theme).toBe('mono'); expect(st.hiddenSections).toEqual(['mind']);
    expect(st.waterGoalGlasses).toBeNull(); expect(st.pregnancy).toBe('off');
    // the profile is gone, so setup asks again; data made after the start is kept; a second run is a no-op
    const { useProfile } = await import('../setup/profileStore.ts');
    expect(useProfile.getState().profile).toBeNull();
    await repos.waterLog.put({ id: 'w2', date: '2026-11-10', ml: 250 } as never);
    expect(await follow()).toBe(false);
    expect((await repos.waterLog.all()).map((x) => x.id)).toEqual(['w2']);
  });

  it('a paired device that receives the marker does the same, and resumes if interrupted', async () => {
    await fill();
    await new Promise((res) => setTimeout(res, 5));
    const { follow, MARKER } = await r();
    await repos.settings.put({ id: MARKER, value: { at: Date.now(), mode: 'fresh' } } as never); // what a pull delivers
    expect(await follow()).toBe(true);
    expect(await repos.waterLog.all()).toEqual([]);
    expect(await repos.labs.all()).toEqual([]);
    expect(await repos.dnaGenotypes.getMain()).toBeDefined();
    expect(await follow()).toBe(false);
    // interrupted run: applied marker lost, rows left behind -> the next unlock finishes the job
    await repos.waterLog.put({ id: 'old', date: '2026-11-01', ml: 1, updatedAt: '2000-01-01T00:00:00.000Z', createdAt: '2000-01-01T00:00:00.000Z' } as never, { keepTimestamps: true });
    await (await getDb()).delete('meta', 'restartApplied');
    expect(await follow()).toBe(true);
    expect(await repos.waterLog.all()).toEqual([]);
  });

  it('leaves the PIN lock record and keys alone', async () => {
    await fill();
    const db = await getDb();
    await db.put('meta', { slots: ['x'] }, 'lock');
    const { restartEverywhere } = await r();
    await restartEverywhere(undefined, 'fresh');
    expect(await db.get('meta', 'lock')).toEqual({ slots: ['x'] });
  });
});
