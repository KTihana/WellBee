import { describe, expect, it } from 'vitest';
import { buildScanPrompt, parseScannedProduct } from './productScanner.ts';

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
      hasGelatin: false,
      ingredients: ['Fischöl', 'Rindergelatine', 'Glycerin'],
    });
    const res = parseScannedProduct(raw, 'supplement');
    expect(res.domain).toBe('supplement');
    expect(res.dose).toBe(1000);
    expect(res.packSize).toBe(60);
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
  });
});
