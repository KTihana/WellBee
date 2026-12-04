import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { TEST_KDF } from '../crypto/kdf.ts';
import { SYNC_STORES } from '../sync/tracker.ts';
import { exportBackup, importBackup } from './backup.ts';
import { deleteDatabase, getDb } from './database.ts';
import { listChanges } from './changes.ts';
import { repos } from './repos.ts';
import { DB_VERSION, ENCRYPTED_STORES } from './schema.ts';
import { session } from './session.ts';
import { moveProfileAllergies } from '../medicalHistory.ts';
import { LOG_STORES } from '../../features/restart/restart.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

describe('doctor tracker stores', () => {
  it('are encrypted without a plain date index, synced, in a restart (logs only), and the DB version was bumped', () => {
    for (const s of ['healthLog', 'medicalHistory', 'visitPrep'] as const) { expect(ENCRYPTED_STORES[s]).toEqual({ dateIndex: false }); expect(SYNC_STORES).toContain(s); }
    expect(LOG_STORES).toContain('healthLog'); expect(LOG_STORES).toContain('visitPrep'); expect(LOG_STORES).not.toContain('medicalHistory');
    expect(DB_VERSION).toBeGreaterThanOrEqual(14);
  });
  it('keeps symptoms only as ciphertext and never overwrites: two taps are two rows', async () => {
    const a = await repos.healthLog.put({ kind: 'symptom', date: '2026-11-12', time: '09:00', symptom: 'headache', severity: 6 } as never);
    await repos.healthLog.put({ kind: 'symptom', date: '2026-11-12', time: '15:00', symptom: 'headache', severity: 3 } as never);
    const raw = await (await getDb()).get('healthLog', a.id);
    expect(Object.keys(raw).sort()).toEqual(['ct', 'id', 'iv', 'updatedAt', 'v']);
    expect((await repos.healthLog.all()).length).toBe(2);
  });
  it('medical history keeps a dated change history', async () => {
    const r = await repos.medicalHistory.put({ kind: 'allergy', name: 'Penicillin', severity: 'mild' });
    await repos.medicalHistory.put({ ...r, severity: 'severe' });
    const ch = await listChanges('medicalHistory', r.id);
    expect(ch.some((c) => c.field === 'severity' && c.from === 'mild' && c.to === 'severe')).toBe(true);
  });
  it('moves the profile allergy list into My history once (no duplicates on a second run)', async () => {
    await moveProfileAllergies(['Penicillin', 'peanuts']);
    await moveProfileAllergies(['Penicillin', 'Peanuts', 'Latex']);
    const names = ((await repos.medicalHistory.all()).filter((r) => r.kind === 'allergy').map((r) => r.name)).sort();
    expect(names).toEqual(['Latex', 'Penicillin', 'peanuts']);
  });
  it('are in the encrypted backup and come back', async () => {
    await repos.visitPrep.put({ id: 'q1', kind: 'question', text: 'Is my ferritin ok?', date: '2026-11-12' } as never);
    await repos.medicalHistory.put({ id: 'h1', kind: 'diagnosis', name: 'Asthma', when: '2015' });
    const file = await exportBackup('correct horse', { kdf: TEST_KDF });
    await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32)));
    await importBackup(file, 'correct horse', 'replace');
    expect((await repos.visitPrep.get('q1') as { text: string }).text).toBe('Is my ferritin ok?');
    expect((await repos.medicalHistory.get('h1'))?.name).toBe('Asthma');
  });
});
