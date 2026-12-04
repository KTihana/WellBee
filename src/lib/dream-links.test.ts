import { describe, expect, it } from 'vitest';
import { dreamLinks, strengthOfH } from './dream-links.ts';
import type { NightRow } from './sleep-insights.ts';

/** Synthetic nights: day i of Nov; `spec` = [has factor, has dream, minutes]. */
const day = (i: number) => `2026-11-${String(i + 1).padStart(2, '0')}`;
const make = (spec: [boolean | undefined, boolean, number?][], key: 'lateMeal' | 'lowMood' | 'luteal' = 'lateMeal') => {
  const rows: NightRow[] = spec.map(([f, , m], i) => ({ date: day(i), durationMin: m ?? 480, factors: f == null ? {} : { [key]: f } }));
  const dreams = new Set(spec.flatMap(([, d], i) => (d ? [day(i)] : [])));
  return { rows, dreams };
};
const rep = <T,>(n: number, v: T): T[] => Array.from({ length: n }, () => v);

describe('dream links', () => {
  it('shows a clear difference with enough nights on both sides', () => {
    const { rows, dreams } = make([...rep(6, [true, true] as [boolean, boolean]), ...rep(2, [true, false] as [boolean, boolean]), ...rep(2, [false, true] as [boolean, boolean]), ...rep(6, [false, false] as [boolean, boolean])]);
    const [l] = dreamLinks(rows, dreams, 480);
    expect(l).toMatchObject({ factor: 'lateMeal', effect: 'more', yesDreams: 6, nYes: 8, noDreams: 2, nNo: 8, strength: 'clear' });
  });
  it('says "less" when dreams are noted less often', () => {
    const { rows, dreams } = make([...rep(3, [true, true] as [boolean, boolean]), ...rep(5, [true, false] as [boolean, boolean]), ...rep(6, [false, true] as [boolean, boolean]), ...rep(2, [false, false] as [boolean, boolean])], 'lowMood');
    expect(dreamLinks(rows, dreams, 480)[0]).toMatchObject({ factor: 'lowMood', effect: 'less' });
  });
  it('shows nothing below 5 nights in a group, below a 20-point difference, or without cycle data', () => {
    const small = make([...rep(4, [true, true] as [boolean, boolean]), ...rep(8, [false, false] as [boolean, boolean])]);
    expect(dreamLinks(small.rows, small.dreams, 480)).toEqual([]);
    const same = make([...rep(10, [true, true] as [boolean, boolean]), ...rep(10, [false, true] as [boolean, boolean])]);
    expect(dreamLinks(same.rows, same.dreams, 480)).toEqual([]);
    const near = make([...rep(7, [true, true] as [boolean, boolean]), ...rep(3, [true, false] as [boolean, boolean]), ...rep(6, [false, true] as [boolean, boolean]), ...rep(4, [false, false] as [boolean, boolean])]);
    expect(dreamLinks(near.rows, near.dreams, 480)).toEqual([]); // 70% vs 60%: 10 points
    const noCycle = make(rep(20, [undefined, true] as [undefined, boolean]), 'luteal');
    expect(dreamLinks(noCycle.rows, noCycle.dreams, 480)).toEqual([]);
  });
  it('short nights are compared with the goal', () => {
    const spec: [boolean | undefined, boolean, number][] = [...rep(6, [undefined, true, 400] as [undefined, boolean, number]), ...rep(6, [undefined, false, 500] as [undefined, boolean, number]), ...rep(1, [undefined, true, 500] as [undefined, boolean, number])];
    const { rows, dreams } = make(spec);
    expect(dreamLinks(rows, dreams, 480)[0]).toMatchObject({ factor: 'shortNight', effect: 'more', nYes: 6, nNo: 7 });
    expect(dreamLinks(rows, dreams, 360)).toEqual([]); // nobody was under a 6 h goal
  });
  it('strength words follow the shared cut-offs', () => {
    expect([0.1, 0.2, 0.5, 0.8, -0.9].map(strengthOfH)).toEqual([undefined, 'weak', 'moderate', 'clear', 'clear']);
  });
});
