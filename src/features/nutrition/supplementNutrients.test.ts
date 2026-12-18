import { describe, expect, it } from 'vitest';
import { dayTotals } from './diary.ts';
import { mergeSupplementNutrients, nutrientsFromSupplement } from './supplementNutrients.ts';

describe('supplementNutrients', () => {
  it('maps Omega-3 1000 mg to 1 g ala', () => {
    expect(nutrientsFromSupplement({ name: 'Omega-3', dose: 1000, doseUnit: 'mg' })).toEqual({ ala: 1 });
  });

  it('converts Vitamin D 2000 IU to 50 ug', () => {
    expect(nutrientsFromSupplement({ name: 'Vitamin D3', dose: 2000, doseUnit: 'IU' })).toEqual({ vitD: 50 });
  });

  it('maps combo supplements like K2D3 and Zink + C', () => {
    const k2d3 = nutrientsFromSupplement({ name: 'K2D3', dose: 1, doseUnit: 'capsule' });
    expect(k2d3.vitD).toBeGreaterThan(0);
    expect(k2d3.vitK).toBeGreaterThan(0);
    const zc = nutrientsFromSupplement({ name: 'Zink + C', dose: 1, doseUnit: 'capsule' });
    expect(zc.zn).toBeGreaterThan(0);
    expect(zc.vitC).toBeGreaterThan(0);
  });

  it('merges taken supplements into empty or populated dayTotals', () => {
    const base = dayTotals([]);
    const merged = mergeSupplementNutrients(base, [
      { name: 'Omega-3', dose: 1000, doseUnit: 'mg' },
      { name: 'Magnesium', dose: 300, doseUnit: 'mg' },
    ]);
    expect(merged.totals.ala).toBe(1);
    expect(merged.totals.mg).toBe(300);
    expect(merged.entries).toBe(0);
  });

  it('maps active ingredients (like Vitamin A in an eye supplement) even when the product name does not mention them', () => {
    const eye = nutrientsFromSupplement({
      name: 'Augen-Vital Kapseln',
      dose: 1,
      doseUnit: 'capsule',
      actives: [
        { name: 'Vitamin A', amount: 800, unit: 'µg RE' },
        { name: 'Zinc', amount: 10, unit: 'mg' },
        { name: 'Vitamin E', amount: 12, unit: 'mg' },
        { name: 'Lutein', amount: 15, unit: 'mg' },
      ],
    });
    expect(eye).toEqual({ vitA: 800, zn: 10, vitE: 12 });
  });
});
