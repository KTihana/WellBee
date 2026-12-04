import { describe, expect, it } from 'vitest';
import { LOW_MOODS, MOOD_CHOICES, MOOD_SCALE, SLEEP_SCALE, fakeClock, isLowMood, sleepDue } from './scales.ts';
import { nudgeReason } from '../calm/nudge.ts';

const at = (h: number, m = 0) => new Date(2026, 10, 9, h, m);

describe('sleepDue', () => {
  it('is due from 05:00 until 11:00 when not yet logged', () => {
    expect(sleepDue(at(4, 59), false)).toBe(false);
    expect(sleepDue(at(5), false)).toBe(true);
    expect(sleepDue(at(10, 59), false)).toBe(true);
    expect(sleepDue(at(11), false)).toBe(false);
    expect(sleepDue(at(14), false)).toBe(false);
  });
  it('comes back in the evening as a catch-up', () => {
    expect(sleepDue(at(17, 59), false)).toBe(false);
    expect(sleepDue(at(18), false)).toBe(true);
    expect(sleepDue(at(22), false)).toBe(true);
  });
  it('is never due once logged', () => {
    expect(sleepDue(at(8), true)).toBe(false);
    expect(sleepDue(at(20), true)).toBe(false);
  });
});

describe('scales', () => {
  it('sleep scale is 1..5 in order', () => { expect(SLEEP_SCALE.map((s) => s.value)).toEqual([1, 2, 3, 4, 5]); });
  it('mood scale keys are unique and have colours', () => {
    expect(new Set(MOOD_SCALE.map((m) => m.key)).size).toBe(MOOD_SCALE.length);
    for (const m of MOOD_SCALE) expect(m.colour).toMatch(/^var\(--mood-[a-z]+\)$/);
  });
  it('low moods are real keys of the scale', () => {
    const keys: string[] = [...MOOD_SCALE, ...MOOD_CHOICES].map((m) => m.key);
    for (const k of LOW_MOODS) expect(keys).toContain(k);
    expect(isLowMood('low')).toBe(true);
    expect(isLowMood('anxious')).toBe(true);
    expect(isLowMood('great')).toBe(false);
    expect(isLowMood('happy')).toBe(false);
  });
  it('the calm nudge fires for a real low mood in the evening', () => {
    expect(nudgeReason({ now: at(20), lowMoodEvening: true })).toBe('mood');
  });
});

describe('fakeClock', () => {
  it('only changes the time when ?at= is present', () => {
    const base = at(12, 34);
    expect(fakeClock('', base)).toBe(base);
    const d = fakeClock('?at=07:30', base);
    expect([d.getHours(), d.getMinutes()]).toEqual([7, 30]);
  });
});
