import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { deleteDatabase } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { seedPeptides, makeCtx } from './seed.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });
describe('peptide sample data', () => {
  it('the sample seeder writes a peptide, a vial, weekly doses and checks', async () => {
    await seedPeptides(makeCtx('2026-11-13'));
    const log = await repos.peptideLog.all(), setup = await repos.peptideSetup.all();
    expect(setup.map((s) => s.kind).sort()).toEqual(['peptide', 'vial']);
    expect(log.filter((l) => l.kind === 'dose')).toHaveLength(13);
    expect(log.some((l) => l.kind === 'check')).toBe(true);
  });
});
