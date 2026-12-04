import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { repos } from '../../lib/db/repos.ts';
import { LogService } from '../../lib/log/service.ts';
import { MOOD_SCALE, isLowMood, moodColour } from './scales.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

describe('check-in entries', () => {
  it('stores a one-tap sleep entry (date + quality only) and lists it for that day', async () => {
    const svc = new LogService(repos.sleepLog);
    await svc.create({ date: '2026-11-09', quality: 4 });
    expect((await svc.list('2026-11-09')).map((s) => s.quality)).toEqual([4]);
    expect(await svc.list('2026-11-08')).toEqual([]);
  });
  it('stores a mood with its snapshotted colour; changing it keeps one entry; undo of a create removes it', async () => {
    const svc = new LogService(repos.moodLog);
    const { record, undo } = await svc.create({ date: '2026-11-09', time: '20:00', mood: 'low', colour: moodColour('low'), tags: [] });
    expect(isLowMood(record.mood)).toBe(true);
    await svc.update(record.id, { mood: 'good', colour: moodColour('good') });
    const rows = await svc.list('2026-11-09');
    expect(rows).toHaveLength(1);
    expect(rows[0].colour).toBe(MOOD_SCALE.find((m) => m.key === 'good')!.colour);
    await undo.undo();
    expect(await svc.list('2026-11-09')).toHaveLength(0);
  });
  it('stores a dream with the lucid flag', async () => {
    const svc = new LogService(repos.dreams);
    await svc.create({ date: '2026-11-09', text: 'Flying over the sea', lucid: true, tags: [] });
    const [d] = await svc.list('2026-11-09');
    expect(d.lucid).toBe(true);
  });
});
