import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { buildScanPrompt, parseScannedProduct } from './productScanner.ts';
import { buildFoodBarcodeDraft } from './saveScannedProduct.ts';
import { importAesKey } from '../crypto/aead.ts';
import { randomBytes } from '../crypto/bytes.ts';
import { deleteDatabase } from '../db/database.ts';
import { session } from '../db/session.ts';
import { cacheProduct, searchOwnFoods } from '../barcode/cache.ts';
import { lookupBarcode } from '../barcode/lookup.ts';

describe('productScanner', () => {
  it('parses a skincare JSON response with markdown fences, PAO, SPF and INCI', () => {
    const raw = '```json\n' + JSON.stringify({
      domain: 'skin',
      name: 'Anthelios UVMune 400 Fluid',
      brand: 'La Roche-Posay',
      skinType: 'spf',
      paoMonths: 12,
      spf: 50,
      spfPlus: true,
      uva: 'UVA',
      storage: 'shelf',
      ingredients: ['Aqua', 'Alcohol Denat', 'Silica'],
    }) + '\n```';

    const res = parseScannedProduct(raw, 'skin');
    expect(res.domain).toBe('skin');
    expect(res.name).toBe('Anthelios UVMune 400 Fluid');
    expect(res.brand).toBe('La Roche-Posay');
    expect(res.skinType).toBe('spf');
    expect(res.paoMonths).toBe(12);
    expect(res.spf).toBe(50);
    expect(res.spfPlus).toBe(true);
    expect(res.uva).toBe('UVA');
    expect(res.ingredients).toEqual(['Aqua', 'Alcohol Denat', 'Silica']);
  });

  it('detects gelatin in supplement ingredients automatically even if hasGelatin is false', () => {
    const raw = JSON.stringify({
      domain: 'supplement',
      name: 'Omega-3 1000',
      brand: 'Mivolis',
      dose: 1000,
      doseUnit: 'mg',
      form: 'softgels',
      slot: 'food',
      packSize: 60,
      actives: [
        { name: 'Vitamin A', amount: 800, unit: 'µg' },
        { name: 'Lutein', amount: 10, unit: 'mg' },
      ],
      hasGelatin: false,
      ingredients: ['Fischöl', 'Rindergelatine', 'Glycerin'],
    });
    const res = parseScannedProduct(raw, 'supplement');
    expect(res.domain).toBe('supplement');
    expect(res.dose).toBe(1000);
    expect(res.packSize).toBe(60);
    expect(res.actives).toEqual([
      { name: 'Vitamin A', amount: 800, unit: 'µg' },
      { name: 'Lutein', amount: 10, unit: 'mg' },
    ]);
    expect(res.hasGelatin).toBe(true);
  });

  it('clamps unknown enums safely to defaults and parses pantry macros', () => {
    const raw = JSON.stringify({
      domain: 'food',
      name: 'Oat Milk Barista',
      brand: 'Oatly',
      quantity: 1000,
      unit: 'ml',
      location: 'fridge',
      kcalPer100: 59,
      proteinPer100: 1.0,
      carbsPer100: 6.6,
      fatPer100: 3.0,
      skinType: 'invalid-type',
    });
    const res = parseScannedProduct(raw, 'food');
    expect(res.domain).toBe('food');
    expect(res.skinType).toBe('other');
    expect(res.location).toBe('fridge');
    expect(res.kcalPer100).toBe(59);
    expect(res.proteinPer100).toBe(1);
    expect(res.unit).toBe('ml');
  });

  it('builds a prompt with domain hint and language guidance', () => {
    const p = buildScanPrompt('teeth', 'hr');
    expect(p).toContain('"teeth"');
    expect(p).toContain('Croatian');
    expect(p).toContain('"barcode"');
  });

  it('extracts valid barcodes, ignores invalid ones, and stores food products in the barcode database', async () => {
    const valid = parseScannedProduct(JSON.stringify({
      domain: 'food',
      name: 'Protein Pudding Vanilla',
      brand: 'Z bregov',
      barcode: '3850102043613',
      quantity: 200,
      unit: 'g',
      location: 'fridge',
      kcalPer100: 80,
      proteinPer100: 10,
      carbsPer100: 6.5,
      fatPer100: 1.5,
    }), 'food');
    expect(valid.barcode).toBe('3850102043613');

    const invalid = parseScannedProduct(JSON.stringify({
      domain: 'food',
      name: 'Fake code snack',
      barcode: '1234567890123',
    }), 'food');
    expect(invalid.barcode).toBe('');
    expect(buildFoodBarcodeDraft(invalid)).toBeNull();

    const draft = buildFoodBarcodeDraft(valid);
    expect(draft).toMatchObject({
      code: '3850102043613',
      name: 'Protein Pudding Vanilla',
      brand: 'Z bregov',
      packG: 200,
      source: 'manual',
      nutrients: { kcal: 80, protein: 10, carbs: 6.5, fat: 1.5 },
    });

    await deleteDatabase();
    session.unlock(await importAesKey(randomBytes(32)));
    await cacheProduct(draft!);

    const hit = await lookupBarcode('3850102043613', false, { bundled: async () => null });
    expect(hit.kind).toBe('found');
    if (hit.kind === 'found') {
      expect(hit.from).toBe('cache');
      expect(hit.food.en).toBe('Protein Pudding Vanilla (Z bregov)');
      expect(hit.food.nutrients.kcal).toBe(80);
      expect(hit.food.nutrients.protein).toBe(10);
    }

    const searched = await searchOwnFoods('bregov pudding');
    expect(searched.some((p) => p.code === '3850102043613')).toBe(true);
  });
});
