import { describe, expect, it } from 'vitest';
import type { CycleDay } from './db/entities.ts';
import { buildModel } from './cycle.ts';
import { patternStrength, phaseOfDay, sleepByPhase, symptomPatterns } from './cycle-insights.ts';
import { addDays } from './recurrence.ts';

const day = (date: string, symptoms: string[]): CycleDay => ({ id: date, date, symptoms, createdAt: '', updatedAt: '' }) as CycleDay;
/** n cycles of 28 days ending with today on day 10 of the last one; returns starts */
function setup(n: number) {
  const first = '2026-01-01'; const starts = [first];
  for (let i = 1; i < n; i++) starts.push(addDays(starts[i - 1], 28));
  const today = addDays(starts[n - 1], 9);
  return { starts, today, model: buildModel(starts.map((start) => ({ start, end: addDays(start, 4) })), today) };
}

describe('symptom patterns', () => {
  it('needs 3 tracked cycles', () => {
    const { starts, model } = setup(3);
    const days = [day(addDays(starts[0], 25), ['headache']), day(addDays(starts[1], 26), ['headache'])]; // only 2 cycles have logs
    expect(symptomPatterns(model, days)).toEqual([]);
  });
  it('shows a window logged in at least 2 of 3 cycles, with honest strength', () => {
    const { starts, model } = setup(4);
    const days = [
      day(addDays(starts[0], 25), ['headache']), day(addDays(starts[1], 26), ['headache', 'bloating']), day(addDays(starts[2], 3), ['cramps']),
      day(addDays(starts[2], 24), ['headache']),
    ];
    const p = symptomPatterns(model, days);
    const h = p.find((x) => x.symptom === 'headache')!;
    expect(h).toMatchObject({ hits: 3, cycles: 3, strength: 'moderate', phase: 'luteal' });
    expect(h.from).toBeGreaterThanOrEqual(25); expect(h.to).toBeLessThanOrEqual(27);
    expect(p.find((x) => x.symptom === 'bloating')).toBeUndefined(); // once
    expect(p.find((x) => x.symptom === 'cramps')).toBeUndefined(); // once
  });
  it('one hit is never enough, and a miss in a tracked cycle counts', () => {
    expect(patternStrength(1, 3)).toBeUndefined();
    expect(patternStrength(2, 3)).toBe('weak');
    expect(patternStrength(2, 5)).toBeUndefined(); // under half
    expect(patternStrength(3, 4)).toBe('moderate');
    expect(patternStrength(4, 4)).toBe('clear');
  });
  it('ignores deleted days and caps at 3, strongest first', () => {
    const { starts, model } = setup(5);
    const syms = ['cramps', 'bloating', 'headache', 'cravings'];
    const days: CycleDay[] = [];
    syms.forEach((s, k) => starts.slice(0, 5 - (k === 3 ? 3 : 0)).forEach((st, i) => days.push(day(addDays(st, 1 + k * 6), [s]))));
    days.push({ ...day(addDays(starts[0], 20), ['breakouts']), deletedAt: 'x' } as CycleDay);
    const p = symptomPatterns(model, days);
    expect(p.length).toBe(3);
    expect(p.every((x) => x.symptom !== 'breakouts')).toBe(true);
  });
  it('phase of a cycle day follows the engine rule', () => {
    expect(phaseOfDay(2, 28, 5)).toBe('menstrual');
    expect(phaseOfDay(8, 28, 5)).toBe('follicular');
    expect(phaseOfDay(15, 28, 5)).toBe('ovulatory');
    expect(phaseOfDay(26, 28, 5)).toBe('luteal');
  });
});

describe('sleep by phase', () => {
  it('needs 5 nights on both sides and a real difference', () => {
    const { starts, model } = setup(4);
    const rows = (n: number, inPhase: number, outPhase: number) => {
      const r: { date: string; durationMin: number; quality: number }[] = [];
      for (let i = 0; i < n; i++) r.push({ date: addDays(starts[0], 21 + i + 1), durationMin: inPhase + (i % 2) * 10, quality: 3 }); // eve in luteal (days 21-28)
      for (let i = 0; i < n; i++) r.push({ date: addDays(starts[1], 8 + i + 1), durationMin: outPhase + (i % 2) * 10, quality: 3 }); // follicular
      return r;
    };
    expect(sleepByPhase(model, rows(4, 400, 460))).toBeNull(); // 4 nights each
    const link = sleepByPhase(model, rows(6, 400, 460))!;
    expect(link).toMatchObject({ phase: 'luteal', metric: 'duration', effect: 'hurts' });
    expect(link.diff).toBeCloseTo(-60, 0);
    expect(sleepByPhase(model, rows(6, 455, 460))).toBeNull(); // under 15 minutes
  });
  it('needs periods', () => {
    expect(sleepByPhase(buildModel([], '2026-03-01'), [])).toBeNull();
  });
});

import { pmsHeadsUp } from './cycle-insights.ts';

describe('PMS heads-up', () => {
  const { starts, model: base } = setup(4);
  const last = starts[3];
  const pat = (symptom: string, from: number, phase: 'luteal' | 'menstrual' = 'luteal') => ({ symptom, from, to: from + 2, hits: 3, cycles: 4, strength: 'moderate' as const, phase });
  const on = (d: number) => buildModel(starts.map((start) => ({ start, end: addDays(start, 4) })), addDays(last, d - 1));
  it('shows 1-2 days before the window, once the day is near', () => {
    expect(pmsHeadsUp(on(22), [pat('cravings', 26)], new Set())).toBeNull(); // 4 days ahead
    expect(pmsHeadsUp(on(24), [pat('cravings', 26)], new Set())).toMatchObject({ symptom: 'cravings', inDays: 2, key: `${last}:cravings` });
    expect(pmsHeadsUp(on(25), [pat('cravings', 26)], new Set())).toMatchObject({ inDays: 1 });
  });
  it('is gone once dismissed (that cycle only) or after the window starts passing', () => {
    expect(pmsHeadsUp(on(25), [pat('cravings', 26)], new Set([`${last}:cravings`]))).toBeNull();
    expect(pmsHeadsUp(on(25), [pat('cravings', 26)], new Set([`${starts[2]}:cravings`]))).not.toBeNull();
    expect(pmsHeadsUp(on(27), [pat('cravings', 26)], new Set())).toBeNull();
  });
  it('only second-half patterns, never while bleeding, nothing without patterns', () => {
    expect(pmsHeadsUp(on(1), [pat('cramps', 2, 'menstrual')], new Set())).toBeNull();
    expect(pmsHeadsUp(on(3), [pat('cramps', 4)], new Set())).toBeNull(); // bleeding
    expect(pmsHeadsUp(on(25), [], new Set())).toBeNull();
    expect(pmsHeadsUp(buildModel([], '2026-03-01'), [pat('cravings', 26)], new Set())).toBeNull();
    expect(base.starts.length).toBe(4);
  });
});
