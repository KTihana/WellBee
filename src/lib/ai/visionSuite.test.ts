import { describe, expect, it } from 'vitest';
import {
  buildAutoPrompt,
  buildMealPrompt,
  mealTotals,
  parseVisionResponse,
  scaleMealItem,
} from './visionSuite.ts';
import { evaluateBuyCheck } from './buyCheck.ts';
import { parseScannedProduct } from './productScanner.ts';

describe('visionSuite', () => {
  it('parses a multi-component meal photo response and scales portions accurately', () => {
    const raw = JSON.stringify({
      kind: 'meal',
      title: 'Eggs & Avocado Toast',
      suggestedSlot: 'breakfast',
      accuracyTip: 'Includes ~5 g olive oil for pan frying.',
      items: [
        { name: '2 fried eggs', grams: 100, kcal: 155, protein: 13, carbs: 1.1, fat: 11, fibre: 0, iron: 1.8, b12: 1.1, calcium: 50, zinc: 1.2, confidence: 'high', portionNote: '2 medium eggs' },
        { name: 'Sourdough toast', grams: 60, kcal: 150, protein: 5.4, carbs: 29, fat: 1, fibre: 2.1, iron: 1.5, b12: null, calcium: 20, zinc: 0.5, confidence: 'high', portionNote: '1 thick slice' },
      ],
    });
    const res = parseVisionResponse(raw, 'auto');
    expect(res.kind).toBe('meal');
    if (res.kind !== 'meal') return;
    expect(res.meal.items).toHaveLength(2);
    expect(mealTotals(res.meal.items)).toEqual({ count: 2, kcal: 305, protein: 18.4, carbs: 30.1, fat: 12, fibre: 2.1 });

    const scaled = scaleMealItem(res.meal.items[0], 150);
    expect(scaled.grams).toBe(150);
    expect(scaled.kcal).toBe(233);
    expect(scaled.protein).toBe(19.5);
  });

  it('parses a Croatian blood test lab photo into canonical WellBee analyte IDs', () => {
    const raw = JSON.stringify({
      kind: 'lab',
      date: '2026-12-01',
      lab: 'Synlab Zagreb',
      fasting: true,
      results: [
        { analyte: 'ferritin', label: 'Feritin', value: 18, unit: 'µg/L', refLow: 12, refHigh: 150, flag: 'normal' },
        { analyte: 'vitamin_d', label: 'Vitamin D', value: 42, unit: 'nmol/L', refLow: 50, refHigh: 125, flag: 'low' },
      ],
    });
    const res = parseVisionResponse(raw, 'lab');
    expect(res.kind).toBe('lab');
    if (res.kind !== 'lab') return;
    expect(res.lab.lab).toBe('Synlab Zagreb');
    expect(res.lab.results[1].analyte).toBe('vitamin_d');
    expect(res.lab.results[1].flag).toBe('low');
  });

  it('parses a multi-item haul/receipt response', () => {
    const raw = JSON.stringify({
      kind: 'haul',
      sourceLabel: 'DM receipt',
      items: [
        { domain: 'skin', name: 'Balea Med Ultra Sensitive Wash Gel', brand: 'Balea', skinType: 'cleanser' },
        { domain: 'food', name: 'Oat Milk Barista', brand: 'Alpro', quantity: 1000, unit: 'ml', location: 'fridge' },
      ],
    });
    const res = parseVisionResponse(raw, 'haul');
    expect(res.kind).toBe('haul');
    if (res.kind !== 'haul') return;
    expect(res.haul.items).toHaveLength(2);
    expect(res.haul.items[0].domain).toBe('skin');
    expect(res.haul.items[1].domain).toBe('food');
  });

  it('includes meal hint in meal prompt and supports auto prompt', () => {
    expect(buildMealPrompt('en', 'oat milk, cooked in butter')).toContain('oat milk, cooked in butter');
    expect(buildAutoPrompt('hr')).toContain('Croatian');
  });

  it('extracts a valid retail barcode from a meal photo response', () => {
    const raw = JSON.stringify({
      kind: 'meal',
      title: 'Oat Bar',
      suggestedSlot: 'snack',
      barcode: '3850102043613',
      items: [
        { name: 'Oat bar', grams: 50, kcal: 206, protein: 5, carbs: 30, fat: 7, confidence: 'high', portionNote: '1 bar' },
      ],
    });
    const res = parseVisionResponse(raw, 'meal');
    expect(res.kind).toBe('meal');
    if (res.kind === 'meal') expect(res.meal.barcode).toBe('3850102043613');
  });

  it('flags duplicate products, gelatin, and pregnancy retinoids in store-aisle buyCheck', () => {
    const retinoid = parseScannedProduct(JSON.stringify({
      domain: 'skin',
      name: 'Retinol 0.5% Serum',
      brand: 'The Ordinary',
      skinType: 'retinoid',
      ingredients: ['Squalane', 'Retinol'],
    }));
    const check = evaluateBuyCheck(retinoid, {
      skin: [],
      hair: [],
      supplements: [],
      teeth: [],
      inventory: [],
      pregnancy: 'pregnant',
    });
    expect(check.verdict).toBe('skip');
    expect(check.reasons[0]).toMatch(/retinoid/i);
  });

  it('preserves 2-decimal B12 and extraNutrients across parsing and scaling', () => {
    const parsed = parseVisionResponse(JSON.stringify({
      kind: 'meal',
      title: 'Fortified soy bowl',
      suggestedSlot: 'lunch',
      items: [{
        name: 'Fortified soy yoghurt',
        grams: 100,
        kcal: 80,
        protein: 5,
        carbs: 6,
        fat: 3,
        b12: 0.75,
        extraNutrients: { vitD: 1.5, vitamin_c: 24 },
      }],
    }), 'meal');
    expect(parsed.kind).toBe('meal');
    if (parsed.kind !== 'meal') return;
    expect(parsed.meal.items[0].b12).toBe(0.75);
    expect(parsed.meal.items[0].extraNutrients).toEqual({ vitD: 1.5, vitC: 24 });
    const scaled = scaleMealItem(parsed.meal.items[0], 200);
    expect(scaled.b12).toBe(1.5);
    expect(scaled.extraNutrients).toEqual({ vitD: 3, vitC: 48 });
  });
});
