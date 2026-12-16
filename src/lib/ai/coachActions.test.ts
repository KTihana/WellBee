import { describe, expect, it } from 'vitest';
import { extractCoachActions } from './coachActions.ts';
import { normalizeNutrientMap } from './nutrients.ts';

describe('extractCoachActions', () => {
  it('strips wellbee-actions block and returns parsed actions', () => {
    const raw = `Logged your breakfast and water!\n\n\`\`\`wellbee-actions\n[{"kind":"food","name":"Oatmeal","meal":"breakfast","grams":200,"kcal":260,"nutrients":{"b12":0.75,"fe":2.4}},{"kind":"water","ml":500}]\n\`\`\``;
    const res = extractCoachActions(raw);
    expect(res.cleanText).toBe('Logged your breakfast and water!');
    expect(res.actions).toHaveLength(2);
    expect(res.actions[0]).toMatchObject({ kind: 'food', name: 'Oatmeal', kcal: 260, nutrients: { b12: 0.75, fe: 2.4 } });
    expect(res.actions[1]).toMatchObject({ kind: 'water', ml: 500 });
  });

  it('returns plain reply when no action block is present', () => {
    const res = extractCoachActions('You are doing great this week.');
    expect(res.cleanText).toBe('You are doing great this week.');
    expect(res.actions).toEqual([]);
  });
});

describe('normalizeNutrientMap', () => {
  it('maps vitamin and mineral aliases to canonical WellBee keys', () => {
    expect(normalizeNutrientMap({
      iron: 4.2,
      calcium: 240,
      zinc: 3,
      vitamin_b12: 0.75,
      vitaminD: 1.5,
      fiber: 5,
    })).toEqual({
      fe: 4.2,
      ca: 240,
      zn: 3,
      b12: 0.75,
      vitD: 1.5,
      fibre: 5,
    });
  });
});
