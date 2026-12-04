import { describe, expect, it } from 'vitest';
import { finishRoutine, happensOn, offToday, tickedIds, toggleAll, toggleStep, toggleWeekday, weekdayOf } from './careDays.ts';

describe('care days', () => {
  it('weekday and "happens on"', () => {
    expect(weekdayOf('2026-11-09')).toBe(1); // Monday
    expect(happensOn(undefined, '2026-11-09')).toBe(true);
    expect(happensOn([], '2026-11-09')).toBe(true);
    expect(happensOn([1, 4], '2026-11-12')).toBe(true);
    expect(happensOn([1, 4], '2026-11-10')).toBe(false);
  });
  it('offToday lists the products whose days leave the date out', () => {
    expect([...offToday({ a: [1], b: [2], c: [] }, '2026-11-09')]).toEqual(['b']);
    expect([...offToday({ a: [2] }, '2026-11-09', (id) => id === 'a')]).toEqual([]);
  });
  it('the weekday list stays sorted and never empties', () => {
    expect(toggleWeekday([1, 4], 2)).toEqual([1, 2, 4]);
    expect(toggleWeekday([1, 4], 4)).toEqual([1]);
    expect(toggleWeekday([1], 1)).toEqual([1]);
  });
  it('ticking steps completes the routine when every main step is ticked; extras never decide it', () => {
    const all = ['a', 'b', 'x:1'];
    expect(toggleStep(all, [], false, 'a')).toEqual({ stored: ['a'], skipped: [], complete: false });
    expect(toggleStep(all, ['a'], false, 'b')).toEqual({ stored: ['a', 'b'], skipped: [], complete: true });
    expect(toggleStep(all, ['a'], false, 'x:1')).toEqual({ stored: ['a', 'x:1'], skipped: [], complete: false });
  });
  it('a routine finished elsewhere shows every main step ticked; unticking one skips it and the routine stays finished', () => {
    const all = ['a', 'b', 'x:1'];
    expect([...tickedIds(all, [], true)].sort()).toEqual(['a', 'b']);
    expect(toggleStep(all, [], true, 'b')).toEqual({ stored: ['a'], skipped: ['b'], complete: true });
  });
  it('finishing never ticks a skipped step; a skipped step can be ticked later', () => {
    const all = ['cleanse', 'spf'];
    expect([...tickedIds(all, [], true, ['spf'])]).toEqual(['cleanse']);
    const fin = finishRoutine(all, [], [], ['cleanse'], ['spf']);
    expect(fin).toEqual({ stored: ['cleanse'], skipped: ['spf'], complete: true });
    expect([...tickedIds(all, fin.stored, fin.complete, fin.skipped)]).toEqual(['cleanse']);
    expect(toggleStep(all, fin.stored, fin.complete, 'spf', fin.skipped)).toEqual({ stored: ['cleanse', 'spf'], skipped: [], complete: true });
    expect(finishRoutine(all, [], [], [], ['cleanse', 'spf']).complete).toBe(false); // nothing done = not finished
  });
  it('Done all leaves skipped steps alone', () => {
    expect(toggleAll(['a', 'b'], [], false, ['b'])).toEqual({ stored: ['a'], skipped: ['b'], complete: true });
    expect(toggleAll(['a', 'b'], ['a'], true, ['b'])).toEqual({ stored: [], skipped: [], complete: false });
  });
  it('Done all ticks everything, and a second tap clears it', () => {
    const all = ['a', 'b', 'x:1'];
    expect(toggleAll(all, [], false)).toEqual({ stored: ['a', 'b', 'x:1'], skipped: [], complete: true });
    expect(toggleAll(all, ['a', 'b', 'x:1'], true)).toEqual({ stored: [], skipped: [], complete: false });
    expect(toggleAll(all, ['a'], false).complete).toBe(true);
    expect(toggleAll([], [], false)).toEqual({ stored: [], skipped: [], complete: false });
  });
  it('ids logged from the "Also today" chips are kept when other steps are ticked, and never decide the routine', () => {
    const all = ['a', 'b'];
    expect(toggleStep(all, ['also:wash'], false, 'a')).toEqual({ stored: ['a', 'also:wash'], skipped: [], complete: false });
    expect(toggleAll(all, ['also:wash'], false)).toEqual({ stored: ['a', 'b', 'also:wash'], skipped: [], complete: true });
    expect(toggleAll(all, ['a', 'b', 'also:wash'], true)).toEqual({ stored: ['also:wash'], skipped: [], complete: false });
    expect(toggleStep(['a', 'also:mask'], [], false, 'also:mask')).toEqual({ stored: ['also:mask'], skipped: [], complete: false });
  });
});
