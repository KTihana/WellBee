import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase, getDb } from '../../lib/db/database.ts';
import type { Entity } from '../../lib/db/entities.ts';
import { repos } from '../../lib/db/repos.ts';
import { session } from '../../lib/db/session.ts';
import type { Repo } from '../../lib/db/repo.ts';
import { LogService } from '../../lib/log/service.ts';
import { stopSync } from '../../lib/sync/engine.ts';
import { resetTrackerCache } from '../../lib/sync/tracker.ts';
import { editPatch, reorderRows, rowsOf, routineFromRows } from './exerciseRows.ts';

const g = globalThis as unknown as Record<string, unknown>;
const routinesSvc = () => new LogService(repos.routines as unknown as Repo<Entity>);

beforeAll(() => {
  if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, 'crypto', { value: webcrypto });
  g.window = { addEventListener() {}, removeEventListener() {} };
  g.document = { visibilityState: 'hidden', addEventListener() {}, removeEventListener() {}, documentElement: {} };
  g.location = { origin: 'https://x', hostname: 'x', port: '', protocol: 'https:', hash: '' };
});
beforeEach(async () => {
  stopSync();
  await deleteDatabase(); resetTrackerCache();
  session.unlock(await importAesKey(randomBytes(32)));
  await getDb();
});

describe('editing a ready-made routine inline', () => {
  it('survives seeding again, reorder and rename included', async () => {
    const { seedFitness } = await import('./seed.ts');
    await seedFitness({ have: null, place: 'home', dna: null, pregnant: false });
    const start = (await repos.routines.all()).find((r) => r.id.startsWith('starter-') && r.steps.length > 2)!;
    const id = start.id;
    expect(start).toBeTruthy();
    const rows = rowsOf(start!);
    expect(rows.length).toBeGreaterThan(2);
    const next = reorderRows(rows, [...rows.map((r) => r.id)].reverse()).slice(1); // reversed, first one dropped
    await routinesSvc().update(id, editPatch(start!, { name: 'My full body', ...routineFromRows(next) }) as never);
    const edited = await repos.routines.get(id);
    expect(edited).toMatchObject({ name: 'My full body', edited: true });

    await seedFitness({ have: null, place: 'home', dna: null, pregnant: false });
    expect(await routinesSvc().seed({ id, name: 'Full body', steps: [] } as never)).toBeNull();
    const after = await repos.routines.get(id);
    expect(after?.name).toBe('My full body');
    expect(after?.steps.map((s) => s.id)).toEqual(next.map((r) => r.id));
  });
});
