import { describe, expect, it } from 'vitest';
import { boxOf, defaultBox, fridgeSource } from './storage.ts';

describe('shelf or fridge', () => {
  it('suggests the fridge only where the brand says so, with the source', () => {
    expect(fridgeSource('Granactive Retinoid 2% Emulsion', 'The Ordinary')?.url).toMatch(/^https:\/\/theordinary\.com\//);
    expect(defaultBox('Granactive Retinoid 5% in Squalane', 'The Ordinary')).toBe('fridge');
  });
  it('a typed name with the brand in it matches too', () => {
    expect(defaultBox('The Ordinary Granactive Retinoid 2% Emulsion')).toBe('fridge');
  });
  it('everything else starts on the shelf (no source, no suggestion)', () => {
    expect(defaultBox('Retinol 0.5% in Squalane', 'The Ordinary')).toBe('shelf');
    expect(defaultBox('Eye cream', 'CeraVe')).toBe('shelf');
    expect(fridgeSource('Vitamin C serum')).toBeNull();
    expect(fridgeSource('Granactive something', 'Other brand')).toBeNull();
  });
  it('the product keeps the box she chose; absent = shelf', () => {
    expect(boxOf({ storage: 'fridge' })).toBe('fridge');
    expect(boxOf({ storage: 'shelf' })).toBe('shelf');
    expect(boxOf(undefined)).toBe('shelf');
    expect(boxOf({})).toBe('shelf');
  });
});
