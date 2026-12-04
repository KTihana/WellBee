import { describe, expect, it } from 'vitest';
import { avgFace, compareMonths, hasData, monthRange, periodOf, type HistDay } from './careHistory.ts';

describe('care history', () => {
  const data: Record<string, HistDay> = {
    '2026-10-03': { status: 'done', face: 'good' }, '2026-10-04': { status: 'partial' }, '2026-10-20': { status: 'done', face: 'okay', extra: true },
    '2026-11-02': { status: 'done', face: 'great' }, '2026-11-05': { status: 'none', face: 'good' },
  };
  it('averages faces to the nearest face', () => {
    expect(avgFace(['great', 'good'])).toBe('great'); expect(avgFace(['low', 'rough'])).toBe('low'); expect(avgFace([])).toBeUndefined();
  });
  it('totals a month: days done, check-ins, average face, sessions', () => {
    expect(periodOf(data, '2026-10-01', '2026-10-31')).toEqual({ routineDays: 2, checkins: 2, face: 'good', extras: 1 });
    expect(periodOf(data, '2026-11-01', '2026-11-11')).toEqual({ routineDays: 1, checkins: 2, face: 'great', extras: 0 });
  });
  it('compares only when both months have data', () => {
    const a = periodOf(data, '2026-11-01', '2026-11-11'), b = periodOf(data, '2026-10-01', '2026-10-31');
    expect(compareMonths(a, b)).not.toBeNull();
    expect(compareMonths(a, periodOf(data, '2026-09-01', '2026-09-30'))).toBeNull();
    expect(hasData(periodOf({}, '2026-11-01', '2026-11-11'))).toBe(false);
  });
  it('month ranges: the current month ends today, earlier months end on their last day', () => {
    expect(monthRange('2026-11-11', 0)).toEqual({ first: '2026-11-01', last: '2026-11-11', month: '2026-11' });
    expect(monthRange('2026-11-11', 1)).toEqual({ first: '2026-10-01', last: '2026-10-31', month: '2026-10' });
    expect(monthRange('2026-01-15', 2)).toEqual({ first: '2025-11-01', last: '2025-11-30', month: '2025-11' });
  });
});
