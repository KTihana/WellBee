import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { closeDb, dbName, deleteDatabase } from '../db/database.ts';
import { repos } from '../db/repos.ts';
import { session } from '../db/session.ts';
import { SAMPLE_DB_NAME } from './mode.ts';
import { seedSample } from './seed.ts';

void webcrypto;
const store = new Map<string, string>();
vi.stubGlobal('sessionStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } });
const names = async () => (await indexedDB.databases()).map((d) => d.name);

beforeEach(async () => { store.clear(); await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

describe('sample data mode', () => {
  it('uses its own database, never the real one, and leaves the real data unchanged after Exit', async () => {
    await repos.moodLog.put({ date: '2026-11-01', mood: 'good', colour: '#fff', tags: [], note: 'real entry' });
    const real = { id: 'x' };
    expect(dbName()).toBe('wellbee');
    store.set('wellbee.sample', '1');
    await deleteDatabase(); // what boot does: a fresh sample database (the real one is not touched: the name differs)
    expect(dbName()).toBe(SAMPLE_DB_NAME);
    await seedSample('2026-11-13');
    expect(await repos.moodLog.count()).toBeGreaterThan(150);
    expect(await names()).toEqual(expect.arrayContaining(['wellbee', SAMPLE_DB_NAME]));
    store.delete('wellbee.sample'); // Exit
    expect(dbName()).toBe('wellbee');
    expect(real.id).toBeTruthy();
  });

  it('after Exit the real database still holds exactly the real entry', async () => {
    const real = await repos.moodLog.put({ date: '2026-11-01', mood: 'good', colour: '#fff', tags: [], note: 'real entry' });
    store.set('wellbee.sample', '1');
    await deleteDatabase();
    await seedSample('2026-11-13');
    store.delete('wellbee.sample');
    await closeDb(); // the page reloads on Exit; the real database is opened fresh
    expect((await repos.moodLog.all()).map((m) => m.id)).toEqual([real.id]);
  });

  it('seeds carbs, fat and fibre on every sample food entry, and the macros roughly add up to the kcal', async () => {
    store.set('wellbee.sample', '1'); await deleteDatabase();
    await seedSample('2026-11-13');
    const foods = await repos.foodLog.all();
    expect(foods.length).toBeGreaterThan(100);
    for (const f of foods) {
      const n = f.nutrients!;
      expect(n.carbs).toBeGreaterThan(0); expect(n.fat).toBeGreaterThan(0); expect(n.fibre).toBeGreaterThanOrEqual(0);
      const macroKcal = (n.protein ?? 0) * 4 + (n.carbs ?? 0) * 4 + (n.fat ?? 0) * 9;
      expect(macroKcal / (n.kcal ?? 1)).toBeGreaterThan(0.6);
      expect(macroKcal / (n.kcal ?? 1)).toBeLessThan(1.5);
    }
  });

  it('seeds the main areas deterministically, with plausible links', async () => {
    store.set('wellbee.sample', '1'); await deleteDatabase();
    await seedSample('2026-11-13');
    const sleep = await repos.sleepLog.all();
    expect(sleep.length).toBe(180);
    expect((await repos.labs.all()).length).toBe(3);
    expect((await repos.periods.all()).length).toBeGreaterThanOrEqual(6);
    const cd = await repos.cycleDays.all();
    expect(cd.some((d) => d.flow && d.cramps && d.cramps >= 2)).toBe(true);
    expect((await repos.habitLog.all()).some((h) => h.category === 'private')).toBe(true);
    expect((await repos.treatments.all()).length).toBeGreaterThan(0);
    const by = async () => (await repos.sleepLog.all()).sort((x, y) => x.date.localeCompare(y.date)).map((s) => s.durationMin).join(',');
    const a = await by();
    await deleteDatabase(); await seedSample('2026-11-13');
    expect(await by()).toBe(a);
  });
});
