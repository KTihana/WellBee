import { describe, expect, it } from 'vitest';
import { macroBar } from './macroBar.ts';

describe('macroBar', () => {
  it('fills toward the low end of the range', () => {
    expect(macroBar(120, 240, 320)).toEqual({ state: 'below', fillPct: 50 });
    expect(macroBar(0, 240, 320)).toEqual({ state: 'below', fillPct: 0 });
    expect(macroBar(null, 240, 320)).toEqual({ state: 'below', fillPct: 0 });
  });
  it('is full and "in" from the low end up to the top, inclusive', () => {
    expect(macroBar(240, 240, 320)).toEqual({ state: 'in', fillPct: 100 });
    expect(macroBar(320, 240, 320)).toEqual({ state: 'in', fillPct: 100 });
  });
  it('stays full above the top', () => {
    expect(macroBar(400, 240, 320)).toEqual({ state: 'above', fillPct: 100 });
  });
  it('single target (protein) is never above', () => {
    expect(macroBar(90, 60, Infinity)).toEqual({ state: 'in', fillPct: 100 });
  });
  it('no target -> null', () => {
    expect(macroBar(10, 0, 0)).toBeNull();
  });
});
