import { describe, expect, it } from 'vitest';
import { buildPlanPrompt, parsePlanResponse } from './planAi.ts';

describe('planAi', () => {
  it('parses skincare plan adjustments and drops invalid actions safely', () => {
    const raw = '```json\n' + JSON.stringify({
      reply: 'Switched tonight to a gentle Recovery night so your skin can rest.',
      actions: [
        { type: 'skin_set_night', date: '2026-12-04', night: 'C', label: 'Set tonight to Recovery night' },
        { type: 'skin_set_level', level: 'gentle', label: 'Switch to Gentle level' },
        { type: 'skin_set_level', level: 'invalid-level', label: 'Ignored' },
      ],
    }) + '\n```';

    const res = parsePlanResponse(raw, '2026-12-04');
    expect(res.reply).toContain('Recovery');
    expect(res.actions).toHaveLength(2);
    expect(res.actions[0]).toEqual({ type: 'skin_set_night', date: '2026-12-04', night: 'C', label: 'Set tonight to Recovery night' });
    expect(res.actions[1]).toEqual({ type: 'skin_set_level', level: 'gentle', label: 'Switch to Gentle level' });
  });

  it('parses hair, teeth, and fitness actions', () => {
    const raw = JSON.stringify({
      reply: 'Moved wash day to Saturday and switched to flexible mode.',
      actions: [
        { type: 'hair_wash_on', date: '2026-12-06', label: 'Move wash day to Sat' },
        { type: 'hair_set_mode', mode: 'log', label: 'Switch to When I wash' },
        { type: 'teeth_set_steps', slot: 'pm', steps: ['brush', 'interdental'], label: 'Keep evening simple' },
        { type: 'fitness_add_steps', steps: 4000, date: '2026-12-04', label: '+4,000 steps' },
      ],
    });
    const res = parsePlanResponse(raw, '2026-12-04');
    expect(res.actions).toHaveLength(4);
    expect(res.actions[0].type).toBe('hair_wash_on');
    expect(res.actions[2].type).toBe('teeth_set_steps');
  });

  it('builds calm zero-overwhelm domain prompts in EN and HR', () => {
    const p = buildPlanPrompt('hair', 'Pomakni pranje na petak', 'Mode: plan, wash every 3 days', '2026-12-04', 'hr');
    expect(p).toContain('Croatian');
    expect(p).toContain('hair_wash_on');
    expect(p).toContain('zero-overwhelm');
  });
});
