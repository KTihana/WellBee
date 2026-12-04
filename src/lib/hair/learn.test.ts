import { describe, expect, it } from 'vitest';
import { heatMaskSuggested, learnEvery, shedHigh } from './learn.ts';

describe('hair learning', () => {
  it('two oily answers in a row wash a day sooner; three fresh a day later; always bounded', () => {
    expect(learnEvery(3, ['oily', 'oily'])).toBe(2);
    expect(learnEvery(3, ['oily', 'bit', 'oily'])).toBe(3);
    expect(learnEvery(3, ['fresh', 'fresh', 'fresh'])).toBe(4);
    expect(learnEvery(3, ['fresh', 'fresh'])).toBe(3);
    expect(learnEvery(1, ['oily', 'oily'])).toBe(1);
    expect(learnEvery(14, ['fresh', 'fresh', 'fresh'])).toBe(14);
  });
  it('three heat days in a week suggest a mask', () => {
    expect(heatMaskSuggested(['2026-11-08', '2026-11-10', '2026-11-12'], '2026-11-12', '2026-11-06')).toBe(true);
    expect(heatMaskSuggested(['2026-11-01', '2026-11-10', '2026-11-12'], '2026-11-12', '2026-11-06')).toBe(false);
  });
  it('shedding is high when more than usual or a lot comes twice in a row', () => {
    expect(shedHigh(['more', 'lot'])).toBe(true); expect(shedHigh(['more', 'little'])).toBe(false); expect(shedHigh(['lot'])).toBe(false);
  });
});
