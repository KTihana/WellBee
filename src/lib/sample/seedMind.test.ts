import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { deleteDatabase } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { makeCtx } from './seed.ts';
import { seedMindCare } from './seedMind.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });
describe('mind sample data', () => {
  it('writes every kind, in the app language', async () => {
    await seedMindCare(makeCtx('2026-11-13', 1, 'hr'));
    const all = await repos.mindLog.all();
    expect(new Set(all.map((r) => r.kind))).toEqual(new Set(['energy', 'focus', 'social', 'pms', 'hard', 'helped', 'good', 'burnout']));
    expect(all.filter((r) => r.kind === 'good').some((r) => r.lines?.some((l) => /[šđčćž]|sam|Dobro|Fino/.test(l)))).toBe(true);
  });
});
