import { describe, expect, it } from 'vitest';
import type { RecurrenceRule } from './db/entities.ts';
import { addDays, expandOccurrences, isoWeekday, parseDate, spreadWeekdays, resizeWeekdays } from './recurrence.ts';

// 2026-11-09 is a Monday.
describe('recurrence', () => {
  it('computes ISO weekdays', () => {
    expect(isoWeekday(parseDate('2026-11-09'))).toBe(1);
    expect(isoWeekday(parseDate('2026-11-15'))).toBe(7);
    expect(isoWeekday(parseDate('1970-01-01'))).toBe(4);
  });

  it('once', () => {
    const r: RecurrenceRule = { kind: 'once', startDate: '2026-11-10' };
    expect(expandOccurrences(r, '2026-11-01', '2026-11-30')).toEqual(['2026-11-10']);
    expect(expandOccurrences(r, '2026-11-11', '2026-11-30')).toEqual([]);
  });

  it('specific weekdays (Mon, Wed, Fri)', () => {
    const r: RecurrenceRule = { kind: 'weekdays', startDate: '2026-11-01', days: [1, 3, 5] };
    expect(expandOccurrences(r, '2026-11-09', '2026-11-15')).toEqual(['2026-11-09', '2026-11-11', '2026-11-13']);
  });

  it('respects startDate, endDate and exceptions', () => {
    const r: RecurrenceRule = { kind: 'weekdays', startDate: '2026-11-11', endDate: '2026-11-20', days: [1, 3, 5], exceptions: ['2026-11-13'] };
    expect(expandOccurrences(r, '2026-11-01', '2026-12-31')).toEqual(['2026-11-11', '2026-11-16', '2026-11-18', '2026-11-20']);
  });

  it('every X days anchors at startDate, also for windows starting later', () => {
    const r: RecurrenceRule = { kind: 'everyNDays', startDate: '2026-11-01', interval: 3 };
    expect(expandOccurrences(r, '2026-11-01', '2026-11-10')).toEqual(['2026-11-01', '2026-11-04', '2026-11-07', '2026-11-10']);
    expect(expandOccurrences(r, '2026-11-05', '2026-11-14')).toEqual(['2026-11-07', '2026-11-10', '2026-11-13']);
  });

  it('every X days is stable across the DST change (2026-10-25 in Europe)', () => {
    const r: RecurrenceRule = { kind: 'everyNDays', startDate: '2026-10-20', interval: 2 };
    expect(expandOccurrences(r, '2026-10-20', '2026-10-30')).toEqual(['2026-10-20', '2026-10-22', '2026-10-24', '2026-10-26', '2026-10-28', '2026-10-30']);
  });

  it('N per week spreads evenly and yields exactly N each full week', () => {
    expect(spreadWeekdays(3)).toEqual([2, 4, 6]);
    expect(spreadWeekdays(1)).toEqual([4]);
    expect(spreadWeekdays(7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const n of [1, 2, 3, 4, 5, 6, 7]) {
      const r: RecurrenceRule = { kind: 'perWeek', startDate: '2026-11-01', count: n };
      expect(expandOccurrences(r, '2026-11-09', '2026-11-15')).toHaveLength(n);
      expect(expandOccurrences(r, '2026-11-16', '2026-11-22')).toHaveLength(n);
    }
  });

  it('crosses month and year boundaries, leap day, and empty/inverted ranges', () => {
    const r: RecurrenceRule = { kind: 'everyNDays', startDate: '2027-12-30', interval: 1 };
    expect(expandOccurrences(r, '2027-12-30', '2028-01-02')).toEqual(['2027-12-30', '2027-12-31', '2028-01-01', '2028-01-02']);
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(expandOccurrences(r, '2028-01-02', '2028-01-01')).toEqual([]);
  });

  it('every day (everyNDays, interval 1) hits each day, honours start, end and exceptions', () => {
    const r: RecurrenceRule = { kind: 'everyNDays', startDate: '2026-11-10', interval: 1, endDate: '2026-11-14', exceptions: ['2026-11-12'] };
    expect(expandOccurrences(r, '2026-11-01', '2026-11-30')).toEqual(['2026-11-10', '2026-11-11', '2026-11-13', '2026-11-14']);
    expect(expandOccurrences({ kind: 'everyNDays', startDate: '2026-11-01', interval: 1 }, '2026-11-09', '2026-11-11')).toEqual(['2026-11-09', '2026-11-10', '2026-11-11']);
    expect(expandOccurrences({ kind: 'weekdays', startDate: '2026-11-01', days: [1, 2, 3, 4, 5, 6, 7] }, '2026-11-09', '2026-11-11')).toHaveLength(3);
  });
});

describe('resizeWeekdays (N times a week)', () => {
  it('starts from an even spread', () => { expect(resizeWeekdays([], 3)).toEqual([2, 4, 6]); });
  it('grows keeping the picks and spreading the new day', () => {
    expect(resizeWeekdays([1], 2)).toEqual([1, 4]);
    expect(resizeWeekdays([2, 4], 3)).toEqual([2, 4, 6]);
  });
  it('shrinks by dropping the day crowded by neighbours', () => {
    expect(resizeWeekdays([1, 2, 5], 2)).toEqual([1, 5]);
    expect(resizeWeekdays([1, 3, 5, 7], 3)).toHaveLength(3);
  });
  it('clamps to 1..7', () => { expect(resizeWeekdays([3], 0)).toEqual([3]); expect(resizeWeekdays([3], 9)).toHaveLength(7); });
});
