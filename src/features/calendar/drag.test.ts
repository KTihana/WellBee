import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document ??= { documentElement: {} }; });
import { occurrencesInRange } from '../../lib/calendar.ts';
import { importAesKey } from '../../lib/crypto/aead.ts';
import { randomBytes } from '../../lib/crypto/bytes.ts';
import { deleteDatabase } from '../../lib/db/database.ts';
import { session } from '../../lib/db/session.ts';
import { logService } from '../../lib/log';
import { isTaken, moveOccurrenceToDay } from './drag.ts';

beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });

const occsOn = async (from: string, to: string) => occurrencesInRange(await logService('calendarItems').list(), await logService('calendarCompletions').repo.byDateRange('2025-01-01', '2027-12-31'), from, to);

describe('drag & drop: move one occurrence to another day', () => {
  it('moves only that day, keeps the series, can be refused on a busy day, and moving back restores it', async () => {
    const item = (await logService('calendarItems').create({ title: 'Walk', type: 'workout', time: '18:00', recurrence: { kind: 'weekdays', startDate: '2026-11-09', days: [1, 3] } })).record;
    const mon = (await occsOn('2026-11-09', '2026-11-09'))[0];
    expect(await moveOccurrenceToDay(mon, '2026-11-09')).toBe('same');
    expect(await moveOccurrenceToDay(mon, '2026-11-11')).toBe('taken'); // Wednesday already has it
    expect(await moveOccurrenceToDay(mon, '2026-11-13')).toBe('moved'); // Friday is free
    const week = await occsOn('2026-11-09', '2026-11-15');
    expect(week.map((o) => o.date)).toEqual(['2026-11-11', '2026-11-13']);
    expect(week[1].time).toBe('18:00');
    expect((await occsOn('2026-11-16', '2026-11-16'))[0].itemId).toBe(item.id); // next Monday untouched
    const moved = week[1];
    expect(await moveOccurrenceToDay(moved, '2026-11-09')).toBe('moved'); // back home
    expect((await occsOn('2026-11-09', '2026-11-15')).map((o) => o.date)).toEqual(['2026-11-09', '2026-11-11']);
  });
  it('isTaken', () => { expect(isTaken([{ itemId: 'a' }], 'a')).toBe(true); expect(isTaken([{ itemId: 'b' }], 'a')).toBe(false); });
});
