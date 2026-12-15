import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { (globalThis as { document?: unknown }).document = { documentElement: {} }; }); // the i18n module sets <html lang>
import type { TeethProduct } from '../../lib/db/teeth-entities.ts';
import type { Teeth } from './data.ts';
import { productOf, stepSub } from './rows.ts';

const P = (id: string, type: TeethProduct['type'], extra: object = {}) => ({ id, name: `${type} ${id}`, type, createdAt: '2026-01-01T00:00:00Z', updatedAt: '', ...extra }) as TeethProduct;
const t = ((k: string) => (k === 'ranOut.button' ? 'Ran out' : k.split('.').slice(-2, -1)[0] === 'brush' ? 'Brush' : k)) as never;
const teeth = (products: TeethProduct[], ranOut: TeethProduct[], chosen = {}) => ({ products, ranOut, chosen: { am: chosen } }) as unknown as Teeth;

describe('Teeth: a step whose product ran out', () => {
  it('uses another product of the step type', () => {
    const tt = teeth([P('b2', 'brush')], [P('b1', 'brush', { ranOutAt: '2026-11-10' })], { brush: 'b1' });
    expect(productOf(tt, 'am', 'brush')?.id).toBe('b2');
    expect(stepSub(tt, 'am', 'brush', t)).not.toMatch(/Ran out/);
  });
  it('with none, the ran-out product is not shown in the step subtitle', () => {
    const tt = teeth([], [P('b1', 'brush', { ranOutAt: '2026-11-10' })], { brush: 'b1' });
    expect(productOf(tt, 'am', 'brush')).toBeUndefined();
    expect(stepSub(tt, 'am', 'brush', t)).toBe('Brush');
  });
});
