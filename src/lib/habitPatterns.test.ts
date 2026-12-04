import { describe, expect, it } from 'vitest';
import type { Dream, SleepEntry } from './db/entities.ts';
import type { HabitEntry, HabitKind } from './db/habit-entities.ts';
import { addDays } from './recurrence.ts';
import { buildPatterns, habitDays, MAX_PATTERNS, MIN_N, type PatternInput } from './habitPatterns.ts';

const TODAY = '2026-11-13';
const base = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' };
const day = (n: number) => addDays(TODAY, -n);
let seq = 0;
const habit = (date: string, kind: HabitKind, extra: Partial<HabitEntry> = {}): HabitEntry => ({ ...base, id: `h${seq++}`, date, time: '21:00', kind, category: 'general', ...extra });
const night = (date: string, min: number, extra: Partial<SleepEntry> = {}): SleepEntry => ({ ...base, id: `s${seq++}`, date, durationMin: min, ...extra });
const dream = (date: string): Dream => ({ ...base, id: `d${seq++}`, date, text: 'x', lucid: false, tags: [] });
const input = (p: Partial<PatternInput>): PatternInput => ({ today: TODAY, habits: [], sleep: [], dreams: [], mood: [], readings: [], cycleDays: [], food: [], ...p });

/** `withN` nights after a cannabis evening (sleep wmin) and `withoutN` ordinary nights (sleep omin). Habit on day D, sleep on D+1. */
function scenario(withN: number, withoutN: number, wmin = 360, omin = 450) {
  const habits: HabitEntry[] = [], sleep: SleepEntry[] = [];
  for (let i = 0; i < withN; i++) { habits.push(habit(day(i * 2 + 2), 'cannabis')); sleep.push(night(day(i * 2 + 1), wmin)); }
  for (let i = 0; i < withoutN; i++) sleep.push(night(day(i * 2 + 40), omin));
  return { habits, sleep };
}

describe('habit patterns', () => {
  it('shows nothing below the minimum days on either side', () => {
    expect(buildPatterns(input(scenario(MIN_N - 1, 12)))).toEqual([]);
    expect(buildPatterns(input(scenario(12, MIN_N - 1)))).toEqual([]);
  });
  it('reports plain counts when both groups have enough days and the gap is big enough', () => {
    const [p] = buildPatterns(input(scenario(6, 8)));
    expect(p).toMatchObject({ habit: 'cannabis', outcome: 'sleep', withHabit: { n: 6, value: 360 }, without: { n: 8, value: 450 } });
  });
  it('shows nothing when the difference is small', () => {
    expect(buildPatterns(input(scenario(6, 8, 440, 450)))).toEqual([]);
  });
  it('counts dream recall as hits out of nights', () => {
    const s = scenario(6, 8, 420, 420);
    const dreams = [dream(day(1)), dream(day(3)), ...[0, 1, 2, 3, 4, 5].map((i) => dream(day(i * 2 + 40)))];
    const [p] = buildPatterns(input({ ...s, dreams }));
    expect(p).toMatchObject({ outcome: 'dreams', withHabit: { n: 6, hits: 2 }, without: { n: 8, hits: 6 } });
  });
  it('leaves tagged odd days out of both groups', () => {
    const s = scenario(6, 8);
    const tags = [0, 1].map((i) => habit(day(i * 2 + 2), 'tag', { sub: 'sick' }));
    expect(buildPatterns(input({ ...s, habits: [...s.habits, ...tags] }))).toEqual([]); // 6 - 2 = 4 left
  });
  it('reads the evening before from the sleep log, so alcohol is not logged twice', () => {
    const sleep = [night(day(1), 400, { alcoholDrinks: 2 }), night(day(5), 400, { disturbances: ['screens'] })];
    const d = habitDays(input({ sleep }));
    expect([...d.alcohol]).toEqual([day(2)]);
    expect([...d.screens]).toEqual([day(6)]);
  });
  it('counts only late caffeine, from the habit log', () => {
    const d = habitDays(input({ habits: [habit(day(1), 'caffeine', { time: '09:00' }), habit(day(2), 'caffeine', { time: '16:30' })] }));
    expect([...d.caffeineLate]).toEqual([day(2)]);
  });
  it('shows at most three patterns', () => {
    const habits: HabitEntry[] = [], sleep: SleepEntry[] = [];
    for (let i = 0; i < 6; i++) {
      for (const k of ['cannabis', 'alcohol', 'screens'] as const) habits.push(habit(day(i * 2 + 2), k));
      habits.push(habit(day(i * 2 + 2), 'caffeine', { time: '17:00' }));
      sleep.push(night(day(i * 2 + 1), 300));
    }
    for (let i = 0; i < 8; i++) sleep.push(night(day(i * 2 + 40), 480));
    expect(buildPatterns(input({ habits, sleep })).length).toBe(MAX_PATTERNS);
  });
});
