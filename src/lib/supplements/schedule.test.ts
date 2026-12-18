import { describe, expect, it } from 'vitest';
import { buildHourlySupplementPlan } from './schedule.ts';

type SlotTime = 'morning' | 'noon' | 'evening' | 'bed';
const item = (name: string, opts: { timesOfDay?: SlotTime[]; withFood?: boolean } = {}) => ({
  s: { name, timesOfDay: opts.timesOfDay ?? (['morning'] as SlotTime[]), withFood: opts.withFood ?? false },
});

describe('buildHourlySupplementPlan', () => {
  it('separates thyroid, iron+vitC, zinc, calcium, and magnesium into safe hour blocks', () => {
    const { groups, hasSpacing } = buildHourlySupplementPlan([
      item('Levothyroxine'),
      item('Iron bisglycinate'),
      item('Vitamin C'),
      item('Zinc', { withFood: true }),
      item('Vitamin D3 + K2', { withFood: true }),
      item('Calcium', { withFood: true }),
      item('Magnesium glycinate', { timesOfDay: ['evening'] }),
    ]);

    expect(hasSpacing).toBe(true);
    expect(groups.map((g) => g.timeLabel)).toEqual(['07:00', '11:00', '13:00', '14:00', '17:00', '21:00']);
    expect(groups[0].rows.map((r) => r.s.name)).toEqual(['Levothyroxine']);
    expect(groups[1].rows.map((r) => r.s.name)).toEqual(['Iron bisglycinate', 'Vitamin C']);
    expect(groups[2].rows.map((r) => r.s.name)).toEqual(['Vitamin D3 + K2']);
    expect(groups[3].rows.map((r) => r.s.name)).toEqual(['Zinc']);
    expect(groups[4].rows.map((r) => r.s.name)).toEqual(['Calcium']);
    expect(groups[5].rows.map((r) => r.s.name)).toEqual(['Magnesium glycinate']);
  });

  it('places iron at 08:00 and zinc at 13:00 when no thyroid med is present', () => {
    const { groups, hasSpacing } = buildHourlySupplementPlan([
      item('Iron'),
      item('Zinc'),
      item('Magnesium', { timesOfDay: ['evening'] }),
    ]);

    expect(hasSpacing).toBe(true);
    expect(groups.map((g) => g.timeLabel)).toEqual(['08:00', '13:00', '21:00']);
    expect(groups[0].rows.map((r) => r.s.name)).toEqual(['Iron']);
    expect(groups[1].rows.map((r) => r.s.name)).toEqual(['Zinc']);
    expect(groups[2].rows.map((r) => r.s.name)).toEqual(['Magnesium']);
  });

  it('keeps simple non-conflicting stacks compact', () => {
    const { groups } = buildHourlySupplementPlan([
      item('Vitamin D3 + K2', { withFood: true }),
      item('Omega-3', { withFood: true }),
      item('Magnesium glycinate', { timesOfDay: ['evening'] }),
    ]);

    expect(groups.map((g) => g.timeLabel)).toEqual(['13:00', '21:00']);
    expect(groups[0].rows).toHaveLength(2);
    expect(groups[1].rows).toHaveLength(1);
  });
});
