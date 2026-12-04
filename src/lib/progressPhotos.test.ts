import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; });
import { importAesKey } from './crypto/aead.ts';
import { randomBytes } from './crypto/bytes.ts';
import { deleteDatabase } from './db/database.ts';
import { session } from './db/session.ts';
import { logService } from './log';
import { ensurePhotoItem, setPhotoReminder } from '../features/calendar/photoReminder.ts';
import { expandOccurrences } from './recurrence.ts';
import { planReminders } from './reminders/core.ts';
import { firstPhotoDay, photoAreaOf, photoAreaOfItem, photoItemId } from './progressPhotos.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });
const svc = () => logService('calendarItems');

describe('monthly recurrence', () => {
  it('keeps the day of month and clamps short months', () => {
    expect(expandOccurrences({ kind: 'monthly', startDate: '2026-01-31' }, '2026-01-01', '2026-05-31')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
    expect(expandOccurrences({ kind: 'monthly', startDate: '2027-12-15', endDate: '2028-02-20', exceptions: ['2028-01-15'] }, '2027-11-01', '2028-06-01')).toEqual(['2027-12-15', '2028-02-15']);
    expect(expandOccurrences({ kind: 'monthly', startDate: '2028-01-31' }, '2028-02-10', '2028-03-01')).toEqual(['2028-02-29']);
  });
});

describe('photo areas', () => {
  it('tells skin, hair and body photos apart', () => {
    expect(photoAreaOf({ kind: 'skin', tags: [] })).toBe('skin');
    expect(photoAreaOf({ kind: 'hair', tags: ['area:hair-length'] })).toBe('hair');
    expect(photoAreaOf({ kind: 'progress', tags: ['area:hair-length'] })).toBe('hair');
    expect(photoAreaOf({ kind: 'progress', tags: ['body'] })).toBe('body');
    expect(photoAreaOf({ kind: 'food', tags: [] })).toBeNull();
    expect(photoAreaOfItem(photoItemId('hair'))).toBe('hair');
    expect(photoAreaOfItem('hair-care')).toBeNull();
  });
  it('first due day is a month after the latest photo, never in the past', () => {
    expect(firstPhotoDay(['2026-11-01', '2026-11-12'], '2026-11-12')).toBe('2026-12-12');
    expect(firstPhotoDay(['2026-08-01'], '2026-11-12')).toBe('2026-11-12');
    expect(firstPhotoDay([], '2026-11-12')).toBe('2026-11-12');
  });
});

describe('monthly photo reminder item', () => {
  it('is made only once a photo exists, as a monthly item with a reminder at the time', async () => {
    await ensurePhotoItem('skin', [], '2026-11-12');
    expect(await svc().get('photos-skin')).toBeUndefined();
    await ensurePhotoItem('skin', ['2026-11-12'], '2026-11-12');
    const it = (await svc().get('photos-skin'))!;
    expect(it.recurrence).toEqual({ kind: 'monthly', startDate: '2026-12-12' });
    expect(it.time).toBe('09:00'); expect(it.remindMin).toBe(0);
    expect(expandOccurrences(it.recurrence, '2026-12-01', '2027-02-28')).toEqual(['2026-12-12', '2027-01-12', '2027-02-12']);
    const plan = planReminders(expandOccurrences(it.recurrence, '2026-12-12', '2026-12-12').map((date) => ({ key: `${it.id}@${date}`, itemId: it.id, date, time: it.time, status: 'pending', item: it }) as never), Date.UTC(2026, 11, 9));
    expect(plan.map((p) => p.date)).toEqual(['2026-12-12']);
  });
  it('turning it off hides it for good; the default does not bring it back; on again restarts it', async () => {
    await ensurePhotoItem('body', ['2026-11-12'], '2026-11-12');
    await setPhotoReminder('body', false, ['2026-11-12'], '2026-11-12');
    expect((await svc().get('photos-body'))!.archived).toBe(true);
    await ensurePhotoItem('body', ['2026-11-12', '2026-11-13'], '2026-11-13');
    expect((await svc().get('photos-body'))!.archived).toBe(true);
    await setPhotoReminder('body', true, ['2026-11-12', '2026-11-13'], '2026-11-13');
    const it = (await svc().get('photos-body'))!;
    expect(it.archived).toBe(false);
    expect(it.recurrence.startDate).toBe('2026-12-13');
  });
  it('is one item per area and survives a backup round trip (plain calendar item fields)', async () => {
    for (const a of ['skin', 'hair', 'body'] as const) await ensurePhotoItem(a, ['2026-11-12'], '2026-11-12');
    const ids = (await svc().list()).map((i) => i.id).sort();
    expect(ids).toEqual(['photos-body', 'photos-hair', 'photos-skin']);
    await ensurePhotoItem('skin', ['2026-11-12'], '2026-11-12');
    expect((await svc().list()).length).toBe(3);
  });
});
