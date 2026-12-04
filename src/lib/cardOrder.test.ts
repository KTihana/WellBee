import { describe, expect, it } from 'vitest';
import { mergeOrder, moveId } from './cardOrder.ts';

describe('mergeOrder', () => {
  it('uses the defaults when nothing is saved', () => expect(mergeOrder([], ['a', 'b', 'c'])).toEqual(['a', 'b', 'c']));
  it('saved order wins', () => expect(mergeOrder(['c', 'a', 'b'], ['a', 'b', 'c'])).toEqual(['c', 'a', 'b']));
  it('skips cards the page no longer shows', () => expect(mergeOrder(['c', 'x', 'a', 'b'], ['a', 'b', 'c'])).toEqual(['c', 'a', 'b']));
  it('puts a new card after its default predecessor', () => expect(mergeOrder(['c', 'a', 'b'], ['a', 'n', 'b', 'c'])).toEqual(['c', 'a', 'n', 'b']));
  it('puts a new first card first', () => expect(mergeOrder(['b', 'a'], ['n', 'a', 'b'])).toEqual(['n', 'b', 'a']));
  it('ignores duplicates', () => expect(mergeOrder(['b', 'b', 'a'], ['a', 'b'])).toEqual(['b', 'a']));
});
describe('moveId', () => {
  it('moves and clamps', () => {
    expect(moveId(['a', 'b', 'c'], 'a', 2)).toEqual(['b', 'c', 'a']);
    expect(moveId(['a', 'b', 'c'], 'c', -5)).toEqual(['c', 'a', 'b']);
    expect(moveId(['a', 'b'], 'z', 0)).toEqual(['a', 'b']);
  });
});
