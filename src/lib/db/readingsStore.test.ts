import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { TEST_KDF } from '../crypto/kdf.ts';
import { SYNC_STORES } from '../sync/tracker.ts';
import { exportBackup, importBackup } from './backup.ts';
import { deleteDatabase, getDb } from './database.ts';
import { repos } from './repos.ts';
import { ENCRYPTED_STORES, STORE_NAMES } from './schema.ts';
import { session } from './session.ts';
import { LOG_STORES } from '../../features/restart/restart.ts';

beforeEach(async () => {
  await deleteDatabase();
  session.unlock(await importAesKey(randomBytes(32)));
});

describe('home readings store', () => {
  it('is an encrypted store without a plain date index, takes part in sync, and goes with a restart', () => {
    expect(ENCRYPTED_STORES.homeReadings).toEqual({ dateIndex: false });
    expect(STORE_NAMES).toContain('homeReadings');
    expect(SYNC_STORES).toContain('homeReadings');
    expect(LOG_STORES).toContain('homeReadings');
  });

  it('keeps the readings only as ciphertext (no plain fields)', async () => {
    const r = await repos.homeReadings.put({ date: '2026-11-12', time: '08:10', kind: 'bp', sys: 187, dia: 113, pulse: 99 });
    const raw = await (await getDb()).get('homeReadings', r.id);
    expect(Object.keys(raw).sort()).toEqual(['ct', 'id', 'iv', 'updatedAt', 'v']);
    expect(raw.sys).toBeUndefined();
    expect(raw.kind).toBeUndefined();
  });

  it('is in the encrypted backup and comes back with the same content', async () => {
    await repos.homeReadings.put({ id: 'r1', date: '2026-11-12', time: '07:30', kind: 'glucose', mmol: 5.4, context: 'fasting' });
    const file = await exportBackup('correct horse', { kdf: TEST_KDF });
    await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32)));
    await importBackup(file, 'correct horse', 'replace');
    expect((await repos.homeReadings.get('r1'))?.mmol).toBe(5.4);
  });
});
