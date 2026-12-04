import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import markersJson from '../../data/dna/markers.json';
import { TEST_KDF } from '../../lib/crypto/kdf.ts';
import { createLock } from '../../lib/crypto/lock.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { meta } from '../../lib/db/meta.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { useDna } from '../../lib/dna/dnaStore.ts';
import { toMyHeritage } from '../../lib/dna/testFixtures.ts';
import { demoGenotypeRows } from './demo.ts';
import type { DbMarker } from './view.ts';
import { useLock } from '../lock/lockStore.ts';
import { answerProtection, cancelProtection, setConfirmer, useProtect } from '../lock/protect.ts';
import { importWithPin, removeWithPin } from './protectedActions.ts';

const PIN = '482913';
const MARKERS = (markersJson as unknown as { markers: DbMarker[] }).markers;
const file = () => new File([toMyHeritage(demoGenotypeRows(MARKERS)) as BlobPart], 'synthetic.csv'); // SYNTHETIC fixture only
const tick = () => new Promise((r) => setTimeout(r, 0));

beforeEach(async () => {
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {}, removeItem: () => {} });
  await deleteDatabase();
  const { record, dek } = await createLock(PIN, TEST_KDF);
  await meta.setLock(record);
  await meta.setAttempts({ failures: 0, lockedUntil: 0 });
  session.unlock(dek);
  useLock.setState({ status: 'unlocked', failures: 0, lockedUntil: 0 });
  useDna.getState().reset();
  setConfirmer(null);
});
afterEach(() => { cancelProtection(); setConfirmer(null); vi.unstubAllGlobals(); session.lock(); });

describe('PIN-protected DNA actions', () => {
  it('a wrong PIN stores nothing and keeps the sheet open; the right PIN imports', async () => {
    const done = importWithPin(file(), { pregnancyMode: 'off' });
    await tick();
    expect(useProtect.getState().open).toBe(true);
    expect(await answerProtection('000000')).toBe('wrong');
    expect(useLock.getState().failures).toBe(1);
    expect(useProtect.getState().open).toBe(true);
    expect(await repos.dnaGenotypes.getMain()).toBeUndefined();
    expect(useDna.getState().import.phase).toBe('idle'); // nothing was even parsed
    expect(await answerProtection(PIN)).toBe('ok');
    expect(await done).toBe(true);
    expect(useProtect.getState().open).toBe(false);
    expect(useLock.getState().failures).toBe(0);
    expect((await repos.dnaGenotypes.getMain())?.source).toBe('import');
    expect(useDna.getState().import.phase).toBe('done');
  });

  it('cancelling at the PIN imports nothing', async () => {
    const done = importWithPin(file(), { pregnancyMode: 'off' });
    await tick();
    cancelProtection();
    expect(await done).toBe(false);
    expect(await repos.dnaGenotypes.getMain()).toBeUndefined();
  });

  it('repeated wrong PINs hit the same attempt limit as the lock screen', async () => {
    const done = importWithPin(file(), { pregnancyMode: 'off' });
    await tick();
    for (let i = 0; i < 3; i++) await answerProtection('000000');
    expect(await answerProtection(PIN)).toBe('backoff'); // locked out for a few seconds, even with the right PIN
    expect(await repos.dnaGenotypes.getMain()).toBeUndefined();
    cancelProtection();
    await done;
  });

  it('Remove needs the PIN too', async () => {
    useLock.setState({ lockedUntil: 0 });
    const a = importWithPin(file(), { pregnancyMode: 'off' });
    await tick(); await answerProtection(PIN); await a;
    const r = removeWithPin();
    await tick();
    expect(await answerProtection('111111')).toBe('wrong');
    expect(await repos.dnaGenotypes.getMain()).toBeDefined();
    expect(await answerProtection(PIN)).toBe('ok');
    expect(await r).toBe(true);
    expect(await repos.dnaGenotypes.getMain()).toBeUndefined();
  });

  it('a registered confirmer (fingerprint on Android) replaces the PIN sheet; a declined one falls back to the PIN', async () => {
    setConfirmer({ isAvailable: async () => true, confirm: async () => true });
    expect(await importWithPin(file(), { pregnancyMode: 'off' })).toBe(true);
    expect(useProtect.getState().open).toBe(false);
    expect((await repos.dnaGenotypes.getMain())?.source).toBe('import');
    await removeWithPin();
    setConfirmer({ isAvailable: async () => true, confirm: async () => false });
    const done = importWithPin(file(), { pregnancyMode: 'off' });
    await tick();
    expect(useProtect.getState().open).toBe(true);
    await answerProtection(PIN);
    expect(await done).toBe(true);
  });
});
