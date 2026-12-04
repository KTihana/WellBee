import { describe, expect, it } from 'vitest';
import type { PeriodInput } from './period.ts';
import { buildPeriodReview, delta, mergeWeights, periodRange, supplementAdherence } from './period.ts';

const base = { createdAt: '', updatedAt: '' };
const empty = (today: string): PeriodInput => ({ today, food: [], water: [], sleep: [], mood: [], workouts: [], activity: [], body: [], periods: [], cycleDays: [], readings: [], labs: [], supplements: [], calItems: [], completions: [], goals: [], experiments: [] });
const row = (r: ReturnType<typeof buildPeriodReview>, k: string) => r.rows.find((x) => x.key === k);
const TODAY = '2026-11-12'; // Thursday

describe('periodRange', () => {
  it('week: Monday to Sunday, the running week stops at today, previous week is full', () => {
    const r = periodRange('week', TODAY);
    expect([r.from, r.to, r.upTo, r.days, r.running]).toEqual(['2026-11-09', '2026-11-15', TODAY, 4, true]);
    expect([r.prevFrom, r.prevTo]).toEqual(['2026-11-02', '2026-11-08']);
    const p = periodRange('week', TODAY, -2);
    expect([p.from, p.to, p.running]).toEqual(['2026-10-26', '2026-11-01', false]);
  });
  it('month: calendar month, any past month, across a year end', () => {
    const r = periodRange('month', TODAY);
    expect([r.from, r.to, r.upTo, r.prevFrom, r.prevTo]).toEqual(['2026-11-01', '2026-11-30', TODAY, '2026-10-01', '2026-10-31']);
    const p = periodRange('month', '2026-02-10', -3);
    expect([p.from, p.to, p.prevFrom, p.prevTo]).toEqual(['2025-11-01', '2025-11-30', '2025-10-01', '2025-10-31']);
  });
});

describe('delta', () => {
  it('needs enough data on both sides and a real change', () => {
    expect(delta(450, 432, 5, 5, 'min')).toEqual({ dir: 'up', amount: 18, unit: 'min' });
    expect(delta(450, 432, 2, 5, 'min')).toBeUndefined();
    expect(delta(450, 432, 5, 2, 'min')).toBeUndefined();
    expect(delta(432, 432, 5, 5, 'min')).toBeUndefined();
    expect(delta(1800, 1780, 5, 5, 'kcal', 0, 49)).toBeUndefined();
  });
});

describe('buildPeriodReview', () => {
  it('shows nothing for an empty period (only areas with data)', () => {
    expect(buildPeriodReview(empty(TODAY), periodRange('week', TODAY)).rows).toEqual([]);
  });

  it('sleep: average, nights, quality and the arrow against the week before', () => {
    const i = empty(TODAY);
    const night = (date: string, durationMin: number, quality?: 1 | 2 | 3 | 4 | 5) => ({ ...base, id: date, date, durationMin, quality });
    i.sleep = [night('2026-11-02', 420), night('2026-11-03', 430), night('2026-11-04', 440), night('2026-11-10', 450, 4), night('2026-11-11', 460, 4), night('2026-11-12', 470, 5)] as never;
    const r = buildPeriodReview(i, periodRange('week', TODAY));
    expect(row(r, 'sleep')).toMatchObject({ vals: { min: 460, nights: 3, quality: 4.3 }, delta: { dir: 'up', amount: 30, unit: 'min' } });
    // a past week has no arrow when the week before has too little
    expect(row(buildPeriodReview(i, periodRange('week', TODAY, -1)), 'sleep')?.delta).toBeUndefined();
  });

  it('workouts done vs planned, sets done vs total and exercises', () => {
    const i = empty(TODAY);
    i.calItems = [{ ...base, id: 'w', title: 'Strength', type: 'workout', recurrence: { kind: 'weekdays', startDate: '2026-11-01', days: [1, 3, 4] } }] as never;
    i.completions = [{ ...base, id: 'c1', itemId: 'w', date: '2026-11-09', status: 'done' }, { ...base, id: 'c2', itemId: 'w', date: '2026-11-11', status: 'skipped' }] as never;
    i.workouts = [{ ...base, id: 'a', date: '2026-11-09', durationMin: 40, kind: 'strength', title: 'S', exercises: [{ name: 'Squat', sets: [{ done: true }, { done: true }, { done: false }] }, { name: 'Plank', sets: [{ done: false }] }] }] as never;
    const r = buildPeriodReview(i, periodRange('week', TODAY));
    expect(row(r, 'workoutsPlanned')?.vals).toMatchObject({ done: 1, planned: 2, min: 40 }); // Mon done, Wed skipped (not counted), Thu pending
    expect(row(r, 'sets')?.vals).toEqual({ sets: 2, of: 4, exercises: 1 });
  });

  it('supplements taken vs expected, ignoring stopped ones after their stop date', () => {
    const i = empty(TODAY);
    i.supplements = [{ ...base, id: 's1', name: 'D3', dose: 1, doseUnit: 'g', timesOfDay: ['morning'], schedule: { kind: 'everyNDays', startDate: '2026-11-01', interval: 1 }, ownedOn: '2026-11-01', inventoryItemId: 'x' }, { ...base, id: 's2', name: 'Old', dose: 1, doseUnit: 'g', timesOfDay: ['morning'], schedule: { kind: 'everyNDays', startDate: '2026-11-01', interval: 1 }, ownedOn: '2026-11-01', stoppedOn: '2026-11-09', inventoryItemId: 'y' }] as never;
    i.completions = ['2026-11-09', '2026-11-10', '2026-11-12'].map((date, n) => ({ ...base, id: `c${n}`, itemId: 's1', date, status: 'done' })) as never;
    expect(supplementAdherence(i, '2026-11-09', TODAY)).toEqual({ taken: 3, expected: 4 + 1 });
  });

  it('weight: every reading counts, same-day too; the arrow is against the last reading before the period', () => {
    const body = [{ id: 'b1', date: '2026-11-03', weightKg: 61 }, { id: 'b2', date: '2026-11-10', weightKg: 60.5 }] as never[];
    const ch = (entityId: string, to: number, at: string) => ({ store: 'bodyLog', entityId, field: 'weightKg', to, at, day: at.slice(0, 10) });
    const w = mergeWeights(body, [ch('b2', 60.9, '2026-11-10T07:00:00Z'), ch('b2', 60.5, '2026-11-10T21:00:00Z')]);
    expect(w).toEqual([{ day: '2026-11-03', value: 61 }, { day: '2026-11-10', value: 60.9 }, { day: '2026-11-10', value: 60.5 }]);
    const i = { ...empty(TODAY), weights: w };
    const r = buildPeriodReview(i, periodRange('week', TODAY));
    expect(row(r, 'weight')).toMatchObject({ vals: { kg: 60.5, n: 2, min: 60.5, max: 60.9 }, delta: { dir: 'down', amount: 0.5, unit: 'kg' } });
  });

  it('cycle, readings, labs and goals appear only with data', () => {
    const i = empty(TODAY);
    i.periods = [{ ...base, id: 'p', start: '2026-11-10' }] as never;
    i.cycleDays = [{ ...base, id: 'd1', date: '2026-11-10', flow: 3, cramps: 2, flowColour: 'dark', symptoms: ['cramps', 'headache'] }, { ...base, id: 'd2', date: '2026-11-11', flow: 2, cramps: 1, flowColour: 'dark', symptoms: ['cramps'] }] as never;
    i.readings = [{ ...base, id: 'r1', date: '2026-11-10', time: '08:00', kind: 'bp', sys: 120, dia: 80, pulse: 70 }, { ...base, id: 'r2', date: '2026-11-11', time: '08:00', kind: 'bp', sys: 110, dia: 70 }, { ...base, id: 'r3', date: '2026-11-11', time: '09:00', kind: 'temp', value: 36.8 }] as never;
    i.labs = [{ ...base, id: 'l', date: '2026-11-11', results: [{ analyte: 'ferritin', value: 5, unit: 'ng/mL' }], attachmentPhotoIds: [] }] as never;
    i.goals = [{ ...base, id: 'g', kind: 'weight', target: 60, milestones: [{ id: 'm', value: 61, doneOn: '2026-11-10' }] }] as never;
    const r = buildPeriodReview(i, periodRange('week', TODAY));
    expect(row(r, 'cycle')?.vals).toMatchObject({ started: 1, flowDays: 2, flow: 3, cramps: 2, colour: 'dark', symptoms: ['cramps', 'headache'] });
    expect(row(r, 'bp')?.vals).toMatchObject({ sys: 115, dia: 75, n: 2 });
    expect(row(r, 'temp')?.vals).toMatchObject({ c: 36.8, n: 1 });
    expect(row(r, 'labs')?.vals.reports).toBe(1);
    expect(row(r, 'goals')?.vals.n).toBe(1);
    expect(row(r, 'glucose')).toBeUndefined();
    expect(row(buildPeriodReview(i, periodRange('week', TODAY, -1)), 'cycle')).toBeUndefined();
  });

  it('meditation and cold sessions appear with counts and minutes', () => {
    const i = empty(TODAY);
    i.practice = [{ ...base, id: 'a', kind: 'meditation', date: '2026-11-10', seconds: 600, source: 'timer' }, { ...base, id: 'b', kind: 'meditation', date: '2026-11-11', seconds: 900, source: 'timer' }, { ...base, id: 'c', kind: 'cold', date: '2026-11-11', seconds: 60, source: 'timer' }] as never;
    const r = buildPeriodReview(i, periodRange('week', TODAY));
    expect(row(r, 'meditation')?.vals).toEqual({ n: 2, min: 25, days: 2 });
    expect(row(r, 'cold')?.vals).toMatchObject({ n: 1 });
  });
});
