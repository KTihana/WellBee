import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { deleteDatabase } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { addDays } from '../recurrence.ts';
import { teethForReport, type Tick } from '../teeth.ts';
import { rng } from './seed.ts';
import { seedTeeth } from './seedTeeth.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });
const T = '2026-11-13';

describe('seedTeeth', () => {
  it('fills the shelf and 6 months of ticks; the report shows interdental bleeding settling and some answers unknown', async () => {
    await seedTeeth(rng(7), repos, { today: T });
    expect((await repos.teethShelf.all()).length).toBe(6);
    const rows = await repos.teethLog.all();
    const ticks: Tick[] = rows.filter((e) => e.kind === 'tick').map((e) => ({ date: e.date!, at: e.at!, step: e.step!, slot: e.slot!, bleeding: e.bleeding }));
    expect(ticks.length).toBeGreaterThan(500);
    expect(ticks.some((t) => t.step === 'brush' && !t.bleeding)).toBe(true); // skipped = unknown
    const checks = rows.filter((e) => e.kind === 'gum').map((e) => ({ date: e.date!, chips: e.chips ?? [] }));
    const r = teethForReport({ from: addDays(T, -29), to: T }, { ticks, checks, visits: [] });
    const first = teethForReport({ from: addDays(T, -179), to: addDays(T, -150) }, { ticks, checks, visits: [] });
    const share = (g: { answered: number; bleeding: number }) => g.bleeding / g.answered;
    expect(share(r.bleeding.byGroup.interdental)).toBeLessThan(share(first.bleeding.byGroup.interdental) - 0.2);
    expect(r.bleeding.byGroup.interdental.trend).not.toBeNull();
    expect(r.adherence.brush).toBeGreaterThan(20);
    expect(r.bleeding.persistent).toBe(false);
    const again = await repos.teethLog.count();
    await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32)));
    await seedTeeth(rng(7), repos, { today: T });
    expect(await repos.teethLog.count()).toBe(again); // deterministic
  });
});
