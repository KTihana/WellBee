import { describe, expect, it } from 'vitest';
import type { ExperimentRec } from './db/goal-entities.ts';
import { compare, dailyValues, dayOf, evaluate, isFinished, lastDay, MIN_DAYS, type ExperimentData } from './experiments.ts';
import { addDays } from './recurrence.ts';

const base = { id: 'e1', createdAt: '', updatedAt: '' };
const exp = (o: Partial<ExperimentRec> = {}): ExperimentRec => ({ ...base, kind: 'experiment', preset: 'magnesium', startDate: '2026-11-01', weeks: 2, watch: ['sleep'], ...o });
const empty: ExperimentData = { sleep: [], mood: [], skin: [], cycle: [] };
const nights = (from: string, q: number[]) => q.map((quality, i) => ({ date: addDays(from, i), quality: quality as 1 | 2 | 3 | 4 | 5 }));

describe('experiment days', () => {
  it('runs for its weeks, then finishes; stopping early finishes it', () => {
    const e = exp();
    expect(lastDay(e)).toBe('2026-11-14');
    expect(isFinished(e, '2026-11-14')).toBe(false);
    expect(isFinished(e, '2026-11-15')).toBe(true);
    expect(dayOf(e, '2026-11-05')).toEqual({ day: 5, of: 14 });
    expect(dayOf(e, '2026-12-30')).toEqual({ day: 14, of: 14 });
    expect(isFinished(exp({ stoppedOn: '2026-11-06' }), '2026-11-06')).toBe(true);
  });
});

describe('compare: before versus during', () => {
  it('is not enough with fewer than 5 days on a side', () => {
    expect(compare([3, 3, 3, 3], [4, 4, 4, 4, 4, 4]).verdict).toBe('notEnough');
    expect(compare([3, 3, 3, 3, 3], [4, 4, 4, 4]).verdict).toBe('notEnough');
  });
  it('a clear, steady rise is up; a clear drop is down', () => {
    expect(compare([3, 3, 3, 3, 3, 3], [4, 4, 4, 4, 4, 4])).toMatchObject({ verdict: 'up', before: 3, during: 4 });
    expect(compare([4, 4, 4, 4, 4, 4], [3, 3, 3, 3, 3, 3]).verdict).toBe('down');
  });
  it('a small gap is "same"', () => { expect(compare([3, 3, 3, 3, 4, 3], [3, 3, 4, 3, 3, 3]).verdict).toBe('same'); });
  it('a gap inside the day-to-day noise is "same" even when it looks big', () => {
    expect(compare([1, 5, 1, 5, 1, 5], [2, 5, 2, 5, 3, 5]).verdict).toBe('same');
  });
  it('MIN_DAYS is five', () => { expect(MIN_DAYS).toBe(5); });
});

describe('dailyValues', () => {
  it('sleep = night quality, naps and unrated nights left out; mood and energy averaged per day', () => {
    const d: ExperimentData = { ...empty, sleep: [{ date: '2026-11-02', quality: 4 }, { date: '2026-11-03', quality: 5, kind: 'nap' }, { date: '2026-11-04' }] as never,
      mood: [{ date: '2026-11-02', mood: 'great', energy: 4 }, { date: '2026-11-02', mood: 'low', energy: 2 }] as never };
    expect([...dailyValues('sleep', d, '2026-11-01', '2026-11-10')]).toEqual([['2026-11-02', 4]]);
    expect(dailyValues('mood', d, '2026-11-01', '2026-11-10').get('2026-11-02')).toBe(3.5);
    expect(dailyValues('energy', d, '2026-11-01', '2026-11-10').get('2026-11-02')).toBe(3);
  });
  it('skin maps check-ins; digestion = bloating days vs logged days without it', () => {
    const d: ExperimentData = { ...empty, skin: [{ kind: 'check', date: '2026-11-02', feel: 'breakout' }, { kind: 'swap', date: '2026-11-03', feel: 'great' }] as never,
      cycle: [{ date: '2026-11-02', symptoms: ['bloating'] }, { date: '2026-11-03', symptoms: ['cramps'] }, { date: '2026-11-04', symptoms: [] }] as never };
    expect([...dailyValues('skin', d, '2026-11-01', '2026-11-10')]).toEqual([['2026-11-02', 2]]);
    expect([...dailyValues('digestion', d, '2026-11-01', '2026-11-10').values()]).toEqual([1, 5]);
  });
});

describe('evaluate', () => {
  const e = exp({ weeks: 1 });
  const data: ExperimentData = { ...empty, sleep: [...nights('2026-10-25', [3, 3, 3, 3, 3, 3, 3]), ...nights('2026-11-01', [4, 4, 4, 4, 5, 4, 4])] as never };
  it('compares the same number of days before the start with the days during', () => {
    const r = evaluate(e, data, ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04', '2026-11-05'], '2026-11-09');
    expect(r.before).toEqual({ from: '2026-10-25', to: '2026-10-31' });
    expect(r.during).toEqual({ from: '2026-11-01', to: '2026-11-07' });
    expect(r.metrics[0].cmp.verdict).toBe('up');
    expect(r.ticked).toBe(5);
    expect(r.lowAdherence).toBe(false);
  });
  it('says so when fewer than half the days were ticked, and when there is no baseline', () => {
    expect(evaluate(e, data, ['2026-11-01'], '2026-11-09').lowAdherence).toBe(true);
    const none = evaluate(e, { ...empty, sleep: nights('2026-11-01', [4, 4, 4, 4, 4, 4, 4]) as never }, [], '2026-11-09');
    expect(none.metrics[0].cmp.verdict).toBe('notEnough');
  });
});
