import { describe, expect, it } from 'vitest';
import { DEFAULT_GOAL_GLASSES, glassCount, glassFills, goalGlasses, litres, mlToReach, tapTargetGlasses } from './glasses';

describe('glasses', () => {
  it('defaults to the EFSA-based goal: 2.0 L x 80% = 1.6 L -> 7 glasses', () => {
    expect(DEFAULT_GOAL_GLASSES).toBe(7);
    expect(goalGlasses(null)).toBe(7);
    expect(goalGlasses(undefined)).toBe(7);
    expect(goalGlasses(9)).toBe(9);
    expect(goalGlasses(1)).toBe(7); // below the minimum falls back
    expect(goalGlasses(99)).toBe(16);
  });
  it('counts 250 ml as one glass and other amounts proportionally', () => {
    expect(glassCount(0)).toBe(0);
    expect(glassCount(250)).toBe(1);
    expect(glassCount(1250)).toBe(5);
    expect(glassCount(375)).toBe(1.5);
  });
  it('fills full glasses first, then one partial glass, then empties up to the goal', () => {
    expect(glassFills(0, 7)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(glassFills(625, 4)).toEqual([1, 1, 0.5, 0]);
    expect(glassFills(1750, 7)).toEqual([1, 1, 1, 1, 1, 1, 1]);
  });
  it('keeps adding filled glasses above the goal', () => {
    const f = glassFills(2500, 7);
    expect(f).toHaveLength(10);
    expect(f.every((x) => x === 1)).toBe(true);
    expect(glassFills(2625, 7)).toHaveLength(11);
    expect(glassFills(2625, 7)[10]).toBe(0.5);
  });
  it('formats litres without trailing zeros', () => {
    expect(litres(1250)).toBe('1.25');
    expect(litres(2000)).toBe('2');
    expect(litres(0)).toBe('0');
    expect(litres(500)).toBe('0.5');
  });
});

describe('set to N glasses', () => {
  it('going up: tapping glass 4 from 1 sets 4 (adds 3 glasses of ml)', () => {
    expect(tapTargetGlasses(250, 4)).toBe(4);
    expect(mlToReach(250, 4)).toBe(750);
  });
  it('going down: tapping glass 2 from 4 sets 2 (removes 500 ml)', () => {
    expect(tapTargetGlasses(1000, 2)).toBe(2);
    expect(mlToReach(1000, 2)).toBe(-500);
  });
  it('the highest filled glass steps back one when it is already the count (N-1 toggle)', () => {
    expect(tapTargetGlasses(500, 2)).toBe(1);
    expect(tapTargetGlasses(250, 1)).toBe(0);
    expect(mlToReach(500, 1)).toBe(-250);
  });
  it('a glass below the count is never a toggle, and an empty day starts at 0', () => {
    expect(tapTargetGlasses(1000, 3)).toBe(3);
    expect(tapTargetGlasses(0, 1)).toBe(1);
    expect(mlToReach(0, 1)).toBe(250);
  });
  it('a partial amount is not the count, so tapping its glass sets N (no toggle)', () => {
    expect(tapTargetGlasses(375, 2)).toBe(2);
    expect(mlToReach(375, 2)).toBe(125);
  });
  it('no change when the day already holds N glasses', () => {
    expect(mlToReach(750, 3)).toBe(0);
  });
});
