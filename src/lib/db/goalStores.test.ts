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

beforeEach(async () => {
  await deleteDatabase();
  session.unlock(await importAesKey(randomBytes(32)));
});

describe('goals and experiments stores', () => {
  it('are registered as encrypted stores and take part in sync', () => {
    for (const s of ['goals', 'experiments'] as const) {
      expect(ENCRYPTED_STORES[s]).toEqual({ dateIndex: false });
      expect(STORE_NAMES).toContain(s);
      expect(SYNC_STORES).toContain(s);
    }
  });

  it('keep their content only as ciphertext', async () => {
    const g = await repos.goals.put({ kind: 'custom', title: 'secret-goal-xyz', milestones: [] });
    const e = await repos.experiments.put({ kind: 'experiment', preset: 'custom', title: 'secret-exp-xyz', startDate: '2026-11-01', weeks: 2, watch: ['sleep'] });
    for (const [store, id] of [['goals', g.id], ['experiments', e.id]] as const) {
      const raw = await (await getDb()).get(store, id);
      expect(JSON.stringify(Array.from(raw.ct))).not.toContain('secret');
      expect(Object.keys(raw).sort()).toEqual(['ct', 'id', 'iv', 'updatedAt', 'v']);
    }
  });

  it('are in the encrypted backup and come back with the same content', async () => {
    await repos.goals.put({ id: 'g1', kind: 'weight', start: 74, target: 68, milestones: [{ id: 'a', value: 72, doneOn: '2026-11-05' }] });
    await repos.experiments.put({ id: 'e1', kind: 'experiment', preset: 'magnesium', startDate: '2026-11-01', weeks: 2, watch: ['sleep'] });
    await repos.experiments.put({ id: 'tick:e1:2026-11-02', kind: 'tick', expId: 'e1', date: '2026-11-02' });
    const file = await exportBackup('correct horse', { kdf: TEST_KDF });
    await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32)));
    await importBackup(file, 'correct horse', 'replace');
    expect((await repos.goals.get('g1'))?.milestones[0].doneOn).toBe('2026-11-05');
    expect((await repos.experiments.get('e1'))?.watch).toEqual(['sleep']);
    expect((await repos.experiments.get('tick:e1:2026-11-02'))?.expId).toBe('e1');
  });
});
