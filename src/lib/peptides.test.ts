import { describe, expect, it } from 'vitest';
import type { BodyEntry, HomeReading } from './db/entities.ts';
import type { CheckRec, DoseRec, PeptideRec, VialRec } from './db/peptide-entities.ts';
import { activeVial, concentrationMgPerMl, dosesLeft, effectCounts, mgUsed, nextDose, nextSite, peptidesForReport, peptideSummary, pregnancyWarn, ROTATION, supplyNotes, vitalsSince } from './peptides.ts';

const dose = (i: number, date: string, mg: number, o: Partial<DoseRec> = {}): DoseRec => ({ id: `d${i}`, kind: 'dose', peptideId: 'p1', date, time: '08:00', mg, createdAt: `${date}T08:00:00Z`, updatedAt: `${date}T08:00:00Z`, ...o });
const vial = (o: Partial<VialRec> = {}): VialRec => ({ id: 'v1', kind: 'vial', peptideId: 'p1', strengthMg: 10, createdAt: '2026-10-01T00:00:00Z', updatedAt: '2026-10-01T00:00:00Z', ...o });
const t = (k: string, o?: Record<string, unknown>) => (o ? `${k}:${JSON.stringify(o)}` : k);

describe('site rotation', () => {
  it('starts at the first site and then moves to a different area and side', () => {
    expect(nextSite([])).toBe(ROTATION[0]);
    expect(nextSite(['abdomenL'])).toBe('thighR');
    expect(nextSite(['thighR', 'abdomenL'])).toBe('armL');
  });
  it('after all six it picks the one used longest ago, and ignores doses without a site', () => {
    const six = ['armR', 'thighL', 'abdomenR', 'armL', 'thighR', 'abdomenL'] as const; // newest first
    expect(nextSite(six)).toBe('abdomenL');
    expect(nextSite([undefined, 'abdomenL', undefined])).toBe('thighR');
  });
  it('never repeats the last site while another is free', () => {
    const recent: ('abdomenL')[] = ['abdomenL'];
    expect(nextSite(recent)).not.toBe('abdomenL');
  });
});

describe('vial maths', () => {
  it('concentration is strength over water, and unknown without both', () => {
    expect(concentrationMgPerMl(10, 2)).toBe(5);
    expect(concentrationMgPerMl(5, 3)).toBe(1.667);
    expect(concentrationMgPerMl(10, undefined)).toBeNull();
    expect(concentrationMgPerMl(10, 0)).toBeNull();
  });
  it('counts doses left at the usual dose, from the doses logged against the vial', () => {
    const v = vial();
    const ds = [dose(1, '2026-11-01', 2, { vialId: 'v1' }), dose(2, '2026-11-08', 2, { vialId: 'v1' }), dose(3, '2026-11-09', 9, { vialId: 'other' })];
    expect(mgUsed(v, ds)).toBe(4);
    expect(dosesLeft(v, ds)).toBe(3);
  });
  it('is unknown without a usual dose, never negative, ignores removed doses', () => {
    expect(dosesLeft(vial(), [])).toBeNull();
    const over = [dose(1, '2026-11-01', 6, { vialId: 'v1' }), dose(2, '2026-11-08', 6, { vialId: 'v1' }), dose(3, '2026-11-09', 6, { vialId: 'v1', deletedAt: '2026-11-09T09:00:00Z' })];
    expect(dosesLeft(vial(), over)).toBe(0);
  });
  it('picks the newest open vial', () => {
    const vs = [vial({ id: 'a', openedOn: '2026-09-01' }), vial({ id: 'b', openedOn: '2026-10-01' }), vial({ id: 'c', openedOn: '2026-11-01', finishedOn: '2026-11-05' })];
    expect(activeVial(vs, 'p1')?.id).toBe('b');
  });
  it('notes low supply, empty, expiring, expired and fridge', () => {
    const ds = [dose(1, '2026-11-01', 4, { vialId: 'v1' }), dose(2, '2026-11-08', 4, { vialId: 'v1' })];
    expect(supplyNotes([vial()], ds, '2026-11-13')).toEqual([{ kind: 'empty', vialId: 'v1' }]);
    const ds2 = [dose(1, '2026-11-01', 1, { vialId: 'v1' })];
    expect(supplyNotes([vial()], ds2, '2026-11-13')).toEqual([]); // 9 mg left, 9 doses
    const ds3 = [dose(1, '2026-11-01', 2, { vialId: 'v1' }), dose(2, '2026-11-08', 2, { vialId: 'v1' }), dose(3, '2026-11-09', 2, { vialId: 'v1' })];
    const low = supplyNotes([vial()], ds3, '2026-11-13');
    expect(low.map((n) => n.kind)).toEqual(['low']);
    expect('left' in low[0] && low[0].left).toBe(2);
    expect(supplyNotes([vial({ expiresOn: '2026-11-20', fridge: true, openedOn: '2026-11-01' })], ds2, '2026-11-13').map((n) => n.kind)).toEqual(['expiring', 'fridge']);
    expect(supplyNotes([vial({ expiresOn: '2026-11-01' })], ds2, '2026-11-13').map((n) => n.kind)).toEqual(['expired']);
    expect(supplyNotes([vial({ finishedOn: '2026-11-10', expiresOn: '2026-11-01' })], ds2, '2026-11-13')).toEqual([]);
  });
});

describe('schedule', () => {
  // 2026-11-13 is a Friday (ISO 5)
  it('no schedule and no dose: nothing; no weekday: a week after the last dose', () => {
    expect(nextDose(undefined, undefined, '2026-11-13')).toBeNull();
    expect(nextDose('2026-11-08', undefined, '2026-11-13')).toEqual({ date: '2026-11-15', state: 'later', days: 2 });
    expect(nextDose('2026-11-05', undefined, '2026-11-13')).toEqual({ date: '2026-11-12', state: 'overdue', days: 1 });
  });
  it('on her weekday: first such day at least four days after the last dose', () => {
    expect(nextDose('2026-11-06', 5, '2026-11-13')).toEqual({ date: '2026-11-13', state: 'today', days: 0 });
    expect(nextDose('2026-11-13', 5, '2026-11-13')).toEqual({ date: '2026-11-20', state: 'later', days: 7 });
    expect(nextDose('2026-11-11', 5, '2026-11-13')).toEqual({ date: '2026-11-20', state: 'later', days: 7 }); // a dose two days early does not make Friday due again
    expect(nextDose('2026-10-30', 5, '2026-11-13')?.state).toBe('overdue');
    expect(nextDose(undefined, 7, '2026-11-13')).toEqual({ date: '2026-11-15', state: 'later', days: 2 });
  });
  it('warns about pregnancy only when trying or pregnant', () => {
    expect(pregnancyWarn('trying')).toBe(true); expect(pregnancyWarn('pregnant')).toBe(true); expect(pregnancyWarn('off')).toBe(false); expect(pregnancyWarn(undefined)).toBe(false);
  });
});

const check = (i: number, doseId: string, effects: CheckRec['effects']): CheckRec => ({ id: `c${i}`, kind: 'check', doseId, date: '2026-11-01', effects, createdAt: '', updatedAt: '' });
describe('side-effect checks and vitals', () => {
  it('counts each effect by level, most common first', () => {
    const c = effectCounts([check(1, 'd1', { nausea: 'mild', fatigue: 'mild' }), check(2, 'd2', { nausea: 'strong' }), check(3, 'd3', {}), check(4, 'd4', { nausea: 'mild' })]);
    expect(c[0]).toEqual({ effect: 'nausea', mild: 2, strong: 1 });
    expect(c[1]).toEqual({ effect: 'fatigue', mild: 1, strong: 0 });
    expect(c).toHaveLength(2);
  });
  const body = (date: string, w: number): BodyEntry => ({ id: date, date, weightKg: w, source: 'manual', createdAt: '', updatedAt: '' } as never);
  const pulse = (date: string, v: number, resting = true): HomeReading => ({ id: `p${date}${v}`, date, time: '07:00', kind: 'pulse', value: v, resting, createdAt: '', updatedAt: '' } as never);
  const bp = (date: string, sys: number, dia: number): HomeReading => ({ id: `b${date}`, date, time: '07:00', kind: 'bp', sys, dia, createdAt: '', updatedAt: '' } as never);
  it('weight, resting pulse and blood pressure: value at the first dose against the latest', () => {
    const ds = [dose(1, '2026-10-20', 2), dose(2, '2026-11-10', 4)];
    const v = vitalsSince(ds, [body('2026-10-10', 64), body('2026-10-19', 63), body('2026-11-12', 61.5)], [pulse('2026-10-18', 68), pulse('2026-11-12', 74), pulse('2026-11-12', 99, false), bp('2026-10-18', 118, 76), bp('2026-11-12', 122, 80)]);
    expect(v.weight).toMatchObject({ start: 63, now: 61.5, change: -1.5 });
    expect(v.pulse).toMatchObject({ start: 68, now: 74, change: 6 });
    expect(v.bp).toMatchObject({ start: '118/76', now: '122/80', sys: 4, dia: 4 });
  });
  it('needs two different days and at least one dose', () => {
    expect(vitalsSince([], [body('2026-10-10', 64), body('2026-11-10', 63)], []).weight).toBeNull();
    expect(vitalsSince([dose(1, '2026-10-20', 2)], [body('2026-10-10', 64)], []).weight).toBeNull();
  });
});

describe('doctor report', () => {
  const peptides: PeptideRec[] = [{ id: 'p1', kind: 'peptide', preset: 'retatrutide', name: 'Retatrutide', createdAt: '', updatedAt: '' }];
  const doses = [dose(1, '2026-10-01', 2, { site: 'abdomenL' }), dose(2, '2026-10-08', 2, { site: 'thighR' }), dose(3, '2026-11-05', 4, { site: 'armL' })];
  const data = { peptides, doses, checks: [check(1, 'd3', { nausea: 'mild' })], vials: [], body: [], readings: [] };
  it('is empty without a dose in the period (and for removed doses)', () => {
    expect(peptidesForReport(data, { from: '2026-01-01', to: '2026-09-30' }, t, 'en')).toEqual([]);
    expect(peptidesForReport({ ...data, doses: doses.map((d) => ({ ...d, deletedAt: 'x' })) }, { from: '2026-01-01', to: '2026-12-31' }, t, 'en')).toEqual([]);
  });
  it('lists the doses of the period only, with the checks of those doses', () => {
    const b = peptidesForReport(data, { from: '2026-11-01', to: '2026-11-13' }, t, 'en');
    const table = b.find((x) => x.t === 'table');
    expect(table && table.t === 'table' && table.rows).toEqual([['5 Nov 2026', '08:00', '4', 'pept.site.armL']]);
    expect(b.some((x) => x.t === 'list' && x.items[0].startsWith('pept.effect.nausea'))).toBe(true);
    expect(JSON.stringify(b)).toContain('1 Oct 2026'); // "started" is the first dose ever
  });
  it('summary row: count, mg range and the last dose', () => {
    const r = peptideSummary(data, { from: '2026-10-01', to: '2026-11-13' }, t, 'en');
    expect(r).toHaveLength(1);
    expect(r[0][1]).toContain('"count":3');
    expect(r[0][1]).toContain('2–4 mg');
    expect(peptideSummary(data, { from: '2026-01-01', to: '2026-01-31' }, t, 'en')).toEqual([]);
  });
});

import { FIGURE_CENTRE, SITE_SPOT, SITES, siteSide } from './peptides.ts';
describe('body outline side mapping', () => {
  it('her left sites are on the viewer\'s right of a front view, her right sites on the left, mirrored exactly', () => {
    for (const s of SITES) {
      const left = siteSide(s) === 'left';
      expect(left ? SITE_SPOT[s].x > FIGURE_CENTRE : SITE_SPOT[s].x < FIGURE_CENTRE).toBe(true);
      const twin = s.replace(/[LR]$/, left ? 'R' : 'L') as typeof s;
      expect(SITE_SPOT[twin].x).toBe(2 * FIGURE_CENTRE - SITE_SPOT[s].x);
      expect(SITE_SPOT[twin].y).toBe(SITE_SPOT[s].y);
    }
  });
});

import { dosesInPlan, drawVolume, newTrialPlan, plannedMg, planTable, trialSteps } from './peptides.ts';
describe('trial step-up plan', () => {
  it('phase 3 steps per target: 2 mg start, one step every four weeks', () => {
    expect(trialSteps(4)).toEqual([2, 4]);
    expect(trialSteps(9)).toEqual([2, 4, 6, 9]);
    expect(trialSteps(12)).toEqual([2, 4, 6, 9, 12]);
  });
  it('week table: four weeks per step, the last step runs on', () => {
    expect(planTable(trialSteps(4))).toEqual([{ mg: 2, from: 1, to: 4 }, { mg: 4, from: 5 }]);
    expect(planTable(trialSteps(9))).toEqual([{ mg: 2, from: 1, to: 4 }, { mg: 4, from: 5, to: 8 }, { mg: 6, from: 9, to: 12 }, { mg: 9, from: 13 }]);
    expect(planTable(trialSteps(12)).at(-1)).toEqual({ mg: 12, from: 17 });
  });
  it('the next planned dose follows the number of doses taken and stops at the target', () => {
    const plan = newTrialPlan(12, '2026-11-01');
    const seq = [0, 1, 3, 4, 7, 8, 12, 15, 16, 17, 40].map((n) => plannedMg(plan, n));
    expect(seq).toEqual([2, 2, 2, 4, 4, 6, 9, 9, 12, 12, 12]);
    expect(plannedMg(newTrialPlan(4, '2026-11-01'), 9)).toBe(4);
  });
  it('every step stays editable: an edited list is followed as given', () => {
    const plan = { ...newTrialPlan(9, '2026-11-01'), steps: [2, 3, 6, 8] };
    expect([0, 4, 8, 12, 99].map((n) => plannedMg(plan, n))).toEqual([2, 3, 6, 8, 8]);
    expect(plannedMg(undefined, 3)).toBeUndefined();
    expect(plannedMg({ ...plan, steps: [] }, 3)).toBeUndefined();
  });
  it('counts only doses from the plan start day on, of that peptide', () => {
    const ds = [dose(1, '2026-10-25', 2), dose(2, '2026-11-01', 2), dose(3, '2026-11-08', 2), dose(4, '2026-11-08', 2, { peptideId: 'other' })];
    expect(dosesInPlan({ startedOn: '2026-11-01' }, ds, 'p1')).toBe(2);
  });
});
describe('volume to draw', () => {
  it('is dose over concentration, with units on a U-100 syringe', () => {
    const v = drawVolume(2, 10, 2); // 5 mg/ml
    expect(v).toMatchObject({ ml: 0.4, units: 40, concentration: 5 });
    expect(v.note).toBeUndefined();
    expect(drawVolume(1, 5, 3).ml).toBe(0.6); // 1.667 mg/ml
  });
  it('warns when the numbers look wrong', () => {
    expect(drawVolume(2, 10, undefined).note).toBe('noWater');
    expect(drawVolume(12, 10, 2).note).toBe('overVial');
    expect(drawVolume(0.2, 10, 2).note).toBe('tiny'); // 0.04 ml
    expect(drawVolume(8, 10, 10).note).toBe('large'); // 8 ml
    expect(drawVolume(0, 10, 2).ml).toBeNull();
  });
  it('the borders are not warnings', () => { expect(drawVolume(0.25, 10, 2).note).toBeUndefined(); expect(drawVolume(5, 10, 1).note).toBeUndefined(); });
});
