import { describe, expect, it } from 'vitest';
import { hairGaps } from './recommend.ts';
import { teethGaps } from '../teethRecommend.ts';

const p = (type: string) => ({ type });
describe('hair gaps', () => {
  it('an empty shelf lacks shampoo and conditioner; heat protectant only when heat tools are used', () => {
    expect(hairGaps({ products: [], heat: false }).map((g) => g.id)).toEqual(['noShampoo', 'noConditioner']);
    expect(hairGaps({ products: [p('shampoo'), p('conditioner')], heat: true }).map((g) => g.id)).toEqual(['noHeat']);
  });
  it('no duplicates of a covered role, nothing for a complete shelf, dismissed stay hidden', () => {
    expect(hairGaps({ products: [p('shampoo'), p('conditioner'), p('heat')], heat: true })).toEqual([]);
    expect(hairGaps({ products: [p('shampoo')], heat: false }).map((g) => g.id)).toEqual(['noConditioner']);
    expect(hairGaps({ products: [], heat: false, dismissed: new Set(['noShampoo']) }).map((g) => g.id)).toEqual(['noConditioner']);
  });
});
describe('teeth gaps', () => {
  it('toothpaste, something between the teeth (brush or floss), a tongue scraper', () => {
    expect(teethGaps({ products: [] }).map((g) => g.id)).toEqual(['noPaste', 'noBetween', 'noScraper']);
    expect(teethGaps({ products: [p('toothpaste'), p('floss'), p('brush')] }).map((g) => g.id)).toEqual(['noScraper']);
    expect(teethGaps({ products: [p('toothpaste'), p('brush'), p('interdental'), p('scraper')] })).toEqual([]);
  });
});
