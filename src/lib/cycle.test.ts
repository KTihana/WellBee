import { describe, expect, it } from 'vitest';
import {
  buildModel, cycleDay, cycleGaps, cycleLayout, estimateCycleLength, estimatePeriodLength, fertileWindow, nextPeriodStart, onPeriod, openPeriod,
  ovulationDate, periodStatus, phaseOn, predictedDays,
} from './cycle.ts';
import { addDays } from './recurrence.ts';

// 28-day cycles, 5-day periods: Jan 1, Jan 29, Feb 26 (ongoing or not as given)
const regular = [{ start: '2026-01-01', end: '2026-01-05' }, { start: '2026-01-29', end: '2026-02-02' }, { start: '2026-02-26', end: '2026-03-02' }];

describe('estimates', () => {
  it('defaults to 28 with fewer than 2 cycles and honours a setup value', () => {
    expect(estimateCycleLength([])).toBe(28);
    expect(estimateCycleLength(['2026-01-01'])).toBe(28);
    expect(estimateCycleLength(['2026-01-01', '2026-02-05'])).toBe(28); // one cycle only
    expect(estimateCycleLength(['2026-01-01', '2026-02-05'], 31)).toBe(31);
  });
  it('uses the median of the last 6 cycles', () => {
    const lens = [30, 30, 30, 26, 26, 26, 26, 26, 26]; // last six are all 26
    let d = '2025-01-01'; const starts = [d];
    for (const l of lens) { d = addDays(d, l); starts.push(d); }
    expect(estimateCycleLength(starts)).toBe(26);
  });
  it('ignores implausible gaps and clamps to 21..45', () => {
    expect(cycleGaps(['2026-01-01', '2026-01-04', '2026-02-01', '2026-05-30'])).toEqual([28]); // 3 and 118 days dropped
    expect(estimateCycleLength(['2026-01-01', '2026-01-17', '2026-02-02', '2026-02-18'])).toBe(21); // 16-day cycles clamp up
    expect(estimateCycleLength(['2026-01-01', '2026-02-26', '2026-04-23'])).toBe(45); // 56-day cycles clamp down
    expect(estimateCycleLength([], 99)).toBe(45);
  });
  it('period length: median of finished periods, default 5', () => {
    expect(estimatePeriodLength([{ start: '2026-01-01' }])).toBe(5);
    expect(estimatePeriodLength([{ start: '2026-01-01', end: '2026-01-04' }, { start: '2026-02-01', end: '2026-02-06' }, { start: '2026-03-01', end: '2026-03-04' }])).toBe(4);
    expect(estimatePeriodLength([{ start: '2026-01-01', end: '2026-01-30' }])).toBe(5); // 30 days is not a period
  });
});

describe('predictions', () => {
  const m = buildModel(regular, '2026-03-10');
  it('next period, ovulation and fertile window', () => {
    expect(m.cycleLength).toBe(28); expect(m.periodLength).toBe(5); expect(m.learned).toBe(true);
    expect(nextPeriodStart(m)).toBe('2026-03-26');
    expect(ovulationDate(m)).toBe('2026-03-12');
    expect(fertileWindow(m)).toEqual({ start: '2026-03-07', end: '2026-03-13' });
  });
  it('current day and phases', () => {
    expect(cycleDay(m, '2026-03-10')).toBe(13);
    expect(phaseOn(m, '2026-02-27')).toMatchObject({ day: 2, phase: 'menstrual', period: true });
    expect(phaseOn(m, '2026-03-05')).toMatchObject({ day: 8, phase: 'follicular', fertile: false });
    expect(phaseOn(m, '2026-03-08')).toMatchObject({ phase: 'follicular', fertile: true });
    expect(phaseOn(m, '2026-03-11')).toMatchObject({ day: 14, phase: 'ovulatory', ovulation: false });
    expect(phaseOn(m, '2026-03-12')).toMatchObject({ day: 15, phase: 'ovulatory', ovulation: true, fertile: true });
    expect(phaseOn(m, '2026-03-14')).toMatchObject({ phase: 'luteal', fertile: false });
    expect(phaseOn(m, '2026-03-25')).toMatchObject({ day: 28, phase: 'luteal' });
  });
  it('projects future cycles and marks them predicted', () => {
    expect(phaseOn(m, '2026-03-27')).toMatchObject({ day: 2, phase: 'menstrual', predicted: true, predictedPeriod: true, period: false });
    expect(phaseOn(m, '2026-04-23')).toMatchObject({ day: 1, phase: 'menstrual', predicted: true });
    const days = predictedDays(m, '2026-03-24', '2026-03-28');
    expect(days.map((d) => d.phase)).toEqual(['luteal', 'luteal', 'menstrual', 'menstrual', 'menstrual']);
    expect(days.map((d) => d.predictedPeriod)).toEqual([false, false, true, true, true]);
  });
  it('past cycles use their real length', () => {
    // Jan cycle was 28 days: ovulation on day 15
    expect(phaseOn(m, '2026-01-15')).toMatchObject({ day: 15, ovulation: true, cycleLength: 28, predicted: false });
    expect(phaseOn(m, '2025-12-31')).toBeNull(); // before the first period
  });
  it('short cycles keep ovulation after the period', () => {
    const short = buildModel([{ start: '2026-01-01', end: '2026-01-07' }, { start: '2026-01-22' }, { start: '2026-02-12' }], '2026-02-14');
    expect(short.cycleLength).toBe(21);
    expect(phaseOn(short, '2026-02-14')?.phase).toBe('menstrual');
    expect(phaseOn(short, '2026-02-18')?.phase).toBe('menstrual'); // a 7-day period outranks the ovulation window
    expect(phaseOn(short, '2026-02-19')).toMatchObject({ phase: 'ovulatory', ovulation: true });
  });
});

describe('period status', () => {
  it('upcoming, today, late', () => {
    expect(periodStatus(buildModel(regular, '2026-03-10'))).toEqual({ kind: 'upcoming', inDays: 16 });
    expect(periodStatus(buildModel(regular, '2026-03-17'))).toEqual({ kind: 'upcoming', inDays: 9 });
    expect(periodStatus(buildModel(regular, '2026-03-26'))).toEqual({ kind: 'today' });
    expect(periodStatus(buildModel(regular, '2026-03-29'))).toEqual({ kind: 'late', days: 3 });
    expect(periodStatus(buildModel([], '2026-03-29'))).toEqual({ kind: 'none' });
  });
  it('late keeps counting the cycle day, luteal, and projects nothing new', () => {
    const m = buildModel(regular, '2026-03-29');
    expect(phaseOn(m, '2026-03-29')).toMatchObject({ day: 32, phase: 'luteal', predicted: false });
    expect(phaseOn(m, '2026-04-02')).toMatchObject({ phase: 'luteal', predicted: true });
    expect(cycleLayout(m)).toMatchObject({ day: 32, length: 32, cycleLength: 28 });
  });
  it('goes unknown after 60 days', () => {
    const m = buildModel(regular, '2026-05-10');
    expect(periodStatus(m)).toEqual({ kind: 'none' });
    expect(phaseOn(m, '2026-05-10')).toBeNull();
  });
  it('ongoing and open periods', () => {
    const open = buildModel([...regular.slice(0, 2), { start: '2026-02-26' }], '2026-02-28');
    expect(periodStatus(open)).toEqual({ kind: 'on', day: 3 });
    expect(onPeriod(open)).toBe(true);
    expect(openPeriod(open)?.start).toBe('2026-02-26');
    expect(phaseOn(open, '2026-02-28')).toMatchObject({ phase: 'menstrual', period: true });
    // still bleeding after the usual 5 days: stays a period day until she ends it (up to 10 days)
    const long = buildModel([...regular.slice(0, 2), { start: '2026-02-26' }], '2026-03-04');
    expect(periodStatus(long)).toEqual({ kind: 'on', day: 7 });
    expect(phaseOn(long, '2026-03-04')?.phase).toBe('menstrual');
    // forgotten: after 10 days it stops being open and falls back to the usual length
    const forgot = buildModel([...regular.slice(0, 2), { start: '2026-02-26' }], '2026-03-10');
    expect(onPeriod(forgot)).toBe(false);
    expect(openPeriod(forgot)).toBeNull();
    expect(phaseOn(forgot, '2026-03-10')?.phase).not.toBe('menstrual');
    // a finished period is not open
    expect(openPeriod(buildModel(regular, '2026-03-01'))).toBeNull();
    expect(periodStatus(buildModel(regular, '2026-03-02'))).toEqual({ kind: 'on', day: 5 });
    expect(periodStatus(buildModel(regular, '2026-03-03')).kind).toBe('upcoming');
  });
});

describe('edges', () => {
  it('survives DST changes and month/year ends', () => {
    // Europe DST: 29 Mar 2026 and 25 Oct 2026; year end crossing
    const m = buildModel([{ start: '2026-03-20', end: '2026-03-24' }, { start: '2026-04-17', end: '2026-04-21' }], '2026-04-17');
    expect(nextPeriodStart(m)).toBe('2026-05-15');
    expect(cycleDay(m, '2026-05-14')).toBe(28);
    const y = buildModel([{ start: '2025-10-20' }, { start: '2025-11-17' }, { start: '2025-12-15' }], '2026-01-05');
    expect(y.cycleLength).toBe(28);
    expect(nextPeriodStart(y)).toBe('2026-01-12');
    expect(cycleDay(y, '2026-01-05')).toBe(22);
    const oct = buildModel([{ start: '2026-10-10' }, { start: '2026-11-07' }], '2026-11-09');
    expect(cycleDay(oct, '2026-11-09')).toBe(3);
    expect(ovulationDate(oct)).toBe('2026-11-21');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
    expect(phaseOn(buildModel([{ start: '2024-02-10' }], '2024-03-01'), '2024-03-01')?.day).toBe(21); // leap day inside
  });
  it('handles irregular and messy data', () => {
    const messy = buildModel([
      { start: '2026-03-01' }, { start: '2026-01-01', end: '2026-01-06' }, { start: '2026-01-01' }, // unsorted + duplicate start
      { start: '2026-02-03', end: '2026-02-01' }, // end before start is ignored
      { start: '2026-02-05' }, // a 2-day double entry after 02-03 is dropped from the cycle length
    ], '2026-03-05');
    expect(messy.starts).toEqual(['2026-01-01', '2026-02-03', '2026-02-05', '2026-03-01']);
    expect(messy.cycleLength).toBeGreaterThanOrEqual(21);
    expect(messy.cycleLength).toBeLessThanOrEqual(45);
    expect(cycleDay(messy, '2026-03-05')).toBe(5);
    const irregular = buildModel([{ start: '2025-10-01' }, { start: '2025-11-10' }, { start: '2025-12-02' }, { start: '2026-01-15' }, { start: '2026-02-10' }], '2026-02-20');
    expect(irregular.cycleLength).toBe(33); // gaps 40, 22, 44, 26 -> median 33
    expect(buildModel([], '2026-03-01').cycleLength).toBe(28);
    expect(phaseOn(buildModel([], '2026-03-01'), '2026-03-01')).toBeNull();
    expect(nextPeriodStart(buildModel([], '2026-03-01'))).toBeNull();
    expect(predictedDays(buildModel([], '2026-03-01'), '2026-03-01', '2026-03-05')).toEqual([]);
  });
  it('a start dated in the future does not change today', () => {
    const m = buildModel([{ start: '2026-02-01' }, { start: '2026-03-20' }], '2026-03-10');
    expect(cycleDay(m, '2026-03-10')).toBe(38);
  });
  it('uses a setup default for the first predictions', () => {
    const m = buildModel([{ start: '2026-03-01' }], '2026-03-10', { defaultCycleLength: 32 });
    expect(nextPeriodStart(m)).toBe('2026-04-02');
    expect(m.learned).toBe(false);
  });
});
