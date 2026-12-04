import { describe, expect, it } from 'vitest';
import { HAIR_TYPES } from '../hair/catalog.ts';
import { PRODUCT_TYPES } from '../skin/catalog.ts';
import { build, findByBarcode, productsOf, searchBrands, searchProducts } from './catalog.ts';
import { buildVocabulary, parseInciText } from './inci.ts';
import { knowledgeFor, normName } from './knowledge.ts';
import { lookupProductBarcode, mapObf } from './lookup.ts';
import skinFile from '../../data/skin/products.json';
import hairFile from '../../data/hair/products.json';
import kb from '../../data/products/ingredients.json';
import { FUNCTIONS, helperFunction } from './helpers.ts';
import type { KnowledgeEntry } from './types.ts';

const skin = build('skin', skinFile as never);
const hair = build('hair', hairFile as never);
const entries = (kb as { items: KnowledgeEntry[] }).items;

describe('bundled catalog', () => {
  it('lists The Ordinary and CeraVe first and covers about fifteen skin brands', () => {
    expect(skin.brands.slice(0, 2).map((b) => b.name)).toEqual(['The Ordinary', 'CeraVe']);
    expect(skin.brands.length).toBeGreaterThanOrEqual(14);
    expect(productsOf(skin, 'the-ordinary').length).toBeGreaterThanOrEqual(40);
    expect(productsOf(skin, 'cerave').length).toBeGreaterThanOrEqual(40);
  });
  it('every product has a valid type, a name, a known brand and sane ingredients', () => {
    for (const [c, types] of [[skin, PRODUCT_TYPES], [hair, HAIR_TYPES]] as const) {
      const ids = new Set(c.brands.map((b) => b.id));
      for (const p of c.products) {
        expect(types as readonly string[]).toContain(p.type);
        expect(ids.has(p.brand)).toBe(true);
        expect(p.name.length).toBeGreaterThan(2);
        expect(p.ean === '' || /^\d{8,14}$/.test(p.ean)).toBe(true);
        if (p.inci.length) { expect(p.inci.length).toBeGreaterThanOrEqual(5); expect(p.source.kind).not.toBe('none'); }
        else expect(p.source.kind).not.toBe('obf');
      }
    }
  });
  it('keeps the real Niacinamide 10% + Zinc 1% list from the brand page', () => {
    const p = skin.products.find((x) => x.brand === 'the-ordinary' && x.name.startsWith('Niacinamide 10%'))!;
    expect(p.inci.slice(0, 4)).toEqual(['Aqua (Water)', 'Niacinamide', 'Pentylene Glycol', 'Zinc PCA']);
    expect(p.source.url).toContain('theordinary.com');
  });
  it('hair catalog has hair brands and Hair care types', () => {
    expect(hair.brands.map((b) => b.id)).toEqual(expect.arrayContaining(['olaplex', 'pantene', 'head-shoulders']));
    expect(hair.products.some((p) => p.type === 'shampoo')).toBe(true);
  });
  it('searches brands and products without caring for case or accents', () => {
    expect(searchBrands(skin, 'avene')[0].name).toBe('Avène');
    expect(searchBrands(skin, 'la roche')[0].id).toBe('la-roche-posay');
    expect(searchBrands(skin, '').length).toBe(skin.brands.length);
    expect(searchProducts(skin, 'ordinary retinol').every((p) => p.brand === 'the-ordinary')).toBe(true);
    expect(searchProducts(skin, 'zzzz')).toEqual([]);
  });
  it('finds a bundled product by barcode in EAN-13 or UPC-A spelling', () => {
    const cv = skin.products.find((p) => p.brand === 'cerave' && p.ean === '3606000537729')!;
    expect(findByBarcode(skin, '3606000537729')).toBe(cv);
    expect(findByBarcode(skin, '1234567890128')).toBeNull();
  });
});

describe('ingredient knowledge', () => {
  it('has a read source, English and Croatian text for every entry', () => {
    for (const e of entries) {
      expect(e.sources.length, e.id).toBeGreaterThan(0);
      for (const s of e.sources) expect(s.pmid ? /^\d{5,9}$/.test(s.pmid) : /^https:\/\//.test(s.url ?? ''), e.id).toBe(true);
      for (const f of [e.label, e.does, e.good, e.caution]) if (f) { expect(f.en.length).toBeGreaterThan(2); expect(f.hr.length).toBeGreaterThan(2); }
      expect(e.names.length).toBeGreaterThan(0);
    }
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
  });
  it('matches whole ingredient names only', () => {
    const k = (n: string, kind: 'skin' | 'hair' = 'skin') => knowledgeFor(n, kind, entries)?.id ?? null;
    expect(k('Niacinamide')).toBe('niacinamide');
    expect(k('Aqua (Water)')).toBeNull();
    expect(k('Glycerin')).toBe('glycerin');
    expect(k('Polyglyceryl-3 Diisostearate')).toBeNull();
    expect(k('Urea')).toBe('urea');
    expect(k('Imidazolidinyl Urea')).toBeNull();
    expect(k('Sodium Hyaluronate Crosspolymer')).toBe('ha');
    expect(k('Parfum (Fragrance)')).toBe('fragrance');
    expect(k('Linalool')).toBe('fragrance');
    expect(k('Ceramide NP')).toBe('ceramide');
    expect(k('Palmitoyl Tripeptide-1')).toBe('peptide');
    expect(k('Retinol')).toBe('retinoid');
    expect(k('Retinyl Palmitate')).toBeNull();
    expect(k('Glycolic Acid')).toBe('aha');
    expect(k('Citrus Aurantium Dulcis (Orange) Peel Oil')).toBe('essential-oil');
  });
  it('hair-only entries do not light up on skin products and the other way round', () => {
    expect(knowledgeFor('Dimethicone', 'skin', entries)).toBeNull();
    expect(knowledgeFor('Dimethicone', 'hair', entries)?.id).toBe('silicone');
    expect(knowledgeFor('Retinol', 'hair', entries)).toBeNull();
    expect(knowledgeFor('Panthenol', 'hair', entries)?.id).toBe('panthenol');
  });
  it('is honest about thin evidence', () => {
    expect(entries.find((e) => e.id === 'argan-oil')!.does.en).toMatch(/not shown clear/);
    expect(entries.find((e) => e.id === 'rosemary')!.does.en).toMatch(/thin/);
  });
  it('normName strips accents and punctuation', () => { expect(normName('Parfum (Fragrance)')).toBe('parfum fragrance'); expect(normName('Avène')).toBe('avene'); });
});

describe('parseInciText', () => {
  const vocab = buildVocabulary([...skin.products, ...hair.products].map((p) => p.inci));
  it('removes the header, splits, tidies case and drops colour notes', () => {
    const r = parseInciText('INGREDIENTS: AQUA / WATER / EAU, GLYCERIN, CETEARYL ALCOHOL, NIACINAMIDE. May contain CI 77891');
    expect(r.map((x) => x.name)).toEqual(['Aqua (Water)', 'Glycerin', 'Cetearyl Alcohol', 'Niacinamide']);
  });
  it('mends line breaks and full stops that were commas', () => {
    const r = parseInciText('Aqua, Glycerin. Niacinamide, Sodium Hyalu-\nronate, Pentylene\nGlycol');
    expect(r.map((x) => x.name)).toEqual(['Aqua (Water)', 'Glycerin', 'Niacinamide', 'Sodium Hyaluronate', 'Pentylene Glycol']);
  });
  it('keeps numbers inside names and drops lone numbers and duplicates', () => {
    const r = parseInciText('Aqua, 1,2-Hexanediol, Zinc PCA, 5, Aqua, Ceteareth-20');
    expect(r.map((x) => x.name)).toContain('Ceteareth-20');
    expect(r.filter((x) => x.name === 'Aqua (Water)')).toHaveLength(1);
    expect(r.some((x) => x.name === '5')).toBe(false);
  });
  it('fixes look-alike characters and one-letter OCR slips when the result is a known ingredient', () => {
    const r = parseInciText('Aqua, PHENOXYETHAN0L, Glycerln, Niacinamlde, Tocopherol', vocab);
    const names = r.map((x) => x.name);
    expect(names).toContain('Phenoxyethanol');
    expect(names).toContain('Glycerin');
    expect(names).toContain('Niacinamide');
    expect(r.find((x) => x.name === 'Phenoxyethanol')!.fixed).toBe(true);
    expect(r.find((x) => x.name === 'Tocopherol')!.fixed).toBe(false);
  });
  it('does not "fix" unknown short words', () => {
    expect(parseInciText('Aqua, Xyz', vocab).map((x) => x.name)).toContain('Xyz');
  });
  it('handles empty and Croatian-header text', () => {
    expect(parseInciText('')).toEqual([]);
    expect(parseInciText('Sastojci: Aqua, Glycerin').map((x) => x.name)).toEqual(['Aqua (Water)', 'Glycerin']);
  });
});

describe('barcode lookup', () => {
  const none = { catalog: async () => skin };
  it('finds a bundled product without the network', async () => {
    const r = await lookupProductBarcode('3606000537729', 'skin', false, { ...none, fetchObf: async () => { throw new Error('no network'); } });
    expect(r.kind).toBe('found');
    if (r.kind === 'found') { expect(r.from).toBe('catalog'); expect(r.product.name).toBe('Moisturizing Cream'); }
  });
  it('rejects invalid codes', async () => { expect((await lookupProductBarcode('123', 'skin', true, none)).kind).toBe('invalid'); });
  it('asks Open Beauty Facts only when online lookups are allowed', async () => {
    let asked = 0;
    const fetchObf = async () => { asked++; return null; };
    expect(await lookupProductBarcode('4006381333931', 'skin', false, { ...none, fetchObf })).toMatchObject({ kind: 'unknown', reason: 'off-switch' });
    expect(asked).toBe(0);
    expect(await lookupProductBarcode('4006381333931', 'skin', true, { ...none, fetchObf })).toMatchObject({ kind: 'unknown', reason: 'not-found' });
  });
  it('falls back to "offline" on network errors and returns online hits', async () => {
    expect(await lookupProductBarcode('4006381333931', 'skin', true, { ...none, fetchObf: async () => { throw new Error('x'); } })).toMatchObject({ reason: 'offline' });
    const r = await lookupProductBarcode('4006381333931', 'hair', true, { ...none, fetchObf: async (c, k) => mapObf({ status: 1, product: { product_name: 'Acme Repair Shampoo', brands: 'Acme', ingredients_text: 'Aqua, Glycerin, Panthenol, Parfum, Citric Acid.' } }, c, k) });
    expect(r.kind).toBe('found');
    if (r.kind === 'found') { expect(r.from).toBe('online'); expect(r.product.name).toBe('Repair Shampoo'); expect(r.product.inci).toHaveLength(5); expect(r.product.source.kind).toBe('obf'); }
  });
  it('mapObf: nothing to show without a name or brand, and status 0 is unknown', () => {
    expect(mapObf({ status: 0 }, '1', 'skin')).toBeNull();
    expect(mapObf({ status: 1, product: {} }, '1', 'skin')).toBeNull();
  });
});

describe('helper ingredients (usual roles, shown without a source)', () => {
  it('names the function of common workhorse ingredients', () => {
    expect(helperFunction('Phenoxyethanol')).toBe('preservative');
    expect(helperFunction('Butylene Glycol')).toBe('solvent');
    expect(helperFunction('Aqua (Water)')).toBe('solvent');
    expect(helperFunction('Xanthan Gum')).toBe('thickener');
    expect(helperFunction('PEG-100 Stearate')).toBe('emulsifier');
    expect(helperFunction('CI 77891')).toBe('colorant');
    expect(helperFunction('Aloe Barbadensis Leaf Extract')).toBe('plant');
    expect(helperFunction('Totally Unknown Thing')).toBeNull();
    for (const f of Object.values(FUNCTIONS)) { expect(f.label.hr.length).toBeGreaterThan(2); expect(f.line.hr.length).toBeGreaterThan(5); }
  });
  it('actives plus helpers explain most ingredient occurrences in the bundled lists', () => {
    let total = 0, active = 0, helper = 0;
    for (const c of [skin, hair]) for (const p of c.products) for (const i of p.inci) {
      total++;
      if (knowledgeFor(i, c.kind, entries)) active++; else if (helperFunction(i)) helper++;
    }
    console.log(`coverage: ${total} occurrences, actives ${(100 * active / total).toFixed(1)}%, +helpers ${(100 * (active + helper) / total).toFixed(1)}%`);
    expect((active + helper) / total).toBeGreaterThan(0.7);
  });
});
