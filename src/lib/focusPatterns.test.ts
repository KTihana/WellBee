import { describe, expect, it } from 'vitest';
import type { MindRec } from './db/mind-entities.ts';
import { buildPatterns, MIN_N, type PatternInput } from './habitPatterns.ts';
import { addDays } from './recurrence.ts';

const today = '2026-11-13';
let n = 0;
const focus = (date: string, level: 1 | 2 | 3 | 4 | 5): MindRec => ({ id: `f${++n}`, kind: 'focus', date, time: '11:00', level, createdAt: `${date}T11:00:00Z`, updatedAt: `${date}T11:00:00Z` } as MindRec);
const base = (o: Partial<PatternInput>): PatternInput => ({ today, habits: [], sleep: [], dreams: [], mood: [], readings: [], cycleDays: [], food: [], ...o });
const night = (date: string, min: number) => ({ id: `s${++n}`, date, durationMin: min, createdAt: '', updatedAt: '' }) as never;

describe('focus patterns', () => {
  it('compares low-focus days after short nights with other days, needs MIN_N on both sides', () => {
    const f: MindRec[] = [], sleep: unknown[] = [];
    for (let i = 1; i <= 12; i++) { const d = addDays(today, -i), short = i % 2 === 0; sleep.push(night(d, short ? 330 : 450)); f.push(focus(d, short ? 2 : 4)); }
    const p = buildPatterns(base({ focus: f, sleep: sleep as never }));
    const hit = p.find((x) => x.habit === 'shortSleep');
    expect(hit).toMatchObject({ outcome: 'lowFocus', withHabit: { n: 6, hits: 6 }, without: { n: 6, hits: 0 } });
    expect(buildPatterns(base({ focus: f.slice(0, 2 * MIN_N - 2), sleep: sleep.slice(0, 2 * MIN_N - 2) as never })).find((x) => x.habit === 'shortSleep')).toBeUndefined();
  });
  it('workout days and the second half of the cycle', () => {
    const f: MindRec[] = [], workouts: { date: string }[] = [];
    for (let i = 1; i <= 12; i++) { const d = addDays(today, -i); const w = i % 2 === 0; if (w) workouts.push({ date: d }); f.push(focus(d, w ? 5 : 2)); }
    const p = buildPatterns(base({ focus: f, workouts, phaseOf: (d) => (Number(d.slice(-2)) % 2 ? 'luteal' : 'follicular') }));
    expect(p.find((x) => x.habit === 'workout')).toMatchObject({ withHabit: { hits: 0 }, without: { hits: 6 } });
  });
  it('the next day after cannabis uses the same rule as the other outcomes, and at most three patterns', () => {
    const f: MindRec[] = [], habits: unknown[] = [];
    for (let i = 1; i <= 16; i++) { const d = addDays(today, -i); const c = i % 2 === 1; if (c) habits.push({ id: `h${i}`, kind: 'cannabis', category: 'private', date: d, createdAt: '', updatedAt: '' }); f.push(focus(addDays(d, 1), c ? 2 : 4)); }
    const p = buildPatterns(base({ focus: f, habits: habits as never }));
    expect(p.find((x) => x.habit === 'cannabis')?.outcome).toBe('lowFocus');
    expect(p.length).toBeLessThanOrEqual(3);
  });
});
