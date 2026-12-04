import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildModel } from './cycle.ts';
import { EVIDENCE, phaseAdjustments, shiftTime, type PlanLike } from './phase-plan.ts';
import { addDays } from './recurrence.ts';

const TODAY = '2026-11-20';
// four 28-day cycles; the last period started `ago` days before today
const model = (ago: number) => {
  const last = addDays(TODAY, -ago);
  const spans = [0, 1, 2, 3].map((i) => { const start = addDays(last, -28 * i); return { start, end: addDays(start, 4) }; });
  return buildModel(spans, TODAY);
};
const run: PlanLike = { id: 'r', type: 'workout', time: '18:00', done: false };
const wind: PlanLike = { id: 'w', type: 'custom', time: '22:00', done: false, windDown: true };
const base = { today: TODAY, paused: false, items: [run, wind] };

describe('phaseAdjustments', () => {
  it('shows nothing without cycle data or while pregnant', () => {
    expect(phaseAdjustments({ ...base, model: buildModel([], TODAY) })).toEqual([]);
    expect(phaseAdjustments({ ...base, model: model(24), paused: true })).toEqual([]);
  });
  it('mid-cycle: no change', () => {
    expect(phaseAdjustments({ ...base, model: model(10) })).toEqual([]);
  });
  it('late luteal: a lighter variant of the workout only', () => {
    const adj = phaseAdjustments({ ...base, model: model(25) });
    expect(adj.map((a) => [a.kind, a.itemId, a.reason])).toEqual([['lighter', 'r', 'lateLuteal']]);
  });
  it('heavy flow day beats the phase reason; light flow does not trigger', () => {
    expect(phaseAdjustments({ ...base, model: model(1), flowToday: 3 }).find((a) => a.kind === 'lighter')?.reason).toBe('heavyFlow');
    expect(phaseAdjustments({ ...base, model: model(1), flowToday: 1 }).some((a) => a.kind === 'lighter')).toBe(false);
  });
  it('period day adds one iron meal idea', () => {
    const adj = phaseAdjustments({ ...base, model: model(1) });
    expect(adj.filter((a) => a.kind === 'ironMeal')).toHaveLength(1);
  });
  it('short night moves the wind-down 15 min earlier; a full night does not', () => {
    const short = phaseAdjustments({ ...base, model: model(10), sleepMin: 360 });
    expect(short).toHaveLength(1);
    expect(short[0]).toMatchObject({ kind: 'windDown', itemId: 'w', time: '21:45' });
    expect(phaseAdjustments({ ...base, model: model(10), sleepMin: 450 })).toEqual([]);
  });
  it('ticked items are left alone', () => {
    const items = [{ ...run, done: true }, { ...wind, done: true }];
    expect(phaseAdjustments({ ...base, items, model: model(25), sleepMin: 300 })).toEqual([]);
  });
  it('never touches items other than workouts / the wind-down', () => {
    const items: PlanLike[] = [{ id: 's', type: 'skincare', time: '21:00', done: false }];
    expect(phaseAdjustments({ ...base, items, model: model(25), sleepMin: 300 })).toEqual([]);
  });
});

describe('shiftTime', () => {
  it('subtracts minutes and clamps at midnight', () => {
    expect(shiftTime('22:00', 15)).toBe('21:45');
    expect(shiftTime('00:10', 15)).toBe('00:00');
    expect(shiftTime('08:05', 15)).toBe('07:50');
  });
});

describe('evidence labels', () => {
  const load = (f: string) => (JSON.parse(readFileSync(`docs/evidence/${f}.json`, 'utf8')).items as { id: string; grade: { badge: string } }[]);
  const items = new Map([...load('baseline'), ...load('research')].map((i) => [i.id, i.grade.badge.toLowerCase()]));
  it('every label is the grade of a real docs/evidence entry', () => {
    for (const [k, ref] of Object.entries(EVIDENCE)) { expect(items.has(ref.id), k).toBe(true); expect(items.get(ref.id), k).toBe(ref.level); }
  });
});
