import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import { resetTrackerCache } from '../../lib/sync/tracker.ts';
import { retagHairPhotos } from './hairPhotos.ts';
import { isBodyPhoto } from '../fitness/PhotosTab.tsx';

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

describe('hair photos vs body photos', () => {
  it('old hair photos are retagged and never count as body photos', async () => {
    const base = { date: '2026-11-01', blobId: 'b', mime: 'image/jpeg' };
    await repos.photos.put({ id: 'h', ...base, kind: 'progress', tags: ['area:hair-length'] } as never);
    await repos.photos.put({ id: 'b1', ...base, kind: 'progress', tags: ['body'] } as never);
    expect(isBodyPhoto((await repos.photos.get('h'))!)).toBe(false);
    expect(isBodyPhoto((await repos.photos.get('b1'))!)).toBe(true);
    expect(await retagHairPhotos()).toBe(1);
    expect((await repos.photos.get('h'))?.kind).toBe('hair');
    expect((await repos.photos.get('b1'))?.kind).toBe('progress');
    expect(await retagHairPhotos()).toBe(0);
  });
});
