import { describe, expect, it } from 'vitest';
import { lastDays, round1, trendSeries, weeklyChange, weightPoints, weekRange } from './fitness.ts';

describe('trendSeries', () => {
  it('is seeded with the mean of the first weigh-ins (up to 4)', () => {
    const s = trendSeries([60, 62, 61, 61, 70].map((kg, i) => ({ date: `2026-11-0${i + 1}`, kg })));
    expect(s[0].trend).toBe(61); // mean of 60, 62, 61, 61
    expect(trendSeries([{ date: '2026-11-01', kg: 60 }])[0].trend).toBe(60);
  });
  it('smooths a jump with alpha 0.2 per day', () => {
    const s = trendSeries([60, 60, 60, 60, 65].map((kg, i) => ({ date: `2026-11-0${i + 1}`, kg })));
    expect(s[4].trend).toBeCloseTo(60 + 5 * 0.2, 5);
  });
  it('a gap of several days pulls the trend further than one day', () => {
    const base = [60, 60, 60, 60].map((kg, i) => ({ date: `2026-11-0${i + 1}`, kg }));
    const one = trendSeries([...base, { date: '2026-11-05', kg: 62 }])[4].trend;
    const five = trendSeries([...base, { date: '2026-11-09', kg: 62 }])[4].trend;
    expect(five).toBeGreaterThan(one);
    expect(five).toBeCloseTo(60 + 2 * (1 - Math.pow(0.8, 5)), 5);
  });
  it('the line runs through the middle of a falling, noisy series', () => {
    const noise = [0.3, -0.2, 0.4, -0.1, 0.2, -0.3, 0.1, 0.35, -0.25, 0.15];
    const pts = Array.from({ length: 30 }, (_, i) => ({ date: new Date(Date.UTC(2026, 9, 11 + i)).toISOString().slice(0, 10), kg: 63.4 - i * 0.04 + noise[i % 10] }));
    const s = trendSeries(pts);
    const above = s.filter((p) => p.trend > p.kg).length;
    expect(above).toBeGreaterThan(8); expect(above).toBeLessThan(22);
  });
  it('is empty for no data and constant for constant weight', () => {
    expect(trendSeries([])).toEqual([]);
    const s = trendSeries([1, 2, 3, 4].map((d) => ({ date: `2026-11-0${d}`, kg: 55 })));
    expect(s.every((p) => p.trend === 55)).toBe(true);
  });
});

describe('weeklyChange', () => {
  const daily = (n: number, f: (i: number) => number) => trendSeries(Array.from({ length: n }, (_, i) => ({ date: `2026-10-${String(i + 1).padStart(2, '0')}`, kg: f(i) })));
  it('is negative when weight falls', () => { expect(weeklyChange(daily(20, (i) => 70 - i * 0.2))!).toBeLessThan(0); });
  it('is undefined with under 5 days of history', () => { expect(weeklyChange(daily(4, () => 60))).toBeUndefined(); expect(weeklyChange([])).toBeUndefined(); });
  it('uses the first point when the history is 5 to 6 days', () => { expect(weeklyChange(daily(6, (i) => 60 + i))).toBeGreaterThan(0); });
  it('is about zero for a steady weight', () => { expect(Math.abs(weeklyChange(daily(15, () => 60))!)).toBeLessThan(1e-9); });
});

describe('weightPoints / lastDays / round1', () => {
  it('keeps the latest record per day and drops entries without weight', () => {
    const p = weightPoints([
      { date: '2026-11-02', weightKg: 60, updatedAt: '2026-11-02T08:00:00Z' }, { date: '2026-11-02', weightKg: 61, updatedAt: '2026-11-02T20:00:00Z' },
      { date: '2026-11-01', updatedAt: 'x' }, { date: '2026-11-03', weightKg: 59.5, updatedAt: 'y' },
    ]);
    expect(p).toEqual([{ date: '2026-11-02', kg: 61 }, { date: '2026-11-03', kg: 59.5 }]);
  });
  it('lastDays keeps a 30 day window', () => {
    const pts = [{ date: '2026-09-30' }, { date: '2026-10-11' }, { date: '2026-11-09' }];
    expect(lastDays(pts, '2026-11-09', 30).map((p) => p.date)).toEqual(['2026-10-11', '2026-11-09']);
  });
  it('round1', () => { expect(round1(62.449)).toBe(62.4); expect(round1(0.05)).toBe(0.1); });
});

describe('weekRange', () => {
  it('week is Monday to Sunday', () => { const { from, to } = weekRange('2026-11-09'); expect([from, to]).toEqual(['2026-11-09', '2026-11-15']); expect(weekRange('2026-11-15').from).toBe('2026-11-09'); });
});
