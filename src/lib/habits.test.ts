import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from './crypto/aead.ts';
import { randomBytes } from './crypto/bytes.ts';
import { deleteDatabase, getDb } from './db/database.ts';
import type { HabitEntry } from './db/habit-entities.ts';
import { repos } from './db/repos.ts';
import { ENCRYPTED_STORES, STORE_NAMES } from './db/schema.ts';
import { session } from './db/session.ts';
import { SYNC_STORES } from './sync/tracker.ts';
import { LOG_STORES } from '../features/restart/restart.ts';
import { byDay, chipCount, defaultDraft, medicationsIn, showPregnancyNote } from './habits.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

const base = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
let n = 0;
const h = (p: Partial<HabitEntry> & Pick<HabitEntry, 'kind'>): HabitEntry => ({ ...base, id: `x${n++}`, date: '2026-11-12', time: '20:00', category: 'general', ...p });

describe('habit store', () => {
  it('is an encrypted store without a plain date index, synced, and cleared by a restart', () => {
    expect(ENCRYPTED_STORES.habitLog).toEqual({ dateIndex: false });
    expect(STORE_NAMES).toContain('habitLog');
    expect(SYNC_STORES).toContain('habitLog');
    expect(LOG_STORES).toContain('habitLog');
  });
  it('keeps every tap as its own row, only as ciphertext, and reads old data next to it', async () => {
    const a = await repos.habitLog.put({ date: '2026-11-12', time: '20:00', kind: 'cannabis', category: 'private', sub: 'vape', amount: 'usual' });
    const b = await repos.habitLog.put({ date: '2026-11-12', time: '22:10', kind: 'cannabis', category: 'private', sub: 'vape', amount: 'little' });
    expect(a.id).not.toBe(b.id);
    expect((await repos.habitLog.all()).length).toBe(2);
    const raw = await (await getDb()).get('habitLog', a.id);
    expect(Object.keys(raw).sort()).toEqual(['ct', 'id', 'iv', 'updatedAt', 'v']);
    await repos.moodLog.put({ date: '2026-11-12', mood: 'calm', colour: '#000000', tags: [] }); // older stores still work
    expect((await repos.moodLog.all()).length).toBe(1);
  });
});

describe('habit defaults', () => {
  it('starts cannabis as smoke / usual, then remembers the last choice', () => {
    expect(defaultDraft('cannabis', [])).toEqual({ kind: 'cannabis', sub: 'smoke', amount: 'usual' });
    const last = h({ kind: 'cannabis', sub: 'edible', amount: 'little', date: '2026-11-10' });
    const older = h({ kind: 'cannabis', sub: 'smoke', amount: 'lot', date: '2026-11-01' });
    expect(defaultDraft('cannabis', [older, last])).toEqual({ kind: 'cannabis', sub: 'edible', amount: 'little' });
  });
  it('defaults: one drink, coffee, ibuprofen with the last dose', () => {
    expect(defaultDraft('alcohol', [])).toEqual({ kind: 'alcohol', count: 1 });
    expect(defaultDraft('caffeine', [])).toEqual({ kind: 'caffeine', sub: 'coffee' });
    expect(defaultDraft('painkiller', [h({ kind: 'painkiller', sub: 'paracetamol', dose: '500 mg' })])).toEqual({ kind: 'painkiller', sub: 'paracetamol', dose: '500 mg' });
  });
  it('a chip counts drinks for alcohol and taps for the rest', () => {
    const l = [h({ kind: 'alcohol', count: 2 }), h({ kind: 'alcohol', count: 1 }), h({ kind: 'caffeine' }), h({ kind: 'caffeine' })];
    expect(chipCount('alcohol', l)).toBe(3);
    expect(chipCount('caffeine', l)).toBe(2);
    expect(chipCount('screens', l)).toBe(0);
  });
  it('groups history by day, newest first', () => {
    const l = [h({ kind: 'caffeine', date: '2026-11-10' }), h({ kind: 'caffeine', date: '2026-11-12' }), h({ kind: 'caffeine', date: '2026-10-01' })];
    expect(byDay(l, 14, '2026-11-13').map((d) => d.date)).toEqual(['2026-11-12', '2026-11-10']);
  });
  it('pregnancy line only for cannabis and alcohol, only when trying or pregnant', () => {
    expect(showPregnancyNote('cannabis', 'trying')).toBe(true);
    expect(showPregnancyNote('alcohol', 'pregnant')).toBe(true);
    expect(showPregnancyNote('alcohol', 'off')).toBe(false);
    expect(showPregnancyNote('caffeine', 'pregnant')).toBe(false);
  });
});

describe('doctor report medications', () => {
  it('lists only OTC habits, grouped by medicine; private ones never appear', () => {
    const l = [h({ kind: 'painkiller', category: 'otc', sub: 'ibuprofen', dose: '400 mg', date: '2026-11-01' }), h({ kind: 'painkiller', category: 'otc', sub: 'ibuprofen', dose: '200 mg', date: '2026-11-05' }),
      h({ kind: 'cannabis', category: 'private' }), h({ kind: 'alcohol', category: 'private' })];
    expect(medicationsIn(l, '2026-10-13', '2026-11-13')).toEqual([{ sub: 'ibuprofen', times: 2, lastDate: '2026-11-05', dose: '200 mg' }]);
  });
});
