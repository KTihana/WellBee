import { describe, expect, it } from 'vitest';
import { segOn, stepFill } from './stepBar.ts';

describe('step bar', () => {
  it('step 1 of 2 fills the first segment of two (50%)', () => {
    expect([0, 1].map((k) => segOn(k, 0))).toEqual([true, false]);
    expect(stepFill(0, 2)).toBe(0.5);
  });
  it('last step fills everything, 1 of 3 is a third', () => {
    expect(stepFill(2, 3)).toBe(1);
    expect(stepFill(0, 3)).toBeCloseTo(1 / 3);
    expect(stepFill(0, 0)).toBe(0);
  });
});
