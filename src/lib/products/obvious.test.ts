import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as unknown as { document: unknown }).document = { documentElement: {} }; });
import '../../features/skincare/strings.ts';
import '../../features/haircare/strings.ts';
import { byWashOrder } from '../hair/howTo.ts';
import { byRoutineOrder } from '../skin/catalog.ts';
import { typeIsObvious } from './obvious.ts';

describe('type sub-label', () => {
  it('is hidden when the name already says it', () => {
    expect(typeIsObvious('Moisturiser', 'skin.type.moisturiser')).toBe(true);
    expect(typeIsObvious('SPF 50', 'skin.type.spf')).toBe(true);
    expect(typeIsObvious('Gentle cleanser', 'skin.type.cleanser')).toBe(true);
    expect(typeIsObvious('Zaštita od sunca SPF 50', 'skin.type.spf')).toBe(true);
    expect(typeIsObvious('Hydrating Conditioner', 'hair.type.conditioner')).toBe(true);
  });
  it('stays when the name does not say it', () => {
    expect(typeIsObvious('The Ordinary Granactive', 'skin.type.retinoid')).toBe(false);
    expect(typeIsObvious('CeraVe PM', 'skin.type.moisturiser')).toBe(false);
  });
});

describe('shelf order', () => {
  it('skin: cleanser, treatment, moisturiser, SPF, then by name', () => {
    const l = [{ type: 'spf', name: 'B' }, { type: 'moisturiser', name: 'A' }, { type: 'retinoid', name: 'Z' }, { type: 'cleanser', name: 'M' }, { type: 'cleanser', name: 'C' }];
    expect(byRoutineOrder(l).map((x) => x.name)).toEqual(['C', 'M', 'Z', 'A', 'B']);
  });
  it('hair: wash-day order', () => {
    const l = [{ type: 'styling', name: 'S' }, { type: 'shampoo', name: 'H' }, { type: 'conditioner', name: 'C' }, { type: 'oil', name: 'O' }];
    expect(byWashOrder(l).map((x) => x.name)).toEqual(['O', 'H', 'C', 'S']);
  });
});
