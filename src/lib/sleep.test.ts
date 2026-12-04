import { describe, expect, it } from 'vitest';
import type { SleepEntry } from './db/entities.ts';
import { DEFAULTS, dnaNumber, entryMinutes, isNap, medianTime, napEntry, napMinutes, nightMinutes, nightOn, nudgeWeight, regularity, sleepDebt, sleepWindow, usualTimes, weekSeries, type Usual } from './sleep.ts';

const ZG = 'Europe/Zagreb';
let n = 0;
const night = (date: string, bedTime?: string, wakeTime?: string, extra: Partial<SleepEntry> = {}): SleepEntry =>
  ({ id: `s${++n}`, createdAt: `2026-01-01T00:00:${String(n % 60).padStart(2, '0')}Z`, updatedAt: '', date, bedTime, wakeTime, ...extra });

describe('duration across midnight and DST', () => {
  it('evening bed to morning wake', () => { expect(nightMinutes('2026-11-09', '23:00', '07:00', ZG)).toBe(480); });
  it('after-midnight bed is the same day', () => { expect(nightMinutes('2026-11-09', '00:30', '07:00', ZG)).toBe(390); });
  it('same clock time or missing times: unknown', () => {
    expect(nightMinutes('2026-11-09', '07:00', '07:00', ZG)).toBeUndefined();
    expect(nightMinutes('2026-11-09', undefined, '07:00', ZG)).toBeUndefined();
  });
  it('spring-forward night is 7 h, fall-back night is 9 h (Zagreb)', () => {
    expect(nightMinutes('2026-03-29', '23:00', '07:00', ZG)).toBe(420);
    expect(nightMinutes('2026-10-25', '23:00', '07:00', ZG)).toBe(540);
  });
  it('the zone-less path (device time) agrees on an ordinary night', () => { expect(nightMinutes('2026-06-10', '22:45', '06:15')).toBe(450); });
  it('uses the stored length first', () => { expect(entryMinutes(night('2026-11-09', '23:00', '07:00', { durationMin: 400 }), ZG)).toBe(400); });
});

describe('naps', () => {
  it('a nap entry has start, end and length, and is not a night', () => {
    const nap = napEntry('2026-11-09', '13:30', 30);
    expect(nap).toMatchObject({ kind: 'nap', bedTime: '13:30', wakeTime: '14:00', durationMin: 30 });
    expect(napEntry('2026-11-09', '23:50', 20).wakeTime).toBe('00:10');
  });
  it('naps never count as the night, and are summed per day', () => {
    const entries = [night('2026-11-09', '23:00', '07:00'), { ...night('2026-11-09'), ...napEntry('2026-11-09', '14:00', 20) }, { ...night('2026-11-09'), ...napEntry('2026-11-09', '16:00', 30) }];
    expect(isNap(entries[1])).toBe(true);
    expect(nightOn(entries, '2026-11-09')?.bedTime).toBe('23:00');
    expect(napMinutes(entries, '2026-11-09')).toBe(50);
    expect(weekSeries(entries, '2026-11-09', ZG)[0]).toMatchObject({ minutes: 480, napMin: 50 });
  });
});

describe('usual times', () => {
  it('median handles bedtimes either side of midnight and rounds to 5 min', () => {
    expect(medianTime(['23:30', '00:15', '23:45'], true)).toBe('23:45');
    expect(medianTime(['22:50', '23:10'], true)).toBe('23:00');
    expect(medianTime([], true)).toBeUndefined();
  });
  it('profile defaults until 3 nights have times, then the median of the last 14', () => {
    const profile = { bedTime: '23:00', wakeTime: '07:00' };
    expect(usualTimes([night('2026-11-08', '01:00', '09:00'), night('2026-11-07', '01:00', '09:00')], profile)).toMatchObject({ bed: '23:00', wake: '07:00', from: 'profile' });
    const logs = Array.from({ length: 20 }, (_, i) => night(`2026-10-${String(i + 10).padStart(2, '0')}`, i < 6 ? '21:00' : '23:30', '07:30'));
    const u = usualTimes(logs, profile);
    expect(u).toMatchObject({ bed: '23:30', wake: '07:30', from: 'usual', nights: 14 });
  });
  it('naps and quality-only rows are ignored', () => {
    const rows = [night('2026-11-05', undefined, undefined, { quality: 4 }), { ...night('2026-11-05'), ...napEntry('2026-11-05', '14:00', 30) }, night('2026-11-06', '23:00', '07:00'), night('2026-11-07', '23:00', '07:00')];
    expect(usualTimes(rows, {}).from).toBe('profile');
  });
});

describe('week, debt and regularity', () => {
  const rows = [
    night('2026-11-03', '23:00', '07:00', { quality: 4 }), night('2026-11-04', '00:00', '06:00', { quality: 2 }), night('2026-11-05', '23:00', '07:00'),
    night('2026-11-06', undefined, undefined, { quality: 3 }), night('2026-11-08', '23:30', '07:30'), night('2026-11-09', '01:30', '07:00'),
  ];
  const week = weekSeries(rows, '2026-11-09', ZG);
  it('logged nights only, oldest first; a quality-only day is logged with no length', () => {
    expect(week.map((d) => d.date)).toEqual(['2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-08', '2026-11-09']);
    expect(week[3]).toMatchObject({ logged: true, minutes: undefined, quality: 3 });
  });
  it('debt: only nights with a length, net of longer nights, never negative', () => {
    expect(sleepDebt(week)).toMatchObject({ nights: 5, debtMin: 480 * 5 - (480 + 360 + 480 + 480 + 330) });
    expect(sleepDebt(week).debtMin).toBe(270);
    expect(sleepDebt([{ date: 'a', logged: true, minutes: 600, napMin: 0 }]).debtMin).toBe(0);
    expect(sleepDebt([]).avgMin).toBeUndefined();
  });
  it('regularity counts nights within 60 min of the median on both bed and wake', () => {
    const r = regularity(rows, '2026-11-09');
    expect(r.nights).toBe(5);
    expect(r.medianBed).toBe('23:30');
    expect(r.within).toBe(4); // only the 01:30 night is more than 60 min from 23:30
    expect(regularity(rows.slice(0, 2), '2026-11-09').nights).toBe(2);
  });
});

describe('sleep window', () => {
  const usual: Usual = { bed: '23:00', wake: '07:00', from: 'profile', nights: 0 };
  it('no DNA: house rule caffeine (8 h), default wind-down (60 min) and last meal (3 h), all saying so', () => {
    const w = sleepWindow({ usual });
    expect(w.lightsOut.time).toBe('23:00');
    expect(w.wake.time).toBe('07:00');
    expect(w.windDown.time).toBe('22:00');
    expect(w.caffeine.time).toBe('15:00');
    expect(w.lastMeal.time).toBe('20:00');
    expect(w.caffeine.why).toEqual([{ kind: 'house', hours: 8 }]);
    expect(w.lastMeal.why).toEqual([{ kind: 'default', id: 'lastMeal', value: DEFAULTS.lastMealHoursBeforeBed }]);
    expect(w.lightsOut.why).toEqual([{ kind: 'profile' }]);
    expect(w.hasDna).toBe(false);
  });
  it('the chronotype nudge is capped at 30 min and fades out over the first 5 logged nights', () => {
    const src = { kind: 'dna' as const, gene: 'PER3', genotype: 'AA', evidence: 'preliminary' as const, summary: 'evening type' };
    const at = (nights: number, add = 90) => sleepWindow({ usual: { bed: '00:10', wake: '08:00', from: nights >= 3 ? 'usual' : 'profile', nights }, dna: { shiftMin: { add, sources: [src] } } });
    const w0 = at(0);
    expect(w0.lightsOut.time).toBe('00:40');
    expect(w0.wake.time).toBe('08:30');
    expect(w0.windDown.time).toBe('23:40');
    expect(w0.lightsOut.why).toEqual([{ kind: 'profile' }, src, { kind: 'clamp', maxMin: 30 }, { kind: 'chrono', nights: 0, minutes: 30, faded: false, later: true }]);
    expect(w0.hasDna).toBe(true);
    expect(at(2, 30).lightsOut.time).toBe('00:30'); // 30 * 0.6 = 18 -> 20 min
    expect(at(3, 30).lightsOut.time).toBe('00:20'); // 30 * 0.4 = 12 -> 10 min
    const w5 = at(5);
    expect(w5.lightsOut.time).toBe('00:10');
    expect(w5.lightsOut.why.at(-1)).toEqual({ kind: 'chrono', nights: 5, minutes: 0, faded: true, later: true });
    expect(at(20).wake.time).toBe('08:00');
    expect(at(0, -90).lightsOut.time).toBe('23:40');
  });
  it('nudgeWeight and the profile flag', () => {
    expect([0, 1, 2.5, 5, 9].map(nudgeWeight)).toEqual([1, 0.8, 0.5, 0, 0]);
    expect(sleepWindow({ usual: { bed: '23:00', wake: '07:00', from: 'profile', nights: 0 }, dna: {} })).toMatchObject({ hasProfile: true, hasDna: false });
    expect(sleepWindow({ usual: { bed: '23:00', wake: '07:00', from: 'profile', nights: 0 } }).hasProfile).toBe(false);
  });
  it('DNA caffeine cutoff replaces the house default but never goes below its own floor', () => {
    const src = { kind: 'dna' as const, gene: 'CYP1A2', genotype: 'AC', evidence: 'strong' as const, summary: 'slower clearance' };
    expect(sleepWindow({ usual, dna: { caffeineHours: { set: 10, sources: [src] } } }).caffeine).toEqual({ time: '13:00', why: [src] });
    expect(sleepWindow({ usual, dna: { caffeineHours: { set: 6, min: 9, sources: [src] } } }).caffeine.time).toBe('14:00');
    expect(sleepWindow({ usual, dna: { lastMealHours: { set: 4, sources: [src] } } }).lastMeal.time).toBe('19:00');
  });
  it('cycle extra is off unless the engine supplies it', () => {
    expect(sleepWindow({ usual }).windDown.time).toBe('22:00');
    expect(sleepWindow({ usual, cycleWindDownExtraMin: 30 }).windDown.time).toBe('21:30');
  });
  it('dnaNumber keeps only applied contributions and returns undefined when nothing applies', () => {
    const tr = { gene: 'G', genotype: 'AA', evidence: 'strong' as const, summary: 's' };
    expect(dnaNumber(undefined)).toBeUndefined();
    expect(dnaNumber({ add: 0, contributions: [{ applied: false, trace: tr }] })).toBeUndefined();
    expect(dnaNumber({ add: 0, set: 9, contributions: [{ applied: true, trace: tr }, { applied: false, trace: tr }] })?.sources).toHaveLength(1);
  });
});

describe('weekSeries: what the "Last 7 nights" chart draws', () => {
  const END = '2026-11-09';
  const w = (entries: SleepEntry[]) => weekSeries(entries, END, ZG);
  it('seven days, oldest first, today last', () => {
    const s = w([]);
    expect(s.map((d) => d.date)).toEqual(['2026-11-03', '2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '2026-11-08', '2026-11-09']);
    expect(s.every((d) => !d.logged && d.minutes === undefined)).toBe(true);
  });
  it('a duration-only night (8 h, no times, no rating) has a length', () => {
    expect(w([night('2026-11-08', undefined, undefined, { durationMin: 480 })])[0]).toMatchObject({ logged: true, minutes: 480, quality: undefined });
  });
  it('a times-only night gets its length from the times', () => {
    expect(w([night('2026-11-09', '23:00', '07:00')])[0]).toMatchObject({ logged: true, minutes: 480 });
  });
  it('a night across midnight belongs to the wake day', () => {
    const s = w([night('2026-11-07', '23:30', '06:30')]);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ date: '2026-11-07', minutes: 420 });
  });
  it('a rating alone is logged without a length and continues from earlier logged nights, skipping empty days', () => {
    const s = w([night('2026-11-06', undefined, undefined, { quality: 4 }), night('2026-11-02', '23:00', '07:00')]);
    expect(s.map((d) => d.date)).toEqual(['2026-11-02', '2026-11-06']);
    expect(s[1]).toMatchObject({ logged: true, minutes: undefined, quality: 4 });
  });
});

describe('sleep goal (setting)', () => {
  it('clamps to 6-10 h in 15-min steps, default 8 h', async () => {
    const { clampGoal } = await import('./sleep.ts');
    expect(clampGoal(null)).toBe(480); expect(clampGoal(undefined)).toBe(480);
    expect(clampGoal(100)).toBe(360); expect(clampGoal(900)).toBe(600); expect(clampGoal(452)).toBe(450);
  });
  it('debt follows the goal', () => {
    const week = [420, 420, 420].map((m, i) => ({ date: `d${i}`, logged: true, minutes: m, napMin: 0 }));
    expect(sleepDebt(week, 540).debtMin).toBe(360);
    expect(sleepDebt(week, 420).debtMin).toBe(0);
    expect(sleepDebt(week, 420).targetMin).toBe(420);
  });
  it('pill is under/over the chosen goal, none within 5 min', async () => {
    const { goalPill } = await import('./sleep.ts');
    expect(goalPill(450, 420)).toEqual({ kind: 'over', min: 30 });
    expect(goalPill(450, 540)).toEqual({ kind: 'under', min: 90 });
    expect(goalPill(450, 452)).toBeNull(); expect(goalPill(undefined, 420)).toBeNull();
  });
  it('weekTop scales with the goal', async () => {
    const { weekTop } = await import('./sleep.ts');
    expect(weekTop(0, 540)).toBe((540 + 45) / 60);
    expect(weekTop(600, 420)).toBe((600 + 45) / 60);
  });
});
