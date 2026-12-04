import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { LogService } from '../log/service.ts';
import { buildChanges, diffFields, fieldHistory, listChanges, TRACKED } from './changes.ts';
import { deleteDatabase } from './database.ts';
import { repos } from './repos.ts';
import { session } from './session.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

describe('diffFields', () => {
  it('lists changed fields only and ignores bookkeeping', () => {
    const d = diffFields({ id: 'a', name: 'X', dose: 1, updatedAt: '1' }, { id: 'a', name: 'X', dose: 2, updatedAt: '2', history: [] }, {});
    expect(d).toEqual([{ field: 'dose', from: 1, to: 2 }]);
  });
  it('a new record logs every set field as a first value', () => {
    expect(diffFields(undefined, { id: 'a', name: 'X' }, {})).toEqual([{ field: 'name', from: undefined, to: 'X' }]);
  });
  it('flags removal and restore', () => {
    expect(diffFields({ id: 'a' }, { id: 'a', deletedAt: 'x' }, {})).toEqual([{ field: '$deleted', from: false, to: true }]);
    expect(diffFields({ id: 'a', deletedAt: 'x' }, { id: 'a' }, {})).toEqual([{ field: '$deleted', from: true, to: false }]);
  });
  it('limits to listed fields; routine filter only matches routine rows', () => {
    expect(buildChanges('skinLog', undefined, { id: 'swap:2026-11-01', kind: 'swap', ids: ['a'] }, '2026-11-01T10:00:00.000Z', TRACKED.skinLog)).toEqual([]);
    expect(buildChanges('skinLog', undefined, { id: 'routine:am', kind: 'routine', when: 'am', ids: ['a'] }, '2026-11-01T10:00:00.000Z', TRACKED.skinLog).map((c) => c.field)).toEqual(['ids', 'when']);
  });
});

describe('dated history of current-state records', () => {
  it('same-day weight keeps every reading with its time', async () => {
    const svc = new LogService(repos.bodyLog);
    const { record } = await svc.create({ date: '2026-11-10', source: 'manual', weightKg: 60.2 });
    await svc.update(record.id, { weightKg: 60.8 });
    await svc.update(record.id, { weightKg: 60.5 });
    const h = await fieldHistory('bodyLog', record.id, 'weightKg');
    expect(h.map((x) => x.value)).toEqual([60.2, 60.8, 60.5]);
    expect((await listChanges('bodyLog', record.id))[0].label).toBe('2026-11-10');
  });
  it('a medicine: dose change and stop are dated', async () => {
    const t = await repos.treatments.put({ name: 'Iron', kind: 'medication', dose: '10 mg', startedOn: '2026-10-01' });
    await repos.treatments.put({ ...t, dose: '20 mg' });
    await repos.treatments.put({ ...(await repos.treatments.get(t.id))!, endedOn: '2026-11-05' });
    const ch = await listChanges('treatments', t.id);
    expect(ch.filter((c) => c.field === 'dose').map((c) => [c.from, c.to])).toEqual([[undefined, '10 mg'], ['10 mg', '20 mg']]);
    expect(ch.find((c) => c.field === 'endedOn')).toMatchObject({ to: '2026-11-05', label: 'Iron' });
    expect(ch.every((c) => /^\d{4}-\d\d-\d\d$/.test(c.day))).toBe(true);
  });
  it('profile weight, supplement stop, goals, check-up result and a direct routine put are logged; other skin rows are not', async () => {
    await repos.profile.setMain({ goals: [], weightKg: 61 } as never);
    await repos.profile.setMain({ goals: [], weightKg: 59 } as never);
    expect((await fieldHistory('profile', 'main', 'weightKg')).map((x) => x.value)).toEqual([61, 59]);
    const s = await repos.supplements.put({ name: 'D3', dose: 1000, doseUnit: 'IU' } as never);
    await repos.supplements.put({ ...s, stoppedOn: '2026-11-09' });
    expect((await listChanges('supplements', s.id)).some((c) => c.field === 'stoppedOn')).toBe(true);
    const c = await repos.checkups.put({ title: 'Dentist', lastDate: '2026-05-01', result: 'ok' });
    await repos.checkups.put({ ...c, lastDate: '2026-11-01', result: 'one filling' });
    expect((await fieldHistory('checkups', c.id, 'result')).map((x) => x.value)).toEqual(['ok', 'one filling']);
    await repos.skinLog.put({ id: 'routine:am', kind: 'routine', when: 'am', ids: ['a'], removed: [] });
    await repos.skinLog.put({ id: 'routine:am', kind: 'routine', when: 'am', ids: ['a', 'b'], removed: [] });
    await repos.skinLog.put({ id: 'check:2026-11-01', kind: 'check', date: '2026-11-01' });
    expect((await fieldHistory('skinLog', 'routine:am', 'ids')).map((x) => x.value)).toEqual([['a'], ['a', 'b']]);
    expect(await listChanges('skinLog', 'check:2026-11-01')).toEqual([]);
  });
  it('removal (soft and hard) is logged once; nothing is pruned', async () => {
    const svc = new LogService(repos.treatments);
    const { record } = await svc.create({ name: 'Cream', kind: 'medication' });
    await svc.remove(record.id);
    expect((await listChanges('treatments', record.id)).filter((c) => c.field === '$deleted')).toHaveLength(1);
    await repos.treatments.remove(record.id); // the purge after the undo window
    expect((await listChanges('treatments', record.id)).filter((c) => c.field === '$deleted')).toHaveLength(1);
  });
  it('no cap on edit history', async () => {
    const svc = new LogService(repos.waterLog);
    const { record } = await svc.create({ date: '2026-11-08', ml: 1 });
    for (let i = 2; i <= 30; i++) await svc.update(record.id, { ml: i });
    expect(await svc.history(record.id)).toHaveLength(29);
  });
});
