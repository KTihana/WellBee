import { describe, expect, it } from 'vitest';
import type { CalendarItem, Routine } from './db/entities.ts';
import { activeItemFor, isDaily, itemFromRoutine, legacyRoutineFor, repeatText, repeatToRule, ruleToRepeat, takeOffPatch } from './routines.ts';
import { occurrencesInRange } from './calendar.ts';

const base = { createdAt: '', updatedAt: '' };
const routine: Routine = { id: 'r1', kind: 'skincare', name: 'Evening wind-down', steps: [], defaultTime: '21:00', defaultDurationMin: 15, defaultRepeat: { kind: 'weekdays', days: [5, 1, 3] }, ...base };
const item = (o: Partial<CalendarItem>): CalendarItem => ({ id: 'i1', title: 'x', type: 'custom', recurrence: { kind: 'once', startDate: '2026-11-09' }, ...base, ...o });

describe('routines', () => {
  it('turns a routine into a scheduled item that expands on the right days', () => {
    const data = itemFromRoutine(routine, '2026-11-09');
    expect(data).toMatchObject({ title: 'Evening wind-down', type: 'skincare', routineId: 'r1', time: '21:00', durationMin: 15 });
    const occ = occurrencesInRange([{ ...data, id: 'i', ...base }], [], '2026-11-09', '2026-11-15');
    expect(occ.map((o) => o.date)).toEqual(['2026-11-09', '2026-11-11', '2026-11-13']);
  });
  it('a routine without repeat goes on the calendar once', () => {
    expect(repeatToRule(undefined, '2026-11-09')).toEqual({ kind: 'once', startDate: '2026-11-09' });
    expect(repeatToRule({ kind: 'weekdays', days: [] }, '2026-11-09').kind).toBe('once');
    expect(ruleToRepeat({ kind: 'everyNDays', startDate: 'x', interval: 3 })).toEqual({ kind: 'everyNDays', interval: 3 });
  });
  it('finds the active schedule and ignores ended, archived and deleted ones', () => {
    const today = '2026-11-09';
    const live = item({ id: 'a', routineId: 'r1', recurrence: { kind: 'weekdays', startDate: '2026-11-01', days: [1] } });
    const ended = item({ id: 'b', routineId: 'r1', recurrence: { kind: 'weekdays', startDate: '2026-10-01', days: [1], endDate: '2026-11-08' } });
    expect(activeItemFor([ended, live], 'r1', today)?.id).toBe('a');
    expect(activeItemFor([ended, { ...live, archived: true }, { ...live, deletedAt: 'x' }], 'r1', today)).toBeUndefined();
    expect(activeItemFor([live], 'other', today)).toBeUndefined();
  });
  it('take off ends the schedule yesterday and keeps history; never-started schedules are removed', () => {
    const today = '2026-11-09';
    const live = item({ routineId: 'r1', recurrence: { kind: 'weekdays', startDate: '2026-11-01', days: [1, 3] } });
    const patch = takeOffPatch(live, today)!;
    expect(patch.recurrence).toMatchObject({ endDate: '2026-11-08' });
    const hist = occurrencesInRange([{ ...live, ...patch } as CalendarItem], [], '2026-11-01', '2026-11-30');
    expect(hist.map((o) => o.date)).toEqual(['2026-11-02', '2026-11-04']);
    expect(takeOffPatch(item({ recurrence: { kind: 'weekdays', startDate: today, days: [1] } }), today)).toBeNull();
  });
  it('migrates only unlinked custom items', () => {
    const old = item({ type: 'custom', title: 'Stretch', time: '07:00', recurrence: { kind: 'everyNDays', startDate: '2026-11-01', interval: 2 } });
    expect(legacyRoutineFor(old)).toMatchObject({ kind: 'custom', name: 'Stretch', defaultTime: '07:00', defaultRepeat: { kind: 'everyNDays', interval: 2 } });
    expect(legacyRoutineFor({ ...old, routineId: 'r' })).toBeNull();
    expect(legacyRoutineFor({ ...old, type: 'workout' })).toBeNull();
    expect(legacyRoutineFor({ ...old, recurrence: { kind: 'once', startDate: '2026-11-09' } })).toBeNull();
  });
  it('daily is everyNDays with interval 1 (or all seven weekdays); old rules stay valid', () => {
    expect(isDaily({ kind: 'everyNDays', interval: 1 })).toBe(true);
    expect(isDaily({ kind: 'everyNDays', interval: 2 })).toBe(false);
    expect(isDaily({ kind: 'weekdays', days: [1, 2, 3, 4, 5, 6, 7] })).toBe(true);
    expect(isDaily({ kind: 'weekdays', days: [1, 2, 3] })).toBe(false);
    expect(isDaily({ kind: 'none' })).toBe(false);
    expect(isDaily(undefined)).toBe(false);
    expect(repeatToRule({ kind: 'everyNDays', interval: 1 }, '2026-11-09')).toEqual({ kind: 'everyNDays', startDate: '2026-11-09', interval: 1 });
  });
  it('summarises repeats', () => {
    const wd = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    expect(repeatText({ kind: 'weekdays', days: [5, 1, 3] }, wd, (n) => `Every ${n} days`, 'Once')).toBe('Mon, Wed, Fri');
    expect(repeatText({ kind: 'everyNDays', interval: 3 }, wd, (n) => `Every ${n} days`, 'Once')).toBe('Every 3 days');
    const every = (n: number) => (n === 1 ? 'Every day' : `Every ${n} days`);
    expect(repeatText({ kind: 'everyNDays', interval: 1 }, wd, every, 'Once')).toBe('Every day');
    expect(repeatText({ kind: 'weekdays', days: [1, 2, 3, 4, 5, 6, 7] }, wd, every, 'Once')).toBe('Every day');
    expect(repeatText({ kind: 'weekdays', days: [1, 2, 3] }, wd, every, 'Once')).toBe('Mon, Tue, Wed');
  });
});
