import { describe, expect, it } from 'vitest';
import { extractCoachActions } from './coachActions.ts';

describe('extractCoachActions', () => {
  it('strips wellbee-actions block and returns parsed actions', () => {
    const raw = `Logged your breakfast and water!\n\n\`\`\`wellbee-actions\n[{"kind":"food","name":"Oatmeal","meal":"breakfast","grams":200,"kcal":260},{"kind":"water","ml":500}]\n\`\`\``;
    const res = extractCoachActions(raw);
    expect(res.cleanText).toBe('Logged your breakfast and water!');
    expect(res.actions).toHaveLength(2);
    expect(res.actions[0]).toMatchObject({ kind: 'food', name: 'Oatmeal', kcal: 260 });
    expect(res.actions[1]).toMatchObject({ kind: 'water', ml: 500 });
  });

  it('returns plain reply when no action block is present', () => {
    const res = extractCoachActions('You are doing great this week.');
    expect(res.cleanText).toBe('You are doing great this week.');
    expect(res.actions).toEqual([]);
  });
});
