import { describe, expect, it } from 'vitest';
import type { HomeReading } from './db/entities.ts';
import { SIMPLE, defaultContext, isSimple, mainContext, average, bpCategory, bpVeryHigh, dailySeries, inRange, BP_LIMITS, ofKind, earlierReadings, parseNum, sugarCategory, sugarVeryOff } from './readings.ts';

let n = 0;
const bp = (date: string, sys: number, dia: number, pulse?: number, time = '08:00'): HomeReading => ({ id: `b${n++}`, createdAt: `${date}T${time}:00Z`, updatedAt: '', date, time, kind: 'bp', sys, dia, pulse } as HomeReading);
const gl = (date: string, mmol: number, context: HomeReading['context'] = 'fasting', time = '07:30'): HomeReading => ({ id: `g${n++}`, createdAt: `${date}T${time}:00Z`, updatedAt: '', date, time, kind: 'glucose', mmol, context } as HomeReading);

describe('blood pressure categories (ACC/AHA 2017)', () => {
  it.each([[110, 70, 'normal'], [119, 79, 'normal'], [120, 79, 'elevated'], [129, 75, 'elevated'], [130, 70, 'stage1'], [118, 80, 'stage1'], [139, 89, 'stage1'], [140, 70, 'stage2'], [125, 90, 'stage2'], [179, 119, 'stage2'], [180, 100, 'crisis'], [150, 120, 'crisis']] as const)('%i/%i is %s', (s, d, c) => expect(bpCategory(s, d)).toBe(c));
  it('only the top category asks to contact a doctor', () => { expect(bpVeryHigh(179, 119)).toBe(false); expect(bpVeryHigh(180, 90)).toBe(true); expect(bpVeryHigh(130, 120)).toBe(true); });
});

describe('blood sugar categories (ADA / WHO, mmol/L)', () => {
  it('fasting: 5.5 normal, 5.6 raised, 6.9 raised, 7.0 high', () => { expect(sugarCategory(5.5, 'fasting')).toBe('normal'); expect(sugarCategory(5.6, 'fasting')).toBe('raised'); expect(sugarCategory(6.9, 'fasting')).toBe('raised'); expect(sugarCategory(7, 'fasting')).toBe('high'); });
  it('before a meal is judged like fasting', () => expect(sugarCategory(6, 'before')).toBe('raised'));
  it('2 h after a meal and random: 7.7 normal, 7.8 raised, 11.1 high', () => { for (const c of ['after', 'random'] as const) { expect(sugarCategory(7.7, c)).toBe('normal'); expect(sugarCategory(7.8, c)).toBe('raised'); expect(sugarCategory(11.1, c)).toBe('high'); } });
  it('below 3.9 is low in every context', () => { for (const c of ['fasting', 'before', 'after', 'random'] as const) expect(sugarCategory(3.8, c)).toBe('low'); });
  it('very low (< 3.0) and very high (>= 16.7) ask to contact a doctor', () => { expect(sugarVeryOff(2.9)).toBe(true); expect(sugarVeryOff(3)).toBe(false); expect(sugarVeryOff(16.6)).toBe(false); expect(sugarVeryOff(16.7)).toBe(true); });
});

describe('averages and series', () => {
  const list = [bp('2026-11-10', 120, 80, 70), bp('2026-11-09', 130, 90, 74), bp('2026-11-08', 140, 100), bp('2026-10-01', 200, 120), { ...bp('2026-11-10', 150, 95), deletedAt: '2026-11-11' } as HomeReading];
  it('ofKind: newest first, removed ones left out', () => { expect(ofKind(list, 'bp').map((r) => r.date)).toEqual(['2026-11-10', '2026-11-09', '2026-11-08', '2026-10-01']); });
  it('7-day average of blood pressure rounds each part; the 30-day one reaches back', () => {
    expect(average(list, 'bp', '2026-11-10', 7)).toEqual({ n: 3, sys: 130, dia: 90, pulse: 72 });
    expect(average(list, 'bp', '2026-11-10', 30)?.n).toBe(3);
    expect(average(list, 'bp', '2026-11-10', 60)?.n).toBe(4);
  });
  it('one reading is not an average', () => expect(average([bp('2026-11-10', 120, 80)], 'bp', '2026-11-10', 7)).toBeNull());
  it('glucose average counts only the asked context', () => {
    const g = [gl('2026-11-10', 5.0), gl('2026-11-09', 5.5), gl('2026-11-09', 9.5, 'after', '14:00')];
    expect(average(g, 'glucose', '2026-11-10', 7, 'fasting')).toEqual({ n: 2, mmol: 5.3 });
    expect(average(g, 'glucose', '2026-11-10', 7, 'after')).toBeNull();
  });
  it('daily series: one point per day (the mean), oldest first', () => {
    const l = [bp('2026-11-10', 120, 80), bp('2026-11-10', 130, 90, undefined, '20:00'), bp('2026-11-08', 110, 70)];
    expect(dailySeries(l, 'bp', (r) => r.sys, '2026-11-10', 7)).toEqual([{ date: '2026-11-08', value: 110 }, { date: '2026-11-10', value: 125 }]);
  });
});

describe('main context', () => {
  it('is the one measured most in the last 30 days; a tie goes to the newer reading', () => {
    const g = [gl('2026-11-10', 6, 'random'), gl('2026-11-09', 5, 'fasting'), gl('2026-11-08', 5.2, 'fasting'), gl('2026-11-07', 9, 'after')];
    expect(mainContext(g, '2026-11-10')).toBe('fasting');
    expect(mainContext([gl('2026-11-10', 6, 'random'), gl('2026-11-09', 5, 'fasting')], '2026-11-10')).toBe('random');
    expect(mainContext([gl('2026-08-01', 5, 'fasting')], '2026-11-10')).toBeUndefined();
  });
});

describe('typing', () => {
  it('accepts a comma, rejects words and empties', () => { expect(parseNum('5,4')).toBe(5.4); expect(parseNum(' 120 ')).toBe(120); expect(parseNum('')).toBeNull(); expect(parseNum('abc')).toBeNull(); });
  it('plausible ranges only stop typos', () => { expect(inRange(120, BP_LIMITS.sys)).toBe(true); expect(inRange(12, BP_LIMITS.sys)).toBe(false); expect(inRange(null, BP_LIMITS.sys)).toBe(false); });
});

describe('single-number readings (pulse, temperature)', () => {
  const one = (date: string, kind: 'pulse' | 'temp', value: number): HomeReading => ({ id: `s${n++}`, createdAt: `${date}T08:00:00Z`, updatedAt: '', date, time: '08:00', kind, value } as HomeReading);
  const list = [one('2026-11-10', 'temp', 36.6), one('2026-11-09', 'temp', 37.1), one('2026-11-09', 'pulse', 64), { ...bp('2026-11-09', 120, 80) }];
  it('ofKind keeps each kind apart and needs a value', () => { expect(ofKind(list, 'temp').map((r) => r.value)).toEqual([36.6, 37.1]); expect(ofKind(list, 'pulse').map((r) => r.value)).toEqual([64]); expect(ofKind([{ ...one('2026-11-10', 'pulse', 0) }], 'pulse')).toEqual([]); });
  it('average uses the kind decimals', () => { expect(average(list, 'temp', '2026-11-10', 7)?.value).toBe(36.9); expect(average(list, 'pulse', '2026-11-10', 7)).toBeNull(); });
  it('series: one point per day', () => expect(dailySeries(list, 'temp', (r) => r.value, '2026-11-10', 30).map((p) => p.value)).toEqual([37.1, 36.6]));
  it('knows which kinds are single numbers', () => { expect(isSimple('temp')).toBe(true); expect(isSimple('bp')).toBe(false); expect(SIMPLE.temp.unit).toBe('°C'); });
});
describe('add sheet defaults', () => {
  it('blood sugar: fasting in the morning, random later', () => { expect(defaultContext(7)).toBe('fasting'); expect(defaultContext(9)).toBe('fasting'); expect(defaultContext(10)).toBe('random'); expect(defaultContext(20)).toBe('random'); });
});

describe('reading list offset', () => {
  const l = [bp('2026-11-10', 120, 80), bp('2026-11-09', 130, 90), bp('2026-11-08', 140, 100), bp('2026-11-07', 118, 78), bp('2026-11-06', 117, 77)];
  it('starts at the previous reading, never repeats the latest, shows three', () => {
    expect(earlierReadings(l).map((r) => r.date)).toEqual(['2026-11-09', '2026-11-08', '2026-11-07']);
    expect(earlierReadings(l)).not.toContain(l[0]);
  });
  it('one reading leaves the list empty; none too', () => { expect(earlierReadings(l.slice(0, 1))).toEqual([]); expect(earlierReadings([])).toEqual([]); });
});
