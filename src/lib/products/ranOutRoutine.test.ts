import { describe, expect, it } from 'vitest';
import type { HairProduct } from '../db/hair-entities.ts';
import type { SkinProduct } from '../db/entities.ts';
import { buildRoutine as skinRoutine } from '../skin/routine.ts';
import { buildRoutine as hairRoutine } from '../hair/routine.ts';
import { fillRanOut } from './ranOut.ts';

const sk = (id: string, type: SkinProduct['type'], extra: object = {}) => ({ id, name: `${type} ${id}`, type, createdAt: '2026-01-01T00:00:00Z', updatedAt: '', ...extra }) as SkinProduct;
const hr = (id: string, type: HairProduct['type'], extra: object = {}) => ({ id, name: `${type} ${id}`, type, createdAt: '2026-01-01T00:00:00Z', updatedAt: '', ...extra }) as HairProduct;
const OUT = { ranOutAt: '2026-11-10' };

describe('a routine step whose product ran out', () => {
  it('skin: another product of the same type takes the step', () => {
    const used = sk('c1', 'cleanser', OUT);
    const spare = sk('c2', 'cleanser');
    const m = sk('m1', 'moisturiser');
    const steps = skinRoutine({ when: 'pm', night: 'C', products: [spare, m], ranOut: [used], saved: { ids: ['c1', 'm1'], removed: [] } });
    expect(steps.filter((s) => s.key === 'cleanse').map((s) => s.product?.id)).toEqual(['c2']);
  });
  it('skin: with no active replacement the ran-out product is omitted from today\'s routine', () => {
    const used = sk('n1', 'niacinamide', OUT);
    const m = sk('m1', 'moisturiser');
    const steps = skinRoutine({ when: 'pm', night: 'C', products: [m], ranOut: [used], saved: { ids: ['n1', 'm1'], removed: [] } });
    expect(steps.some((s) => s.product?.id === 'n1')).toBe(false);
    expect(steps.some((s) => s.product?.ranOutAt)).toBe(false);
  });
  it('skin: the suggestion (nothing edited) also omits ran-out products when no spare exists', () => {
    const used = sk('n1', 'niacinamide', OUT);
    const m = sk('m1', 'moisturiser');
    const steps = skinRoutine({ when: 'pm', night: 'C', products: [m], ranOut: [used] });
    expect(steps.some((s) => s.product?.id === 'n1')).toBe(false);
    expect(steps.some((s) => s.product?.ranOutAt)).toBe(false);
  });
  it('skin: buying a new one (same role) brings the step back', () => {
    const used = sk('c1', 'cleanser', OUT);
    const fresh = sk('c3', 'cleanser');
    const steps = skinRoutine({ when: 'pm', night: 'C', products: [fresh], ranOut: [used] });
    expect(steps.filter((s) => s.key === 'cleanse').map((s) => s.product?.id)).toEqual(['c3']);
  });
  it('hair: a spare shampoo takes over; with none the ran-out shampoo is not shown', () => {
    const used = hr('s1', 'shampoo', OUT);
    const spare = hr('s2', 'shampoo');
    const a = hairRoutine({ kind: 'wash', mask: false, oil: false, heat: false, products: [spare], ranOut: [used], saved: { wash: { ids: ['s1'], removed: [] } } });
    expect(a.filter((s) => s.key === 'shampoo').map((s) => s.product?.id)).toEqual(['s2']);
    const b = hairRoutine({ kind: 'wash', mask: false, oil: false, heat: false, products: [], ranOut: [used], saved: { wash: { ids: ['s1'], removed: [] } } });
    expect(b.some((s) => s.product?.id === 's1')).toBe(false);
    expect(b.some((s) => s.product?.ranOutAt)).toBe(false);
  });
  it('fillRanOut leaves a list alone when nothing ran out', () => {
    const l = [sk('a', 'cleanser')];
    expect(fillRanOut(l, ['a'], l, [], (x, p) => [...x, p])).toEqual(l);
  });
});
