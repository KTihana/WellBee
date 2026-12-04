import { describe, expect, it } from 'vitest';
import { buildModel } from './cycle.ts';
import { cycleHistory, summarizeHistory } from './cycle-history.ts';

const spans = [
  { start: '2026-08-01', end: '2026-08-05' },
  { start: '2026-08-29', end: '2026-09-02' }, // 28
  { start: '2026-09-28', end: '2026-10-01' }, // 30
  { start: '2026-10-24' }, // 26, open (ongoing)
];
const m = buildModel(spans, '2026-10-25');
const days = [
  { date: '2026-08-02', flow: 2 as const, symptoms: ['cramps', 'low-energy'] },
  { date: '2026-08-03', flow: 4 as const, symptoms: ['cramps'] },
  { date: '2026-08-10', symptoms: ['bloating', 'cramps', 'headache', 'cravings'] },
  { date: '2026-08-04', cramps: 4 as const, symptoms: [] },
  { date: '2026-08-02', flowColour: 'dark' as const, symptoms: [] },
  { date: '2026-08-03', flowColour: 'dark' as const, symptoms: [] },
  { date: '2026-08-05', flowColour: 'brown' as const, symptoms: [] },
  { date: '2026-08-20', flow: 3 as const, symptoms: [] }, // flow outside the period is not period flow
];

describe('cycleHistory', () => {
  const h = cycleHistory(m, days);
  it('newest first, one record per period', () => {
    expect(h.map((r) => r.start)).toEqual(['2026-10-24', '2026-09-28', '2026-08-29', '2026-08-01']);
    expect(h[0].current).toBe(true);
    expect(h[1].current).toBe(false);
  });
  it('cycle and period lengths; the current cycle has none yet', () => {
    expect(h.map((r) => r.cycleLength)).toEqual([undefined, 26, 30, 28]);
    expect(h[3].periodLength).toBe(5);
    expect(h[1].periodLength).toBe(4);
    expect(h[0].periodLength).toBeUndefined();
  });
  it('flow average and peak over period days; top 3 symptoms by count', () => {
    const r = h[3];
    expect(r.avgFlow).toBe(3);
    expect(r.peakFlow).toBe(4);
    expect(r.topSymptoms).toEqual(['cramps', 'bloating', 'cravings']);
    expect(h[2].avgFlow).toBeUndefined();
  });
  it('cramps: average and peak over the cycle; the old symptom tick counts as moderate', () => {
    expect(h[3]).toMatchObject({ peakCramps: 4, avgCramps: 2.5 }); // ticks on 02, 03 and 10 count 2 each, level 4 on the 04th: (2+2+4+2)/4
    expect(h[2].peakCramps).toBeUndefined();
  });
  it('colour: the most logged one, plus how it ended when that differs', () => {
    expect(h[3]).toMatchObject({ flowColour: 'dark', flowColourEnd: 'brown' });
    expect(h[2].flowColour).toBeUndefined();
  });
  it('is safe with no data', () => {
    expect(cycleHistory(buildModel([], '2026-10-25'), [])).toEqual([]);
    expect(summarizeHistory([])).toEqual({ cycles: 0 });
  });
});

describe('summarizeHistory', () => {
  const s = summarizeHistory(cycleHistory(m, days));
  it('averages and extremes over finished cycles', () => {
    expect(s.cycles).toBe(3);
    expect(s.avgCycle).toBe(28);
    expect(s.shortest).toEqual({ days: 26, start: '2026-09-28' });
    expect(s.longest).toEqual({ days: 30, start: '2026-08-29' });
    expect(s.avgPeriod).toBe(5); // (5 + 5 + 4) / 3 = 4.67
  });
});
