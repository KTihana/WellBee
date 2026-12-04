import { describe, expect, it } from 'vitest';
import type { CalendarItem, Routine } from '../../lib/db/entities.ts';
import type { Occurrence } from '../../lib/calendar.ts';
import { planMove, planMoveDay, planSetDay, weekdaysAfter, weekdayOf } from './weekPlan.ts';

const routine = (id: string): Routine => ({ id, name: id, kind: 'workout', steps: [], defaultRepeat: { kind: 'none' }, createdAt: '', updatedAt: '' } as unknown as Routine);
const weekly = (id: string, routineId: string, days: number[]): CalendarItem => ({ id, title: routineId, type: 'workout', routineId, recurrence: { kind: 'weekdays', startDate: '2026-11-01', days }, createdAt: '', updatedAt: '' } as CalendarItem);
const occ = (item: CalendarItem, date: string): Occurrence => ({ key: `${item.id}@${date}`, itemId: item.id, item, series: item, date, originDate: date, status: 'pending' });
const leg = routine('leg'), full = routine('full');
const legItem = weekly('i1', 'leg', [1, 4]), fullItem = weekly('i2', 'full', [3]);
const itemOf = (id: string) => (id === 'leg' ? legItem : id === 'full' ? fullItem : undefined);

describe('weekday helpers', () => {
  it('weekdaysAfter removes, adds, sorts and de-duplicates', () => {
    expect(weekdaysAfter([4, 1], { remove: 4, add: 5 })).toEqual([1, 5]);
    expect(weekdaysAfter([1, 4], { add: 4 })).toEqual([1, 4]);
  });
  it('2026-11-16 is a Monday', () => expect(weekdayOf('2026-11-16')).toBe(1));
});

describe('changing a day', () => {
  const monday = [occ(legItem, '2026-11-16')];
  it('this week: Rest skips just that date, Full body is added as a one-off', () => {
    expect(planSetDay({ day: '2026-11-16', choice: 'rest', scope: 'week', occs: monday, itemOf }).map((o) => o.kind)).toEqual(['skip']);
    expect(planSetDay({ day: '2026-11-16', choice: full, scope: 'week', occs: monday, itemOf }).map((o) => o.kind)).toEqual(['skip', 'addOnce']);
  });
  it('every week: the weekday leaves one routine and joins the other, schedules edited in place', () => {
    const ops = planSetDay({ day: '2026-11-16', choice: full, scope: 'every', occs: monday, itemOf });
    expect(ops).toEqual([{ kind: 'days', item: legItem, days: [4] }, { kind: 'days', item: fullItem, days: [1, 3] }]);
  });
  it('every week with a routine that is not scheduled yet: starts a weekly schedule; choosing what is already there does nothing', () => {
    expect(planSetDay({ day: '2026-11-17', choice: routine('walk'), scope: 'every', occs: [], itemOf }).map((o) => o.kind)).toEqual(['addWeekly']);
    expect(planSetDay({ day: '2026-11-16', choice: leg, scope: 'every', occs: monday, itemOf })).toEqual([]);
  });
  it('a schedule that is not by weekday only changes that date even for "every week"', () => {
    const once = { ...legItem, recurrence: { kind: 'once', startDate: '2026-11-16' } } as CalendarItem;
    expect(planSetDay({ day: '2026-11-16', choice: 'rest', scope: 'every', occs: [occ(once, '2026-11-16')], itemOf }).map((o) => o.kind)).toEqual(['skip']);
  });
});

describe('moving a day', () => {
  it('this week moves the date, every week moves the weekday', () => {
    expect(planMoveDay({ occ: occ(legItem, '2026-11-16'), to: '2026-11-18', scope: 'week' })).toEqual([{ kind: 'move', occ: occ(legItem, '2026-11-16'), to: '2026-11-18' }]);
    expect(planMoveDay({ occ: occ(legItem, '2026-11-16'), to: '2026-11-18', scope: 'every' })).toEqual([{ kind: 'days', item: legItem, days: [3, 4] }]);
  });
});

describe('move one routine, or swap', () => {
  const mon = occ(legItem, '2026-11-16'), wed = occ(fullItem, '2026-11-18'), wed2 = occ(weekly('i3', 'walk', [3]), '2026-11-18');
  it('Move changes only the chosen routine: the target day keeps its own (a day can hold two)', () => {
    expect(planMove({ occ: mon, to: '2026-11-18', scope: 'week' })).toEqual([{ kind: 'move', occ: mon, to: '2026-11-18' }]);
    expect(planMove({ occ: mon, to: '2026-11-18', scope: 'every' })).toEqual([{ kind: 'days', item: legItem, days: [3, 4] }]);
  });
  it('moving one of two routines on a day leaves the other where it is', () => {
    expect(planMove({ occ: wed2, to: '2026-11-20', scope: 'week' })).toEqual([{ kind: 'move', occ: wed2, to: '2026-11-20' }]);
  });
  it('Swap sends the target day\'s routines back to this routine\'s day', () => {
    expect(planMove({ occ: mon, to: '2026-11-18', scope: 'week', swapWith: [wed, wed2] })).toEqual([
      { kind: 'move', occ: mon, to: '2026-11-18' }, { kind: 'move', occ: wed, to: '2026-11-16' }, { kind: 'move', occ: wed2, to: '2026-11-16' }]);
    expect(planMove({ occ: mon, to: '2026-11-18', scope: 'every', swapWith: [wed] })).toEqual([
      { kind: 'days', item: legItem, days: [3, 4] }, { kind: 'days', item: fullItem, days: [1] }]);
  });
});
