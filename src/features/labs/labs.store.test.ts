import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; });
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { CHECKUP_KINDS } from '../../lib/checkups.ts';
import { flagOf, labTest, seriesFor } from '../../lib/labs/tests.ts';
import { logCreate, logService } from '../../lib/log';
import { setOccurrenceStatus } from '../calendar/hooks.ts';
import { useToast } from '../../lib/log';
import { addKind, addToCalendar, doneToday, itemOf, removeCheckup, removeFromCalendar, saveCheckup } from './actions.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

describe('labs are stored and read back as a series', () => {
  it('saves results encrypted in the labs store and builds the trend', async () => {
    const f = labTest('ferritin')!;
    for (const [date, value] of [['2026-01-10', 18], ['2026-06-02', 31]] as const)
      await logCreate('labs', { date, results: [{ analyte: 'ferritin', value, unit: f.unit, refLow: f.low, refHigh: f.high, flag: flagOf(f, value) }], attachmentPhotoIds: [] });
    const reports = await logService('labs').list();
    expect(seriesFor(reports, 'ferritin').map((p) => p.value)).toEqual([18, 31]);
    expect(reports.find((r) => r.date === '2026-01-10')!.results[0].flag).toBe('normal');
  });
});

describe('check-ups: add, done today, calendar reminder', () => {
  it('adds with the default interval, done today moves next due and the calendar reminder follows', async () => {
    const dentist = CHECKUP_KINDS.find((k) => k.key === 'dentist')!;
    const c = (await addKind(dentist, '2026-11-12'))!;
    expect(c).toMatchObject({ everyMonths: 6, nextDue: '2026-11-12' });
    expect(await itemOf(c.id)).toBeUndefined();
    const item = (await addToCalendar(c, 'Thu 12 Nov', '2026-11-12'))!;
    expect(item).toMatchObject({ type: 'checkup', checkupId: c.id, recurrence: { kind: 'once', startDate: '2026-11-12' } });
    expect((await itemOf(c.id))?.id).toBe(item.id); // state from the store (survives a reload)
    await doneToday(c, '2026-11-12');
    const after = (await logService('checkups').get(c.id))!;
    expect(after).toMatchObject({ lastDate: '2026-11-12', nextDue: '2027-05-12' });
    expect((await itemOf(c.id))?.recurrence).toMatchObject({ startDate: '2027-05-12' });
    await removeFromCalendar(item.id);
    expect(await itemOf(c.id)).toBeUndefined();
  });
  it('editing recomputes next due; removing takes the reminder too', async () => {
    const c = (await addKind(CHECKUP_KINDS.find((k) => k.key === 'eye')!, '2026-11-12'))!;
    await addToCalendar(c, 'x', '2026-11-12');
    await saveCheckup(c, { title: 'Eye check', everyMonths: 12, lastDate: '2026-03-31' }, '2026-11-12');
    expect((await logService('checkups').get(c.id))!.nextDue).toBe('2027-03-31');
    expect((await itemOf(c.id))?.recurrence).toMatchObject({ startDate: '2027-03-31' });
    await removeCheckup(c);
    expect(await logService('checkups').list()).toHaveLength(0);
    expect(await itemOf(c.id)).toBeUndefined();
  });
});

describe('ticking a check-up on the Calendar', () => {
  it('marks the check-up done, moves next due and the reminder, and Undo / un-tick revert both', async () => {
    const c = (await addKind(CHECKUP_KINDS.find((k) => k.key === 'dentist')!, '2026-11-12'))!;
    const item = (await addToCalendar(c, 'x', '2026-11-12'))!;
    await setOccurrenceStatus(item.id, '2026-11-12', 'done');
    expect(await logService('checkups').get(c.id)).toMatchObject({ lastDate: '2026-11-12', nextDue: '2027-05-12' });
    const reminders = (await logService('calendarItems').list()).filter((i) => i.checkupId === c.id);
    expect(reminders.map((i) => i.recurrence.startDate).sort()).toEqual(['2026-11-12', '2027-05-12']);
    // one Undo reverts the tick and the check-up
    expect(await useToast.getState().toast!.undo!.undo()).toBe(true);
    expect((await logService('checkups').get(c.id))!.lastDate).toBeUndefined();
    expect((await logService('calendarItems').list()).filter((i) => i.checkupId === c.id)).toHaveLength(1);
    // tick again, then un-tick
    await setOccurrenceStatus(item.id, '2026-11-12', 'done');
    await setOccurrenceStatus(item.id, '2026-11-12', 'pending');
    expect((await logService('checkups').get(c.id))!.lastDate).toBeUndefined();
    expect((await logService('calendarItems').list()).filter((i) => i.checkupId === c.id)).toHaveLength(1);
  });
});
