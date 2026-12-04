import { describe, expect, it } from 'vitest';
import { guessType, monthEnd, monthStart, occurrencesInRange, overrideDiff, rescheduleRow, rowForOccurrence, weekStart } from './calendar.ts';
import type { CalendarCompletion, CalendarItem } from './db/entities.ts';

const base = { createdAt: '', updatedAt: '' };
const item = (o: Partial<CalendarItem> & Pick<CalendarItem, 'id' | 'recurrence'>): CalendarItem => ({ title: o.id, type: 'custom', ...base, ...o });
const comp = (o: Partial<CalendarCompletion> & Pick<CalendarCompletion, 'itemId' | 'date' | 'status'>): CalendarCompletion => ({ id: `c${o.itemId}${o.date}`, ...base, ...o });

describe('occurrencesInRange', () => {
  const run = item({ id: 'run', type: 'workout', time: '07:00', recurrence: { kind: 'weekdays', startDate: '2026-11-01', days: [1, 3, 5] } });
  it('expands a weekly item and sorts all-day first', () => {
    const note = item({ id: 'note', recurrence: { kind: 'once', startDate: '2026-11-09' } });
    const o = occurrencesInRange([run, note], [], '2026-11-09', '2026-11-11');
    expect(o.map((x) => x.key)).toEqual(['note@2026-11-09', 'run@2026-11-09', 'run@2026-11-11']);
    expect(o.every((x) => x.status === 'pending')).toBe(true);
  });
  it('applies done/skipped completions and ignores deleted ones', () => {
    const o = occurrencesInRange([run], [comp({ itemId: 'run', date: '2026-11-09', status: 'done' }), comp({ itemId: 'run', date: '2026-11-11', status: 'skipped' }), { ...comp({ itemId: 'run', date: '2026-11-13', status: 'done' }), deletedAt: 'x' }], '2026-11-09', '2026-11-13');
    expect(o.map((x) => x.status)).toEqual(['done', 'skipped', 'pending']);
  });
  it('skips archived and deleted items', () => {
    expect(occurrencesInRange([{ ...run, archived: true }, { ...run, id: 'b', deletedAt: 'x' }], [], '2026-11-01', '2026-11-30')).toEqual([]);
  });
  it('moved occurrences show on the new day only, even from outside the range', () => {
    const c = comp({ itemId: 'run', date: '2026-11-09', status: 'moved', movedTo: '2026-11-10' });
    expect(occurrencesInRange([run], [c], '2026-11-09', '2026-11-09')).toEqual([]);
    const o = occurrencesInRange([run], [c], '2026-11-10', '2026-11-10');
    expect(o).toHaveLength(1);
    expect(o[0].movedFrom).toBe('2026-11-09');
  });
  it('every X days with end date', () => {
    const it2 = item({ id: 'mask', recurrence: { kind: 'everyNDays', startDate: '2026-11-01', interval: 3, endDate: '2026-11-10' } });
    expect(occurrencesInRange([it2], [], '2026-11-02', '2026-11-30').map((o) => o.date)).toEqual(['2026-11-04', '2026-11-07', '2026-11-10']);
  });
  it('uses legacy status of one-off items', () => {
    const one = item({ id: 'o', status: 'done', recurrence: { kind: 'once', startDate: '2026-11-09' } });
    expect(occurrencesInRange([one], [], '2026-11-09', '2026-11-09')[0].status).toBe('done');
  });
});

describe('per-day changes (move / skip / only this day)', () => {
  const run = item({ id: 'run', title: 'Run', time: '07:00', recurrence: { kind: 'weekdays', startDate: '2026-11-01', days: [1, 3, 5] } }); // Mon Wed Fri
  const week = (rows: CalendarCompletion[], it = run) => occurrencesInRange([it], rows, '2026-11-09', '2026-11-15');
  it('move to another day: the day leaves its slot and appears once on the new day', () => {
    const o = week([comp({ itemId: 'run', date: '2026-11-09', status: 'moved', movedTo: '2026-11-10' })]);
    expect(o.map((x) => x.date)).toEqual(['2026-11-10', '2026-11-11', '2026-11-13']);
    expect(o[0]).toMatchObject({ movedFrom: '2026-11-09', originDate: '2026-11-09', status: 'pending' });
  });
  it('move then undo (row removed) restores the original day', () => {
    expect(week([]).map((x) => x.date)).toEqual(['2026-11-09', '2026-11-11', '2026-11-13']);
  });
  it('a move into the range from a day after it still shows', () => {
    const o = occurrencesInRange([run], [comp({ itemId: 'run', date: '2026-11-16', status: 'moved', movedTo: '2026-11-14' })], '2026-11-14', '2026-11-14');
    expect(o.map((x) => x.date)).toEqual(['2026-11-14']);
  });
  it('never duplicates a day the series already has', () => {
    const daily = item({ id: 'd', recurrence: { kind: 'everyNDays', startDate: '2026-11-01', interval: 1 } });
    const o = occurrencesInRange([daily], [comp({ itemId: 'd', date: '2026-11-09', status: 'moved', movedTo: '2026-11-10' })], '2026-11-09', '2026-11-11');
    expect(o.map((x) => x.date)).toEqual(['2026-11-10', '2026-11-11']);
  });
  it('skip affects only that day', () => {
    const o = week([comp({ itemId: 'run', date: '2026-11-11', status: 'skipped' })]);
    expect(o.map((x) => x.status)).toEqual(['pending', 'skipped', 'pending']);
  });
  it('a moved day keeps its own done state', () => {
    const o = week([comp({ itemId: 'run', date: '2026-11-09', status: 'moved', movedTo: '2026-11-10', movedStatus: 'done' })]);
    expect(o[0]).toMatchObject({ date: '2026-11-10', status: 'done' });
  });
  it('only this day: time and title change one occurrence, not the series', () => {
    const o = week([comp({ itemId: 'run', date: '2026-11-09', status: 'moved', movedTo: '2026-11-09', override: { time: '08:30', title: 'Long run' } })]);
    expect(o.map((x) => [x.date, x.time, x.item.title])).toEqual([['2026-11-09', '08:30', 'Long run'], ['2026-11-11', '07:00', 'Run'], ['2026-11-13', '07:00', 'Run']]);
    expect(o[0].overridden).toBe(true);
  });
  it('all days: editing the item changes every occurrence; an override on one day stays', () => {
    const o = week([comp({ itemId: 'run', date: '2026-11-09', status: 'moved', movedTo: '2026-11-09', override: { time: '08:30' } })], { ...run, time: '06:00' });
    expect(o.map((x) => x.time)).toEqual(['08:30', '06:00', '06:00']);
  });
  it('a series end date is unaffected: days after it stay gone, a moved last day still shows', () => {
    const ended = { ...run, recurrence: { kind: 'weekdays', startDate: '2026-11-01', days: [1, 3, 5], endDate: '2026-11-20' } } as CalendarItem;
    const all = occurrencesInRange([ended], [comp({ itemId: 'run', date: '2026-11-20', status: 'moved', movedTo: '2026-11-22' })], '2026-11-16', '2026-11-30');
    expect(all.map((x) => x.date)).toEqual(['2026-11-16', '2026-11-18', '2026-11-22']);
  });
  it('rowForOccurrence follows moves; rescheduleRow / overrideDiff build the minimal row', () => {
    const moved = comp({ itemId: 'run', date: '2026-11-09', status: 'moved', movedTo: '2026-11-10' });
    expect(rowForOccurrence([moved], 'run', '2026-11-10')).toBe(moved);
    expect(rowForOccurrence([moved], 'run', '2026-11-09')).toBeUndefined();
    expect(overrideDiff(run, { title: 'Run', time: '08:00' })).toEqual({ time: '08:00' });
    expect(rescheduleRow('2026-11-09', undefined, '2026-11-09', {})).toBeNull();
    expect(rescheduleRow('2026-11-09', undefined, '2026-11-10', {})).toMatchObject({ status: 'moved', movedTo: '2026-11-10' });
    const done = comp({ itemId: 'run', date: '2026-11-09', status: 'done' });
    expect(rescheduleRow('2026-11-09', done, '2026-11-09', {})).toEqual({ date: '2026-11-09', status: 'done' }); // moved back: done state kept
    expect(rescheduleRow('2026-11-09', done, '2026-11-12', {})).toMatchObject({ status: 'moved', movedStatus: 'done' });
  });
});

describe('range helpers', () => {
  it('week and month boundaries', () => {
    expect(weekStart('2026-11-15')).toBe('2026-11-09');
    expect(weekStart('2026-11-09')).toBe('2026-11-09');
    expect(monthStart('2026-11-20')).toBe('2026-11-01');
    expect(monthEnd('2026-12-05')).toBe('2026-12-31');
    expect(monthEnd('2026-02-05')).toBe('2026-02-28');
  });
});

describe('guessType', () => {
  it('infers the kind from the title', () => {
    expect(guessType('Morning run')).toBe('workout');
    expect(guessType('Retinol night')).toBe('skincare');
    expect(guessType('Vitamin D3')).toBe('supplement');
    expect(guessType('Dentist')).toBe('checkup');
    expect(guessType('Call mum')).toBe('custom');
    expect(guessType('')).toBe('custom');
  });
});
