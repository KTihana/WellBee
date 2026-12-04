import { describe, expect, it } from 'vitest';
import type { HomeReading } from './db/entities.ts';
import { buildDoctorReport, hasReportContent, type DnaLine, type ReportInput } from './doctorReport.ts';

const TODAY = '2026-11-12';
const empty: ReportInput = { today: TODAY, months: 3, labs: [], cycles: [], checkups: [], supplements: [], sleep: [], body: [] };
const day = (back: number) => { const d = new Date(`${TODAY}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - back); return d.toISOString().slice(0, 10); };
const lab = (date: string, analyte: string, value: number, unit = 'µg/L') => ({ id: `${analyte}${date}`, date, createdAt: `${date}T08:00`, results: [{ analyte, value, unit }] });
const dna: DnaLine[] = [{ topic: 'Folate', headline: 'Folate: needs a little more', text: 'You may need more folate from food.' }];

describe('buildDoctorReport', () => {
  it('has no sections without data', () => {
    const r = buildDoctorReport(empty);
    expect(r.sections).toEqual([]); expect(hasReportContent(r)).toBe(false);
  });
  it('shows only the sections that have data, in document order', () => {
    const r = buildDoctorReport({ ...empty, profile: { ageYears: 31, heightCm: 168 }, supplements: [{ id: 's', name: 'Vitamin D', dose: 1000, doseUnit: 'IU' }], labs: [lab(day(10), 'ferritin', 40)] });
    expect(r.sections).toEqual(['basics', 'labs', 'supplements']);
    expect(r.basics).toEqual({ age: 31, heightCm: 168, weightKg: undefined });
    expect(r.supplements[0]).toMatchObject({ name: 'Vitamin D', dose: '1000 IU' });
  });
  it('labs: latest value per test inside the period, with range, flag and trend', () => {
    const r = buildDoctorReport({ ...empty, labs: [lab(day(60), 'ferritin', 10), lab(day(20), 'ferritin', 30), lab(day(200), 'tsh', 2, 'mIU/L')] });
    expect(r.labs).toHaveLength(1); // the tsh result is older than 3 months
    expect(r.labs[0]).toMatchObject({ test: 'ferritin', value: 30, previous: 10, trend: 'up', flag: 'normal', low: 12, high: 150 });
    expect(buildDoctorReport({ ...empty, months: 12, labs: [lab(day(200), 'tsh', 2, 'mIU/L')] }).labs).toHaveLength(1);
    expect(buildDoctorReport({ ...empty, labs: [lab(day(20), 'ferritin', 5)] }).labs[0].flag).toBe('low');
  });
  it('ignores removed records', () => {
    const r = buildDoctorReport({ ...empty, labs: [{ ...lab(day(5), 'ferritin', 30), deletedAt: 'x' }], supplements: [{ id: 's', name: 'Iron', dose: 1, doseUnit: 'mg', deletedAt: 'x' }, { id: 't', name: 'Zinc', dose: 1, doseUnit: 'mg', stoppedOn: day(3) }] });
    expect(r.sections).toEqual([]);
  });
  it('sleep and weight averages need enough entries', () => {
    const nights = [1, 2].map((i) => ({ date: day(i), durationMin: 420 }));
    expect(buildDoctorReport({ ...empty, sleep: nights }).sleep).toBeUndefined();
    const r = buildDoctorReport({ ...empty, sleep: [...nights, { date: day(3), durationMin: 480 }, { date: day(50), durationMin: 300 }, { date: day(4), durationMin: 60, kind: 'nap' as const }], body: [{ date: day(1), weightKg: 60 }, { date: day(10), weightKg: 62 }, { date: day(60), weightKg: 70 }] });
    expect(r.sleep).toMatchObject({ avgMin30: 440, nights30: 3, nights90: 4 });
    expect(r.weight).toMatchObject({ avg30: 61, avg90: 64, latest: 60 });
    expect(r.basics).toBeUndefined(); // the weight lives in its own section
  });
  it('a lone weight goes into the basics, not a section', () => {
    const r = buildDoctorReport({ ...empty, body: [{ date: day(1), weightKg: 60 }] });
    expect(r.weight).toBeUndefined(); expect(r.basics?.weightKg).toBe(60);
  });
  it('cycle: averages over all history, recent periods and symptoms inside the period', () => {
    const rec = (start: string, cycleLength: number | undefined, top: string[]) => ({ start, periodEnd: start, periodLength: 5, current: false, cycleLength, topSymptoms: top });
    const r = buildDoctorReport({ ...empty, cycles: [rec(day(5), undefined, ['cramps']), rec(day(33), 28, ['cramps', 'bloating']), rec(day(61), 28, ['headache']), rec(day(400), 30, ['cravings'])] });
    expect(r.cycle).toMatchObject({ avgCycle: 29, avgPeriod: 5, symptoms: ['cramps', 'bloating', 'headache'] });
    expect(r.cycle?.recent).toHaveLength(3);
  });
  it('cycle: flow and cramp severity per recent cycle', () => {
    const c = { start: day(5), periodEnd: day(1), periodLength: 5, current: false, cycleLength: 28, topSymptoms: [], peakFlow: 3 as const, avgFlow: 2.2, avgCramps: 2.5, peakCramps: 4 as const, flowColour: 'dark' as const, flowColourEnd: 'brown' as const };
    expect(buildDoctorReport({ ...empty, cycles: [c] }).cycle?.recent[0]).toMatchObject({ peakFlow: 3, avgFlow: 2.2, avgCramps: 2.5, peakCramps: 4, flowColour: 'dark', flowColourEnd: 'brown' });
  });
  it('check-ups: done and due, soonest first', () => {
    const r = buildDoctorReport({ ...empty, checkups: [{ id: 'a', title: 'Dentist', lastDate: day(30), nextDue: '2027-05-12' }, { id: 'b', title: 'Eye', lastDate: '2024-01-01', nextDue: '2026-01-01' }, { id: 'c', title: 'Empty' }] });
    expect(r.checkups.map((c) => [c.id, c.status])).toEqual([['b', 'now'], ['a', 'later']]);
  });
  it('DNA is off by default and only appears when asked', () => {
    const base = { ...empty, dna };
    expect(buildDoctorReport(base).dna).toBeUndefined();
    expect(buildDoctorReport({ ...base, includeDna: false }).sections).not.toContain('dna');
    const on = buildDoctorReport({ ...base, includeDna: true });
    expect(on.dna).toEqual(dna); expect(on.sections).toEqual(['dna']);
    expect(buildDoctorReport({ ...empty, includeDna: true }).dna).toBeUndefined(); // nothing to include
  });
  it('the report never carries genotypes or rsIDs', () => {
    const json = JSON.stringify(buildDoctorReport({ ...empty, dna, includeDna: true }));
    expect(json).not.toMatch(/rs\d{3,}/); expect(json).not.toMatch(/genotype/i);
  });

  const rb = (back: number, sys: number, dia: number, pulse?: number): HomeReading => ({ id: `b${back}${sys}`, createdAt: `${day(back)}T08:00`, updatedAt: '', date: day(back), time: '08:00', kind: 'bp', sys, dia, pulse } as HomeReading);
  const rg = (back: number, mmol: number, context: 'fasting' | 'after'): HomeReading => ({ id: `g${back}${mmol}`, createdAt: `${day(back)}T07:30`, updatedAt: '', date: day(back), time: '07:30', kind: 'glucose', mmol, context } as HomeReading);
  it('home readings: averages, the newest list, sugar averages per context; only inside the period', () => {
    const readings = [rb(1, 120, 80, 70), rb(2, 130, 90, 74), rb(3, 140, 100), rb(200, 190, 120), rg(1, 5, 'fasting'), rg(2, 5.4, 'fasting'), rg(3, 9, 'after')];
    const r = buildDoctorReport({ ...empty, readings });
    expect(r.sections).toContain('readings');
    expect(r.readings?.bp?.n).toBe(3);
    expect(r.readings?.bp?.avg30).toEqual({ sys: 130, dia: 90, pulse: 72, n: 3 });
    expect(r.readings?.bp?.list.map((x) => x.sys)).toEqual([120, 130, 140]);
    expect(r.readings?.sugar?.byContext).toEqual([{ context: 'fasting', n: 2, avg: 5.2 }]);
    expect(r.readings?.sugar?.list).toHaveLength(3);
  });
  it('removed readings and a lone old reading do not make a readings section', () => {
    expect(buildDoctorReport({ ...empty, readings: [{ ...rb(1, 120, 80), deletedAt: '2026-11-11' } as HomeReading, rb(200, 120, 80)] }).sections).not.toContain('readings');
  });
  it('medications: painkillers and OTC medicines only; cannabis and alcohol never reach the report', () => {
    const h = (kind: 'painkiller' | 'cannabis' | 'alcohol', date: string, extra = {}) => ({ id: kind + date, date, time: '20:00', kind, category: kind === 'painkiller' ? 'otc' : 'private', createdAt: '', updatedAt: '', ...extra }) as never;
    const r = buildDoctorReport({ ...empty, habits: [h('painkiller', day(3), { sub: 'ibuprofen', dose: '400 mg' }), h('cannabis', day(2)), h('alcohol', day(1))] });
    expect(r.medications).toEqual([{ sub: 'ibuprofen', times: 1, lastDate: day(3), dose: '400 mg' }]);
    expect(r.sections).toEqual(['medications']);
    expect(buildDoctorReport({ ...empty, habits: [h('cannabis', day(2))] }).sections).toEqual([]);
  });
});
