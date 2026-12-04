import { beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory log stores shared across module reloads (= app restarts / a second device writing the same records).
const db: Record<string, Map<string, Record<string, unknown>>> = { routines: new Map(), calendarItems: new Map() };
const tombstones = new Set<string>();
vi.mock('../../lib/log', () => ({
  onLogChange: () => () => undefined,
  logService: (name: string) => ({
    list: async () => [...db[name].values()],
    update: async (id: string, patch: object) => { db[name].set(id, { ...db[name].get(id), ...patch }); },
    seed: async (rec: { id: string }) => { if (db[name].has(rec.id) || tombstones.has(rec.id)) return null; db[name].set(rec.id, rec); return rec; },
  }),
}));
vi.stubGlobal('document', { documentElement: {} }); // i18n sets <html lang>; there is no DOM in this test env
vi.mock('../../lib/sync/engine.ts', () => ({ waitForFirstSync: async () => undefined }));

beforeEach(() => { db.routines.clear(); db.calendarItems.clear(); tombstones.clear(); vi.resetModules(); });

const run = async () => { const { seedFitness } = await import('./seed.ts'); await seedFitness({ dna: null, pregnant: false }); };

describe('seedFitness', () => {
  it('seeding twice (even across a restart) leaves the same routines', async () => {
    await run();
    const first = [...db.routines.keys()].sort();
    expect(first.length).toBeGreaterThanOrEqual(4);
    expect(first.every((k) => k.startsWith('starter-'))).toBe(true);
    await run();
    expect([...db.routines.keys()].sort()).toEqual(first);
  });
  it('a starter deleted on another device stays gone', async () => {
    await run();
    db.routines.delete('starter-leg'); tombstones.add('starter-leg');
    db.routines.set('own', { id: 'own', kind: 'workout', name: 'Mine', steps: [], source: 'user' });
    await run();
    expect(db.routines.has('starter-leg')).toBe(false);
  });
});
