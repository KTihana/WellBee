import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { deleteDatabase } from '../db/database.ts';
import { session } from '../db/session.ts';
import { cacheProduct, getCachedProduct } from './cache.ts';
import { lookupBarcode } from './lookup.ts';
import { fetchOffProduct, mapNutriments, mapOffProduct, parseQuantityG, vegDoubt, OFF_FIELDS, OFF_USER_AGENT, type OffResponse } from './off.ts';
import { productId, productToFood } from './product.ts';
import { gs1CheckOk, normalizeBarcode, upcEToUpcA } from './validate.ts';
import bar from './fixtures/off-oat-bar.json';
import gummy from './fixtures/off-gummy.json';

describe('barcode validation', () => {
  it('accepts real EAN-13, EAN-8, UPC-A and UPC-E codes', () => {
    expect(normalizeBarcode('3017620422003')).toEqual({ code: '3017620422003', kind: 'ean13' });
    expect(normalizeBarcode('96385074')).toEqual({ code: '96385074', kind: 'ean8' });
    expect(normalizeBarcode('042100005264')).toEqual({ code: '0042100005264', kind: 'upca' });
    expect(normalizeBarcode('04252614')).toEqual({ code: '0042100005264', kind: 'upce' });
    expect(normalizeBarcode('3017 6204-22003')).toEqual({ code: '3017620422003', kind: 'ean13' });
  });
  it('rejects a wrong check digit, wrong length and non-digits', () => {
    expect(normalizeBarcode('3017620422004')).toBeNull();
    expect(normalizeBarcode('96385075')).toBeNull();
    expect(normalizeBarcode('12345')).toBeNull();
    expect(normalizeBarcode('30176204220031')).toBeNull();
    expect(normalizeBarcode('301762042200a')).toBeNull();
    expect(normalizeBarcode('')).toBeNull();
  });
  it('computes the GS1 check digit and expands UPC-E', () => {
    expect(gs1CheckOk('4006381333931')).toBe(true);
    expect(gs1CheckOk('4006381333932')).toBe(false);
    expect(upcEToUpcA('04252614')).toBe('042100005264');
    expect(upcEToUpcA('01234565')).toBe('012345000065');
    expect(upcEToUpcA('21234565')).toBeNull();
  });
});

describe('Open Food Facts mapping', () => {
  const m = mapOffProduct(bar as OffResponse, '3850102043613')!;
  it('maps nutriments per 100 g into the food model units', () => {
    expect(m.nutrients).toMatchObject({ kcal: 412, protein: 7.5, carbs: 62, sugars: 21, fat: 14.2, satFat: 3.1, fibre: 6.4 });
    expect(m.nutrients.na).toBe(100);          // salt 0.25 g x 400
    expect(m.nutrients.ca).toBe(120);          // g -> mg
    expect(m.nutrients.fe).toBe(3.2);
    expect(m.nutrients.b12).toBe(1.2);         // g -> ug
  });
  it('leaves missing, empty and invalid values unknown (never 0)', () => {
    expect('vitD' in m.nutrients).toBe(false);
    expect('zn' in m.nutrients).toBe(false);
    expect('k' in m.nutrients).toBe(false);
    const food = productToFood(m);
    expect(food.nutrients.vitD).toBeNull();
    expect(food.nutrients.zn).toBeNull();
    expect(food.nutrients.kcal).toBe(412);
  });
  it('reads names, brand, serving and pack', () => {
    expect(m.name).toBe('Oat bar with berries');
    expect(m.nameHr).toBe('Zobena pločica s bobicama');
    expect(m.brand).toBe('Example Brand');
    expect(m.servingG).toBe(30);
    expect(m.packG).toBeUndefined(); // "5 x 30 g" is not one clear amount
    const food = productToFood(m);
    expect(food.id).toBe('bc-3850102043613');
    expect(food.barcode).toBe('3850102043613');
    expect(food.portions[0]).toMatchObject({ unit: 'serving', grams: 30 });
    expect(food.hr).toBe('Zobena pločica s bobicama (Example Brand)');
    expect(food.tags).toEqual([]);
  });
  it('falls back to kJ for energy and to sodium for salt', () => {
    const g = mapOffProduct(gummy as OffResponse, '4001686301562')!;
    expect(g.nutrients.kcal).toBeCloseTo(348.9, 1);
    expect(g.nutrients.na).toBe(20);
    expect(mapNutriments({ 'energy-kcal_100g': 5000, proteins_100g: 400 })).toEqual({});
  });
  it('flags gelatin, carmine and animal rennet unless labelled vegetarian', () => {
    expect(vegDoubt(gummy.product)).toBe('gelatin');
    expect(productToFood(mapOffProduct(gummy as OffResponse, '4001686301562')!).tags).toEqual(['veg-doubt-gelatin']);
    expect(vegDoubt({ ingredients_tags: ['en:e120'] })).toBe('carmine');
    expect(vegDoubt({ ingredients_tags: ['en:animal-rennet'] })).toBe('rennet');
    expect(vegDoubt({ ingredients_analysis_tags: ['en:non-vegetarian'] })).toBe('animal');
    expect(vegDoubt({ ingredients_tags: ['en:gelatin'], labels_tags: ['en:vegetarian'] })).toBeUndefined();
    expect(vegDoubt({ ingredients_analysis_tags: ['en:maybe-vegetarian'] })).toBeUndefined();
  });
  it('returns null for an unknown product', () => {
    expect(mapOffProduct({ status: 0 }, '1')).toBeNull();
    expect(mapOffProduct({ status: 1, product: {} }, '1')).toBeNull();
    expect(mapOffProduct(null, '1')).toBeNull();
  });
  it('parses pack quantities', () => {
    expect(parseQuantityG('400 g')).toBe(400);
    expect(parseQuantityG('1,5 kg')).toBe(1500);
    expect(parseQuantityG('250 ml')).toBe(250);
    expect(parseQuantityG('12 eggs')).toBeUndefined();
  });
});

describe('fetchOffProduct', () => {
  it('sends only the barcode in the URL and the generic User-Agent, and maps the answer', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, json: async () => bar }));
    const p = await fetchOffProduct('3850102043613', fetchImpl);
    expect(p?.name).toBe('Oat bar with berries');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, { headers: Record<string, string> }];
    expect(url).toBe(`https://world.openfoodfacts.org/api/v2/product/3850102043613?fields=${OFF_FIELDS}`);
    expect(init.headers).toEqual({ 'User-Agent': OFF_USER_AGENT });
    expect(OFF_USER_AGENT).toBe('WellBee/1.0');
  });
  it('is null for 404 and for a bad code (no request), and throws on a server error', async () => {
    const f404 = vi.fn(async () => ({ ok: false, status: 404, json: async () => ({}) }));
    expect(await fetchOffProduct('3850102043613', f404)).toBeNull();
    const never = vi.fn();
    expect(await fetchOffProduct('123', never as never)).toBeNull();
    expect(never).not.toHaveBeenCalled();
    await expect(fetchOffProduct('3850102043613', async () => ({ ok: false, status: 503, json: async () => ({}) }))).rejects.toThrow();
  });
});

describe('product cache and lookup', () => {
  beforeEach(async () => { await deleteDatabase(); session.unlock(await importAesKey(randomBytes(32))); });
  const draft = mapOffProduct(bar as OffResponse, '3850102043613')!;

  it('stores a product encrypted and reads it back; a second save keeps createdAt', async () => {
    const a = await cacheProduct(draft);
    expect(a.id).toBe(productId('3850102043613'));
    const got = await getCachedProduct('3850102043613');
    expect(got?.name).toBe('Oat bar with berries');
    expect(got?.nutrients.kcal).toBe(412);
    const b = await cacheProduct({ ...draft, name: 'Renamed' });
    expect(b.createdAt).toBe(a.createdAt);
    expect((await getCachedProduct('3850102043613'))?.name).toBe('Renamed');
    expect(await getCachedProduct('4001686301562')).toBeUndefined();
  });

  it('looks in the cache first, then online (only when allowed), and caches the answer', async () => {
    const fetchOff = vi.fn(async () => draft);
    const bundled = vi.fn(async () => null);
    const off = await lookupBarcode('3850102043613', false, { fetchOff, bundled });
    expect(off).toEqual({ kind: 'unknown', code: '3850102043613', reason: 'off-switch' });
    expect(fetchOff).not.toHaveBeenCalled();

    const on = await lookupBarcode('3850102043613', true, { fetchOff, bundled });
    expect(on).toMatchObject({ kind: 'found', from: 'online' });
    expect(fetchOff).toHaveBeenCalledTimes(1);

    const again = await lookupBarcode('3850102043613', true, { fetchOff, bundled });
    expect(again).toMatchObject({ kind: 'found', from: 'cache' });
    expect(fetchOff).toHaveBeenCalledTimes(1);
    // the cache also answers when the online switch is off
    expect(await lookupBarcode('3850102043613', false, { fetchOff, bundled })).toMatchObject({ kind: 'found', from: 'cache' });
  });

  it('reports not-found, offline and invalid codes', async () => {
    const bundled = async () => null;
    expect(await lookupBarcode('4001686301562', true, { fetchOff: async () => null, bundled })).toEqual({ kind: 'unknown', code: '4001686301562', reason: 'not-found' });
    expect(await lookupBarcode('4001686301562', true, { fetchOff: async () => { throw new Error('net'); }, bundled })).toEqual({ kind: 'unknown', code: '4001686301562', reason: 'offline' });
    expect(await lookupBarcode('12345', true, { bundled })).toEqual({ kind: 'invalid' });
  });

  it('a hand-typed unknown product is saved and found on the next scan', async () => {
    const manual = { code: '4001686301562', name: 'Granny cake', nutrients: { kcal: 350 }, source: 'manual' as const };
    await cacheProduct(manual);
    const r = await lookupBarcode('4001686301562', false, { bundled: async () => null });
    expect(r).toMatchObject({ kind: 'found', from: 'cache' });
    if (r.kind === 'found') { expect(r.food.nutrients.kcal).toBe(350); expect(r.food.nutrients.protein).toBeNull(); }
  });
});
