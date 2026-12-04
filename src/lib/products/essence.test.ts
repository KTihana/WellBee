import { describe, expect, it } from 'vitest';
import { PRODUCT_TYPES, guessType } from '../skin/catalog.ts';
import { suggest } from '../skin/suggest.ts';
import { build, productsOf, searchBrands, searchProducts } from './catalog.ts';
import skinFile from '../../data/skin/products.json';
import { draftFromCatalog } from '../../features/products/draft.ts';

const skin = build('skin', skinFile as never);

describe('essence in the skin catalog', () => {
  it('is a brand that "ess" finds, with its lowercase styling and a broad list', () => {
    expect(searchBrands(skin, 'ess').map((b) => b.name)).toContain('essence');
    expect(skin.brands.find((b) => b.id === 'essence')?.name).toBe('essence');
    expect(productsOf(skin, 'essence').length).toBeGreaterThanOrEqual(150);
  });
  it('finds products by brand and by name', () => {
    expect(searchProducts(skin, 'essence mascara').length).toBeGreaterThan(0);
    expect(searchProducts(skin, 'essence').every((p) => p.brand === 'essence' || /essence/i.test(p.name))).toBe(true);
    expect(searchProducts(skin, 'hello good stuff glow-c')[0]?.type).toBe('vitc');
    expect(searchProducts(skin, 'essence pore minimizing')[0]?.type).toBe('niacinamide');
    expect(searchProducts(skin, 'essence jelly grip refreshing aloe')[0]?.type).toBe('toner');
  });
  it('maps makeup to the makeup type and uses only app types', () => {
    const mine = productsOf(skin, 'essence');
    for (const p of mine) expect(PRODUCT_TYPES as readonly string[]).toContain(p.type);
    expect(mine.filter((p) => p.type === 'makeup').length).toBeGreaterThan(100);
    expect(mine.find((p) => /lash princess/i.test(p.name))?.type).toBe('makeup');
  });
  it('keeps SPF only where the brand states it (skin tint SPF 30) and fills it into the draft', () => {
    const tint = productsOf(skin, 'essence').find((p) => /^SKIN tint/i.test(p.name))!;
    expect(tint.type).toBe('makeup');
    expect(tint.spf).toBe(30);
    expect(draftFromCatalog(tint).info.spf).toBe(30);
    expect(productsOf(skin, 'essence').filter((p) => p.spf).length).toBe(1);
  });
  it('makeup is guessed from the name and never suggested into a routine automatically', () => {
    expect(guessType('essence Lash Princess mascara')).toBe('makeup');
    expect(guessType('Stay All Day 16h long-lasting foundation SPF 30')).toBe('makeup');
    expect(guessType('Daily sunscreen SPF 50')).toBe('spf');
    const mk = { id: 'm', name: 'Mascara', type: 'makeup' as const, createdAt: '', updatedAt: '' };
    expect(suggest([mk as never], 'am')).toEqual([]);
    expect(suggest([mk as never], 'pm')).toEqual([]);
  });
});
