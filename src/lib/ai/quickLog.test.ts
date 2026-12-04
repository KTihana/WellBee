import { describe, expect, it, beforeEach } from 'vitest';
import { buildQuickLogPrompt, parseQuickLogResponse, type QuickLogContext } from './quickLog.ts';
import { isLowEnergyDay, setLowEnergyDay } from '../../features/today/lowEnergy.ts';

const ctx: QuickLogContext = {
  supplements: [
    { id: 's-omega', name: 'Omega-3', slot: 'morning' },
    { id: 's-d3', name: 'Vitamin D3', slot: 'morning' },
    { id: 's-mg', name: 'Magnesium', slot: 'evening' },
  ],
  hour: 9,
  lang: 'en',
};

describe('Quick Log AI parser', () => {
  it('parses a multi-domain voice/text response cleanly', () => {
    const raw = JSON.stringify({
      foods: [
        { meal: 'breakfast', name: 'Oatmeal with berries', grams: 250, kcal: 320, protein: 11, carbs: 54, fat: 6 },
      ],
      waterMl: 500,
      supplements: { ids: ['s-omega', 's-d3'], slot: null },
      mood: { level: 'good', stress: 2 },
      steps: { count: 6000, mode: 'set' },
      weightKg: 62.4,
      skincare: ['am'],
      teeth: ['morning'],
      sleep: { quality: 4, hours: 7.5 },
    });

    const items = parseQuickLogResponse(raw, ctx);
    expect(items.map((i) => i.kind)).toEqual([
      'food', 'water', 'supplement', 'mood', 'steps', 'weight', 'skincare', 'teeth', 'sleep',
    ]);
    const food = items[0];
    expect(food.kind === 'food' && food.kcal).toBe(320);
    const supp = items[2];
    expect(supp.kind === 'supplement' && supp.supplementIds).toEqual(['s-omega', 's-d3']);
    const sleep = items[8];
    expect(sleep.kind === 'sleep' && sleep.hours).toBe(7.5);
  });

  it('expands supplement slot="morning" to matching active supplements', () => {
    const raw = JSON.stringify({ supplements: { ids: [], slot: 'morning' } });
    const items = parseQuickLogResponse(raw, ctx);
    expect(items).toHaveLength(1);
    expect(items[0].kind === 'supplement' && items[0].supplementIds).toEqual(['s-omega', 's-d3']);
  });

  it('handles markdown-fenced JSON and ignores invalid values safely', () => {
    const raw = '```json\n{"waterMl": 999999, "mood": {"level": "unknown"}, "foods": [{"name": "Coffee", "kcal": 50}]}\n```';
    const items = parseQuickLogResponse(raw, ctx);
    expect(items).toHaveLength(1);
    expect(items[0].kind === 'food' && items[0].meal).toBe('breakfast');
  });

  it('includes active supplements and language in prompt', () => {
    const prompt = buildQuickLogPrompt('Popila sam omega 3', { ...ctx, lang: 'hr' });
    expect(prompt).toContain('s-omega');
    expect(prompt).toContain('Croatian');
  });
});

describe('Low-energy day mode storage', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
        removeItem: (k: string) => store.delete(k),
      },
    });
  });

  it('toggles per-day without affecting other days', () => {
    expect(isLowEnergyDay('2026-12-03')).toBe(false);
    setLowEnergyDay('2026-12-03', true);
    expect(isLowEnergyDay('2026-12-03')).toBe(true);
    expect(isLowEnergyDay('2026-12-04')).toBe(false);
    setLowEnergyDay('2026-12-03', false);
    expect(isLowEnergyDay('2026-12-03')).toBe(false);
  });
});
