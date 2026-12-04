import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { deleteDatabase } from '../../lib/db/database.ts';
import { meta } from '../../lib/db/meta.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { useDna } from '../../lib/dna/dnaStore.ts';
import { toMyHeritage } from '../../lib/dna/testFixtures.ts';
import { demoGenotypeRows } from '../dna/demo.ts';
import { importWithPin } from '../dna/protectedActions.ts';
import type { DbMarker } from '../dna/view.ts';
import { changePin, useLock } from './lockStore.ts';
import { cancelProtection, useProtect } from './protect.ts';

vi.mock('../../lib/crypto/kdf.ts', async (orig) => { const m = await orig<typeof import('../../lib/crypto/kdf.ts')>(); return { ...m, DEFAULT_KDF: m.TEST_KDF }; }); // fast Argon2 in tests

const PIN = '482913';
const NEW_PIN = '7788990';
const MARKERS = (markersJson as unknown as { markers: DbMarker[] }).markers;
const file = () => new File([toMyHeritage(demoGenotypeRows(MARKERS)) as BlobPart], 'synthetic.csv'); // SYNTHETIC fixture only
const tick = () => new Promise((r) => setTimeout(r, 0));

/** Simulate closing and reopening the app: drop the in-memory key and run the launch check again. */
async function relaunch() {
  session.lock();
  useLock.setState({ status: 'loading', askPin: true, failures: 0, lockedUntil: 0 });
  await useLock.getState().init();
}

beforeEach(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  await deleteDatabase();
  session.lock();
  useLock.setState({ status: 'setup', askPin: true, failures: 0, lockedUntil: 0 });
  await useLock.getState().createPin(PIN); // real first-run path
  await repos.moodLog.put({ date: '2026-11-08', mood: 'calm', colour: '#aabbcc', tags: [], note: 'kept-note' });
  useDna.getState().reset();
});
afterEach(() => { cancelProtection(); vi.restoreAllMocks(); vi.unstubAllGlobals(); session.lock(); });

const readNote = async () => (await repos.moodLog.byDateRange('2026-11-08', '2026-11-08'))[0]?.note;

describe('Ask for PIN switch', () => {
  it('ON (default): a relaunch needs the PIN', async () => {
    await relaunch();
    expect(useLock.getState().status).toBe('locked');
    expect(session.isUnlocked()).toBe(false);
    expect(await useLock.getState().unlock(PIN)).toBe('ok');
    expect(await readNote()).toBe('kept-note');
  });

  it('OFF: a relaunch opens without the PIN and the data is intact', async () => {
    expect(await useLock.getState().turnOffPin(PIN)).toBe('ok');
    expect(useLock.getState().askPin).toBe(false);
    await relaunch();
    expect(useLock.getState().status).toBe('unlocked');
    expect(useLock.getState().askPin).toBe(false);
    expect(await readNote()).toBe('kept-note');
  });

  it('the device key is a non-extractable CryptoKey and the lock record holds no raw key material', async () => {
    await useLock.getState().turnOffPin(PIN);
    const key = await meta.getDeviceKey();
    expect(key?.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('raw', key!)).rejects.toThrow();
    const rec = await meta.getLock();
    expect(rec?.slots.map((s) => s.type).sort()).toEqual(['device', 'pin']);
  });

  it('turning OFF with a wrong PIN changes nothing and counts as a failed attempt', async () => {
    expect(await useLock.getState().turnOffPin('000000')).toBe('wrong');
    expect(useLock.getState().askPin).toBe(true);
    expect(useLock.getState().failures).toBe(1);
    expect(await meta.getDeviceKey()).toBeUndefined();
    expect((await meta.getLock())?.slots.map((s) => s.type)).toEqual(['pin']);
  });

  it('turning ON again: new PIN needed, old PIN no longer works, device wrap and key are gone, data intact', async () => {
    await useLock.getState().turnOffPin(PIN);
    expect(await useLock.getState().turnOnPin('123')).toBe('invalid');
    expect(await useLock.getState().turnOnPin(NEW_PIN)).toBe('ok');
    expect(useLock.getState().askPin).toBe(true);
    expect(await meta.getDeviceKey()).toBeUndefined();
    expect((await meta.getLock())?.slots.map((s) => s.type)).toEqual(['pin']);
    await relaunch();
    expect(useLock.getState().status).toBe('locked');
    expect(await useLock.getState().unlock(PIN)).toBe('wrong');
    useLock.setState({ lockedUntil: 0 });
    expect(await useLock.getState().unlock(NEW_PIN)).toBe('ok');
    expect(await readNote()).toBe('kept-note');
  });

  it('OFF, ON, OFF, ON in a row never loses the data key', async () => {
    await useLock.getState().turnOffPin(PIN);
    await useLock.getState().turnOnPin(NEW_PIN);
    expect(await useLock.getState().turnOffPin(NEW_PIN)).toBe('ok');
    await relaunch();
    expect(await readNote()).toBe('kept-note');
    await useLock.getState().turnOnPin(PIN);
    await relaunch();
    expect(await useLock.getState().unlock(PIN)).toBe('ok');
    expect(await readNote()).toBe('kept-note');
  });

  it('a failed write while turning OFF leaves the PIN as the only way in (nothing half-done)', async () => {
    vi.spyOn(meta, 'setLockAndDeviceKey').mockRejectedValueOnce(new Error('disk full'));
    expect(await useLock.getState().turnOffPin(PIN)).toBe('failed');
    expect(useLock.getState().askPin).toBe(true);
    await relaunch();
    expect(useLock.getState().status).toBe('locked');
    expect(await useLock.getState().unlock(PIN)).toBe('ok');
    expect(await readNote()).toBe('kept-note');
  });

  it('a failed write while turning ON leaves the device wrap working', async () => {
    await useLock.getState().turnOffPin(PIN);
    vi.spyOn(meta, 'setLockAndDeviceKey').mockRejectedValueOnce(new Error('disk full'));
    expect(await useLock.getState().turnOnPin(NEW_PIN)).toBe('failed');
    expect(useLock.getState().askPin).toBe(false);
    await relaunch();
    expect(useLock.getState().status).toBe('unlocked');
    expect(await readNote()).toBe('kept-note');
  });

  it('device key lost (site data trimmed) falls back to the PIN screen; the PIN still opens everything', async () => {
    await useLock.getState().turnOffPin(PIN);
    await meta.setLockAndDeviceKey((await meta.getLock())!, null); // key gone, device slot still in the record
    await relaunch();
    expect(useLock.getState().status).toBe('locked');
    expect(await useLock.getState().unlock(PIN)).toBe('ok');
    expect(await readNote()).toBe('kept-note');
  });

  it('a device key that does not match the record falls back to the PIN screen', async () => {
    await useLock.getState().turnOffPin(PIN);
    const other = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    await meta.setLockAndDeviceKey((await meta.getLock())!, other);
    await relaunch();
    expect(useLock.getState().status).toBe('locked');
  });
});

describe('atomic lock + device key write', () => {
  it('a key store write that really fails leaves the lock record unchanged (no mocking of the setter)', async () => {
    const before = await meta.getLock();
    const next = { ...before!, slots: [...before!.slots, { type: 'device', wrapped: { iv: 'x', ct: 'y' } }] } as typeof before;
    await expect(meta.setLockAndDeviceKey(next!, (() => {}) as unknown as CryptoKey)).rejects.toThrow(); // functions are not cloneable
    await new Promise((r) => setTimeout(r, 20));
    expect(await meta.getLock()).toEqual(before);
    expect(await meta.getDeviceKey()).toBeUndefined();
  });

  it('two tabs: a lock record changed meanwhile makes the write abort with "stale" and nothing changes', async () => {
    const stale = (await meta.getLock())!;
    expect(await useLock.getState().turnOffPin(PIN)).toBe('ok'); // "other tab" wins
    const winner = await meta.getLock();
    await expect(meta.setLockAndDeviceKey({ ...stale, createdAt: 'other' }, null, stale)).rejects.toThrow('Lock record changed');
    expect(await meta.getLock()).toEqual(winner);
    expect(await meta.getDeviceKey()).toBeDefined();
  });

  it('turnOffPin returns "stale" (nothing written) when another tab re-wrapped the PIN after it read the record', async () => {
    const orig = meta.getLock.bind(meta);
    vi.spyOn(meta, 'getLock').mockImplementationOnce(async () => { const rec = await orig(); await changePin(PIN, NEW_PIN); return rec; });
    useLock.setState({ failures: 0, lockedUntil: 0 });
    expect(await useLock.getState().turnOffPin(PIN)).toBe('stale');
    expect(useLock.getState().askPin).toBe(true);
    expect(await meta.getDeviceKey()).toBeUndefined();
    expect((await meta.getLock())?.slots.map((s) => s.type)).toEqual(['pin']);
  });
});

describe('DNA actions with Ask for PIN off', () => {
  it('importing a DNA file does not prompt for the PIN', async () => {
    await useLock.getState().turnOffPin(PIN);
    await relaunch();
    const done = importWithPin(file(), { pregnancyMode: 'off' });
    await tick();
    expect(useProtect.getState().open).toBe(false);
    expect(await done).toBe(true);
    expect((await repos.dnaGenotypes.getMain())?.source).toBe('import');
  });

  it('with Ask for PIN on it still prompts', async () => {
    const done = importWithPin(file(), { pregnancyMode: 'off' });
    await tick();
    expect(useProtect.getState().open).toBe(true);
    cancelProtection();
    expect(await done).toBe(false);
  });
});
