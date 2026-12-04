import { describe, expect, it } from 'vitest';
import { prDots } from './LineChart.tsx';

describe('strength chart dots', () => {
  it('marks new bests and the latest point only', () => {
    expect([...prDots([50, 50, 52.5, 52.5, 55, 52.5, 55, 54])].sort()).toEqual([2, 4, 7]);
  });
  it('a flat line has just the latest dot; one point has one dot; none has none', () => {
    expect([...prDots([40, 40, 40])]).toEqual([2]);
    expect([...prDots([40])]).toEqual([0]);
    expect(prDots([]).size).toBe(0);
  });
  it('a drop then a lower rise is not a best', () => {
    expect([...prDots([60, 50, 55])].sort()).toEqual([2]);
  });
});
