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
  it('skin: with no other one the step stays, on the used-up product (shown as "Ran out"), not as a silent gap or a plain "Missing" step twice', () => {
    const used = sk('c1', 'cleanser', OUT);
    const m = sk('m1', 'moisturiser');
    const steps = skinRoutine({ when: 'pm', night: 'C', products: [m], ranOut: [used], saved: { ids: ['c1', 'm1'], removed: [] } });
    const c = steps.filter((s) => s.key === 'cleanse');
    expect(c).toHaveLength(1);
    expect(c[0].product?.id).toBe('c1');
    expect(c[0].product?.ranOutAt).toBe('2026-11-10');
  });
  it('skin: the suggestion (nothing edited) keeps the step too; removing it from her routine drops it', () => {
    const used = sk('c1', 'cleanser', OUT);
    const m = sk('m1', 'moisturiser');
    expect(skinRoutine({ when: 'pm', night: 'C', products: [m], ranOut: [used] }).find((s) => s.key === 'cleanse')?.product?.id).toBe('c1');
    const edited = skinRoutine({ when: 'pm', night: 'C', products: [m], ranOut: [used], saved: { ids: ['m1'], removed: [] } });
    expect(edited.find((s) => s.key === 'cleanse')?.product).toBeUndefined(); // the ordinary plain "cleanse" step
  });
  it('skin: buying a new one (same role) replaces the used-up step', () => {
    const used = sk('c1', 'cleanser', OUT);
    const fresh = sk('c3', 'cleanser');
    const steps = skinRoutine({ when: 'pm', night: 'C', products: [fresh], ranOut: [used] });
    expect(steps.filter((s) => s.key === 'cleanse').map((s) => s.product?.id)).toEqual(['c3']);
  });
  it('hair: a spare shampoo takes over; with none the step stays as used-up', () => {
    const used = hr('s1', 'shampoo', OUT);
    const spare = hr('s2', 'shampoo');
    const a = hairRoutine({ kind: 'wash', mask: false, oil: false, heat: false, products: [spare], ranOut: [used], saved: { wash: { ids: ['s1'], removed: [] } } });
    expect(a.filter((s) => s.key === 'shampoo').map((s) => s.product?.id)).toEqual(['s2']);
    const b = hairRoutine({ kind: 'wash', mask: false, oil: false, heat: false, products: [], ranOut: [used], saved: { wash: { ids: ['s1'], removed: [] } } });
    expect(b.filter((s) => s.key === 'shampoo')).toHaveLength(1);
    expect(b.find((s) => s.key === 'shampoo')?.product?.ranOutAt).toBe('2026-11-10');
  });
  it('fillRanOut leaves a list alone when nothing ran out', () => {
    const l = [sk('a', 'cleanser')];
    expect(fillRanOut(l, ['a'], l, [], (x, p) => [...x, p])).toEqual(l);
  });
});
