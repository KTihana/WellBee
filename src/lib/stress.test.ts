import { describe, expect, it } from 'vitest';
import { stressOf } from './stress.ts';

describe('stressOf', () => {
  it('maps the old 4-level values to the 5-level scale, keeping their meaning', () => {
    expect([1, 2, 3, 4].map((stress) => stressOf({ stress: stress as 1 | 2 | 3 | 4 }))).toEqual([1, 2, 4, 5]);
  });
  it('prefers the new value and returns undefined when nothing is logged', () => {
    expect(stressOf({ stress: 4, stressLevel: 3 })).toBe(3);
    expect(stressOf({})).toBeUndefined();
    expect(stressOf(undefined)).toBeUndefined();
  });
});
