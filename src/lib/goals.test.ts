import { describe, expect, it } from 'vitest';
import type { UserGoal } from './db/goal-entities.ts';
import { currentValue, milestoneDone, newlyReached, progressOf, suggestMilestones, type GoalData } from './goals.ts';

const base = { id: 'g', createdAt: '', updatedAt: '' };
const data = (o: Partial<GoalData> = {}): GoalData => ({ body: [], activity: [], workouts: [], sleep: [], today: '2026-11-12', ...o });

describe('suggestMilestones', () => {
  it('weight loss: even steps down, ends at the target', () => {
    expect(suggestMilestones('weight', 74, 68)).toEqual([72, 70, 68]);
  });
  it('weight gain goes up', () => { expect(suggestMilestones('weight', 60, 63)).toEqual([61.5, 63]); });
  it('steps fall back to a typical start and end at the target', () => {
    const v = suggestMilestones('steps', undefined, 8000);
    expect(v[v.length - 1]).toBe(8000);
    expect(v.length).toBeLessThanOrEqual(4);
    expect(v.every((x, i) => i === 0 || x > v[i - 1])).toBe(true);
  });
  it('workouts per week count up', () => { expect(suggestMilestones('workouts', 1, 3)).toEqual([2, 3]); });
  it('nothing for a custom goal or when start equals target', () => {
    expect(suggestMilestones('custom', 0, 10)).toEqual([]);
    expect(suggestMilestones('weight', 70, 70)).toEqual([]);
  });
});

describe('currentValue', () => {
  it('weight = latest weigh-in; steps = average of logged days in the last 7; workouts = sessions in 7 days', () => {
    const d = data({
      body: [{ date: '2026-11-01', weightKg: 74, updatedAt: 'a' }, { date: '2026-11-10', weightKg: 72.5, updatedAt: 'b' }],
      activity: [{ date: '2026-11-11', steps: 6000 }, { date: '2026-11-12', steps: 8000 }, { date: '2026-10-01', steps: 20000 }] as never,
      workouts: [{ date: '2026-11-08' }, { date: '2026-11-12' }, { date: '2026-10-01' }] as never,
    });
    expect(currentValue('weight', d)).toBe(72.5);
    expect(currentValue('steps', d)).toBe(7000);
    expect(currentValue('workouts', d)).toBe(2);
    expect(currentValue('sleep', d)).toBeUndefined();
    expect(currentValue('custom', d)).toBeUndefined();
  });
  it('sleep = average night minutes', () => {
    const s = [{ date: '2026-11-11', durationMin: 420 }, { date: '2026-11-12', durationMin: 480 }] as never;
    expect(currentValue('sleep', data({ sleep: s }))).toBe(450);
  });
});

describe('milestone auto-tick', () => {
  const goal: UserGoal = { ...base, kind: 'weight', start: 74, target: 68, milestones: [{ id: 'a', value: 72 }, { id: 'b', value: 70 }, { id: 'c', value: 68 }] };
  it('weight going down ticks the milestones it has passed', () => {
    expect(newlyReached(goal, 71)).toEqual(['a']);
    expect(newlyReached(goal, 69.5)).toEqual(['a', 'b']);
    expect(newlyReached(goal, 75)).toEqual([]);
  });
  it('ticks stay once marked, even if the number drifts back', () => {
    const g = { ...goal, milestones: [{ id: 'a', value: 72, doneOn: '2026-11-01' }, ...goal.milestones.slice(1)] };
    expect(newlyReached(g, 73)).toEqual([]);
    expect(milestoneDone(g, g.milestones[0], 73)).toBe(true);
    expect(progressOf(g, 73).done).toBe(1);
  });
  it('steps going up', () => {
    const g: UserGoal = { ...base, kind: 'steps', start: 5000, target: 8000, milestones: [{ id: 'a', value: 6000 }, { id: 'b', value: 8000 }] };
    expect(newlyReached(g, 6500)).toEqual(['a']);
    expect(newlyReached(g, undefined)).toEqual([]);
  });
  it('a custom goal is never auto-ticked', () => {
    const g: UserGoal = { ...base, kind: 'custom', milestones: [{ id: 'a', label: 'Run 5k' }, { id: 'b', label: 'Run 10k', doneOn: '2026-11-02' }] };
    expect(newlyReached(g, 100)).toEqual([]);
    expect(progressOf(g, undefined)).toEqual({ done: 1, total: 2, fraction: 0.5 });
  });
});

describe('progressOf', () => {
  it('measurable goals fill from the real number', () => {
    const g: UserGoal = { ...base, kind: 'weight', start: 80, target: 70, milestones: [{ id: 'a', value: 75 }, { id: 'b', value: 70 }] };
    expect(progressOf(g, 76)).toEqual({ done: 0, total: 2, fraction: 0.4 });
    expect(progressOf(g, 69)).toMatchObject({ done: 2, fraction: 1 });
    expect(progressOf(g, 85).fraction).toBe(0);
  });
});
