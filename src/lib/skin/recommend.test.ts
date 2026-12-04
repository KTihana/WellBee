import { describe, expect, it } from 'vitest';
import type { CatalogProduct } from '../products/types.ts';
import { gaps, matches } from './recommend.ts';

const p = (name: string, type: string, info?: { spf?: number }) => ({ name, type: type as never, info });
const full = [p('Cleanser', 'cleanser'), p('Cream', 'moisturiser'), p('Sunscreen SPF 50', 'spf', { spf: 50 })];
const cat = (brand: string, name: string, type: string, inci: string[] = [], spf?: number): CatalogProduct => ({ brand, brandName: brand, name, type, ean: '', inci, source: { kind: 'none', url: '' }, ...(spf ? { spf } : {}) });

describe('shelf gaps', () => {
  it('an empty shelf lacks SPF, a cleanser and a moisturiser', () => {
    expect(gaps({ products: [] }).map((g) => g.id)).toEqual(['noSpf', 'noCleanser', 'noMoisturiser']);
  });
  it('a complete shelf has no suggestions', () => { expect(gaps({ products: full })).toEqual([]); });
  it('never suggests a role that is already covered', () => {
    expect(gaps({ products: [p('Cleanser', 'cleanser')] }).map((g) => g.type)).not.toContain('cleanser');
    expect(gaps({ products: [p('Sun', 'spf')] }).map((g) => g.type)).not.toContain('spf'); // an SPF product of unknown strength counts as covered
  });
  it('an SPF under 30 is a gap (NHS: at least 30), a moisturiser with SPF 30 covers it', () => {
    expect(gaps({ products: [...full.slice(0, 2), p('Day cream', 'moisturiser', { spf: 15 })] }).map((g) => g.id)).toEqual(['lowSpf']);
    expect(gaps({ products: [...full.slice(0, 2), p('Day cream SPF 30', 'moisturiser')] }).map((g) => g.id)).toEqual([]);
  });
  it('body, lips and hands products do not cover face roles', () => {
    expect(gaps({ products: [{ ...p('Body lotion', 'moisturiser'), area: 'body' as const }] }).map((g) => g.id)).toContain('noMoisturiser');
  });
  it('dry skin asks for the moisturiser first; dismissed gaps stay hidden', () => {
    expect(gaps({ products: [], skinType: 'dry' })[0].id).toBe('noMoisturiser');
    expect(gaps({ products: [], dismissed: new Set(['noSpf']) }).map((g) => g.id)).toEqual(['noCleanser', 'noMoisturiser']);
  });
});

describe('matching products', () => {
  const catalog = [cat('cerave', 'Hydrating Cleanser', 'cleanser', ['a', 'b', 'c', 'd', 'e']), cat('essence', 'Foam Cleanser', 'cleanser'), cat('x', 'Acid cleanser', 'cleanser', ['Aqua', 'Salicylic Acid', 'c', 'd', 'e']), cat('y', 'Sun SPF 30', 'spf', [], 30), cat('z', 'Sun SPF 50', 'spf', [], 50), cat('w', 'Tint', 'makeup')];
  it('only the right type, essence first, then ones with a list', () => {
    const m = matches({ id: 'noCleanser', type: 'cleanser' }, catalog, []);
    expect(m.map((x) => x.name)).toEqual(['Foam Cleanser', 'Hydrating Cleanser', 'Acid cleanser']);
  });
  it('skips what she already has and prefers the higher SPF', () => {
    expect(matches({ id: 'noSpf', type: 'spf', minSpf: 30 }, catalog, []).map((x) => x.name)).toEqual(['Sun SPF 50', 'Sun SPF 30']);
    expect(matches({ id: 'noCleanser', type: 'cleanser' }, catalog, [{ name: 'foam cleanser' }]).map((x) => x.name)).not.toContain('Foam Cleanser');
  });
  it('pregnancy: nothing with an exfoliating acid or retinoid', () => {
    const m = matches({ id: 'noCleanser', type: 'cleanser' }, catalog, [], 'pregnant');
    expect(m.map((x) => x.name)).not.toContain('Acid cleanser');
  });
});
