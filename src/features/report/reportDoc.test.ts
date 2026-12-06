import { describe, expect, it, vi } from 'vitest';
import type { TFunction } from 'i18next';
import { AREAS, defaultInclude, periodRange } from './areas.ts';
vi.stubGlobal('document', { documentElement: {}, addEventListener: () => {}, removeEventListener: () => {} }); // i18n touches `document` at import
const { buildReportDoc, doctorFileName } = await import('./reportDoc.ts');
type ReportInput = import('./reportDoc.ts').ReportInput;

const t = ((k: string, o?: Record<string, unknown>) => (o && 'defaultValue' in o ? String(o.defaultValue) : o ? `${k}${JSON.stringify(o)}` : k)) as unknown as TFunction;
const base = { createdAt: '2026-01-01T00:00:00Z', updatedAt: '' };
const TODAY = '2026-11-12';
const input = (over: Partial<ReportInput> = {}): ReportInput => ({ today: TODAY, range: periodRange({ kind: 'm3' }, TODAY), treatments: [], supplements: [], labs: [], readings: [], cycles: [], cycleDays: [], checkups: [], sleep: [], mood: [], screenings: [], body: [], changes: [], food: [], water: [], activity: [], workouts: [], habits: [], vent: [], ...over });
const heads = (i: ReportInput, inc = defaultInclude()) => buildReportDoc(i, inc, t, 'en').blocks.filter((b) => b.t === 'h2').map((b) => (b as { text: string }).text);

describe('periodRange', () => {
  it('1, 3, 12 months, all time and custom', () => {
    expect(periodRange({ kind: 'm1' }, TODAY).from).toBe('2026-10-12');
    expect(periodRange({ kind: 'm12' }, TODAY).from).toBe('2025-11-12');
    expect(periodRange({ kind: 'all' }, TODAY, '2024-03-02')).toEqual({ from: '2024-03-02', to: TODAY });
    expect(periodRange({ kind: 'custom', from: '2026-05-01', to: '2026-06-01' }, TODAY)).toEqual({ from: '2026-05-01', to: '2026-06-01' });
    expect(periodRange({ kind: 'custom', from: '2026-06-01', to: '2026-05-01' }, TODAY).from).toBe('2026-05-01'); // swapped ends are put right
  });
});

describe('include defaults', () => {
  it('clinical areas on; journal, cannabis and alcohol, DNA off', () => {
    const d = defaultInclude();
    expect(AREAS.filter((a) => !d[a.id]).map((a) => a.id)).toEqual(['practice', 'mindCycle', 'mindHard', 'mindGood', 'journal', 'private', 'dna']);
  });
});

describe('buildReportDoc', () => {
  it('has no sections without data', () => { expect(heads(input())).toEqual([]); });

  it('meds: dated start/stop and dose changes; a medicine that ended before the period is left out', () => {
    const i = input({
      treatments: [{ ...base, id: 'a', name: 'Iron', kind: 'medication', dose: '20 mg', startedOn: '2026-09-01', endedOn: '2026-10-20' }, { ...base, id: 'b', name: 'Old', kind: 'medication', startedOn: '2025-01-01', endedOn: '2025-02-01' }],
      changes: [{ ...base, id: 'c1', store: 'treatments', entityId: 'a', field: 'dose', from: '10 mg', to: '20 mg', at: '2026-09-20T10:00:00Z', day: '2026-09-20' }],
    });
    const doc = buildReportDoc(i, defaultInclude(), t, 'en');
    const tbl = doc.blocks.find((b) => b.t === 'table') as { rows: unknown[][] };
    expect(tbl.rows).toHaveLength(1);
    expect(JSON.stringify(tbl.rows[0])).toContain('10 mg > 20 mg');
    expect(JSON.stringify(tbl.rows[0])).not.toContain('ongoing');
  });

  it('labs: one table per test with every result in the period, flagged against the range', () => {
    const lab = (date: string, v: number) => ({ ...base, id: date, date, results: [{ analyte: 'ferritin', value: v, unit: 'µg/L' }], attachmentPhotoIds: [] });
    const doc = buildReportDoc(input({ labs: [lab('2026-09-20', 8), lab('2026-11-01', 30), lab('2025-01-01', 50)] }), defaultInclude(), t, 'en');
    const tables = doc.blocks.filter((b) => b.t === 'table') as { rows: unknown[][] }[];
    expect(tables).toHaveLength(1);
    expect(tables[0].rows).toHaveLength(2);
    expect(JSON.stringify(tables[0].rows[0])).toContain('"flag":"low"');
  });

  it('private habits and the journal appear only when switched on; OTC medicines are in the meds area', () => {
    const habits = [{ ...base, id: 'h1', date: '2026-11-01', time: '21:00', kind: 'cannabis', category: 'private' }, { ...base, id: 'h2', date: '2026-11-02', time: '09:00', kind: 'painkiller', category: 'otc', sub: 'ibuprofen', dose: '400 mg' }] as never;
    const vent = [{ ...base, id: 'v', date: '2026-11-03', time: '22:00', text: 'rough day' }] as never;
    const off = buildReportDoc(input({ habits, vent }), defaultInclude(), t, 'en');
    expect(JSON.stringify(off)).not.toContain('cannabis');
    expect(JSON.stringify(off)).not.toContain('rough day');
    expect(JSON.stringify(off)).toContain('ibuprofen');
    const on = buildReportDoc(input({ habits, vent }), { ...defaultInclude(), private: true, journal: true }, t, 'en');
    expect(JSON.stringify(on)).toContain('habits.kind.cannabis');
    expect(JSON.stringify(on)).toContain('rough day');
  });

  it('a switched-off area is not in the document; questions and extra sections are hooks', () => {
    const i = input({ questions: ['Is my ferritin ok?'], sleep: [1, 2, 3].map((n) => ({ ...base, id: `s${n}`, date: `2026-11-0${n}`, durationMin: 420 })) as never });
    expect(heads(i)).toEqual(['report.d.summary', 'report.d.sleep']); // the questions sit in the summary on page 1
    expect(heads(i, { ...defaultInclude(), sleep: false, questions: false })).toEqual([]);
  });

  it('DNA only when asked and only the plain lines', () => {
    const i = input({ dna: [{ topic: 'Folate', headline: 'Needs a little more', text: 'More folate from food.' }] });
    expect(heads(i)).toEqual([]);
    expect(heads(i, { ...defaultInclude(), dna: true })).toEqual(['report.d.dna']);
  });

  it('summary: values outside the range with first and last, current medicines, BP average with % in range', () => {
    const lab = (date: string, v: number) => ({ ...base, id: date, date, results: [{ analyte: 'ferritin', value: v, unit: 'µg/L' }], attachmentPhotoIds: [] });
    const rd = (n: number, sys: number, dia: number) => ({ ...base, id: `r${n}`, date: `2026-11-0${n}`, time: '08:00', kind: 'bp' as const, sys, dia });
    const doc = buildReportDoc(input({ labs: [lab('2026-09-20', 9), lab('2026-11-01', 34)], treatments: [{ ...base, id: 'a', name: 'Iron', kind: 'medication', dose: '20 mg', startedOn: '2026-09-01' }], readings: [rd(1, 110, 70), rd(2, 124, 78), rd(3, 136, 84), rd(4, 108, 68)] as never }), defaultInclude(), t, 'en');
    const txt = JSON.stringify(doc.blocks.slice(0, 8));
    expect(doc.blocks[0]).toMatchObject({ t: 'h2', text: 'report.d.summary' });
    expect(txt).toContain('9 µg/L'); expect(txt).toContain('34 µg/L'); expect(txt).toContain('report.d.nowInRange');
    expect(txt).toContain('Iron 20 mg');
    expect(txt).toContain('50 %'); // two of four readings are in the normal range
  });

  it('charts: a lab with two results, BP, weight; the full reading list goes to the appendix after the last 10', () => {
    const lab = (date: string, v: number) => ({ ...base, id: date, date, results: [{ analyte: 'tsh', value: v, unit: 'mIU/L' }], attachmentPhotoIds: [] });
    const rds = Array.from({ length: 14 }, (_, n) => ({ ...base, id: `b${n}`, date: `2026-10-${String(n + 10)}`, time: '08:00', kind: 'bp' as const, sys: 110 + n, dia: 70 })) as never;
    const doc = buildReportDoc(input({ labs: [lab('2026-09-20', 2), lab('2026-11-01', 2.4)], readings: rds }), defaultInclude(), t, 'en');
    const charts = doc.blocks.filter((b) => b.t === 'chart') as { chart: { unit: string; series: { points: unknown[] }[]; band?: { high?: number } } }[];
    expect(charts.map((c) => c.chart.unit)).toEqual(['mIU/L', 'mmHg']);
    expect(charts[0].chart.band?.high).toBe(4);
    expect(charts[1].chart.series).toHaveLength(2); // systolic and diastolic
    const bpTables = doc.blocks.filter((b) => b.t === 'table' && (b as { cols: { label: string }[] }).cols[2]?.label === 'mmHg') as { rows: unknown[] }[];
    expect(bpTables.map((x) => x.rows.length)).toEqual([10, 14]); // last 10 in the body, all 14 in the appendix
    const idx = doc.blocks.findIndex((b) => b.t === 'h2' && (b as { text: string }).text === 'report.d.appendix');
    expect(idx).toBeGreaterThan(0);
    expect(doc.blocks[idx - 1]).toMatchObject({ t: 'pageBreak' });
  });

  it('a supplement taken twice a day (morning + evening records) is ONE row with its schedule, per-day total and start', () => {
    const rec = (id: string, slot: 'morning' | 'evening') => ({ ...base, id, name: 'True Nature Hericium Erinaceus', dose: 2, doseUnit: 'capsules', timesOfDay: [slot], startedOn: '2026-10-01', ownedOn: '2026-10-01', reason: 'self' });
    const doc = buildReportDoc(input({ supplements: [rec('a', 'morning'), rec('b', 'evening')] as never }), defaultInclude(), t, 'en');
    const table = doc.blocks.find((b) => b.t === 'table') as { rows: unknown[][] };
    const rows = table.rows.filter((r) => JSON.stringify(r).includes('Hericium'));
    expect(rows).toHaveLength(1);
    const cells = rows[0].map((c) => (typeof c === 'string' ? c : (c as { text: string }).text));
    expect(cells[1]).toBe('2 capsules report.d.suppSlot.morning + report.d.suppSlot.evening (report.d.suppDay{"n":4})');
    expect(cells[2]).toBeTruthy();
  });

  it('skin and hair care is its own section, after the clinical ones; supplements never mix with medicines', () => {
    const doc = buildReportDoc(input({
      skinShelf: [{ ...base, id: 'p', name: 'Azelaic acid 10%', type: 'azelaic', openedOn: '2026-08-01' }] as never,
      skinLog: [{ ...base, id: 'treatment:a', kind: 'treatment', treatment: 'microneedling', date: '2026-10-01', depth: 0.5, setting: 'home' }] as never,
      treatments: [{ ...base, id: 'm', name: 'Ibuprofen', kind: 'medication', dose: '400 mg', startedOn: '2026-09-01' }, { ...base, id: 'm2', name: 'Iron', kind: 'medication', createdAt: '2026-01-01T00:00:00Z', startedOn: '2026-09-01' }] as never,
      supplements: [{ ...base, id: 's', name: 'Iron', dose: 14, doseUnit: 'mg', startedOn: '2026-09-02', ownedOn: '2026-09-02', createdAt: '2026-09-02T00:00:00Z' }, { ...base, id: 's2', name: 'Vitamin D3', dose: 2000, doseUnit: 'IU', startedOn: '2026-09-02', ownedOn: '2026-09-02' }] as never,
    }), defaultInclude(), t, 'en');
    const heads = doc.blocks.filter((b) => b.t === 'h2').map((b) => (b as { text: string }).text);
    expect(heads.indexOf('report.d.care')).toBeGreaterThan(heads.indexOf('report.d.supplements'));
    expect(heads.indexOf('report.d.care')).toBeGreaterThan(0);
    const txt = JSON.stringify(doc.blocks);
    expect(txt).toContain('Azelaic acid 10%'); expect(txt).toContain('report.d.tr.microneedling');
    const summary = JSON.stringify(doc.blocks.slice(0, 4));
    expect(summary).toContain('Ibuprofen 400 mg'); // medicines line
    const kv = doc.blocks.find((b) => b.t === 'kv') as { rows: [string, string][] };
    expect(kv.rows.find(([k]) => k === 'report.d.currentMeds')?.[1]).not.toContain('Vitamin D3'); // no supplement in the medicines line
    expect(kv.rows.find(([k]) => k === 'report.d.currentSupps')?.[1]).toContain('Vitamin D3');
    expect(summary).toContain('report.d.currentSupps');
    expect(JSON.stringify(doc.blocks.filter((b) => b.t === 'table').slice(0, 3)).match(/Iron/g)?.length).toBe(1); // iron once: under the medicine logged first
  });

  it('meditation and cold exposure: own area, off by default', () => {
    const practice = [{ ...base, id: 'a', kind: 'meditation', date: '2026-11-10', seconds: 600, type: 'breath', source: 'timer' }, { ...base, id: 'b', kind: 'cold', date: '2026-11-11', seconds: 90, source: 'timer' }] as never;
    expect(heads(input({ practice }))).toEqual([]); // off by default
    expect(heads(input({ practice }), { ...defaultInclude(), practice: true })).toEqual(['report.d.practice']);
  });

  it('short version: the same sections as the full one, in brief (no appendix, no long tables), and the file name says so', () => {
    const lab = (date: string, v: number) => ({ ...base, id: date, date, results: [{ analyte: 'ferritin', value: v, unit: 'µg/L' }, { analyte: 'tsh', value: 2, unit: 'mIU/L' }], attachmentPhotoIds: [] });
    const rds = Array.from({ length: 30 }, (_, n) => ({ ...base, id: `b${n}`, date: `2026-10-${String(n % 28 + 1).padStart(2, '0')}`, time: '08:00', kind: 'bp' as const, sys: 110 + (n % 9), dia: 70 })) as never;
    const nights = Array.from({ length: 20 }, (_, n) => ({ ...base, id: `s${n}`, date: `2026-10-${String(n + 1).padStart(2, '0')}`, durationMin: 420 }));
    const data = input({ labs: [lab('2026-09-01', 9), lab('2026-10-01', 20), lab('2026-11-01', 34)], readings: rds, sleep: nights as never,
      treatments: [{ ...base, id: 'a', name: 'Old', kind: 'medication', startedOn: '2026-09-01', endedOn: '2026-09-20' }, { ...base, id: 'b', name: 'Now', kind: 'medication', startedOn: '2026-09-01' }] as never,
      body: Array.from({ length: 20 }, (_, n) => ({ ...base, id: `w${n}`, date: `2026-10-${String(n + 1).padStart(2, '0')}`, weightKg: 61 + n / 20 })) as never });
    const full = buildReportDoc(data, defaultInclude(), t, 'en', 'full'), short = buildReportDoc(data, defaultInclude(), t, 'en', 'short');
    const heads = (d: typeof full) => d.blocks.filter((b) => b.t === 'h2').map((b) => (b as { text: string }).text).filter((x) => x !== 'report.d.appendix');
    expect(heads(short)).toEqual(heads(full)); // every selected section is still there
    expect(short.blocks.some((b) => b.t === 'pageBreak')).toBe(false); // no appendix
    expect(full.blocks.some((b) => b.t === 'pageBreak')).toBe(true);
    const rows = (d: typeof full) => d.blocks.reduce((n, b) => n + (b.t === 'table' ? b.rows.length : 0), 0);
    expect(rows(short)).toBeLessThan(rows(full) / 2);
    expect(JSON.stringify(short.blocks)).not.toContain('"Old"'); // current medicines only
    expect(JSON.stringify(short.blocks.filter((b) => b.t === 'chart')).length).toBeGreaterThan(0); // charts stay
    expect(doctorFileName('2026-11-13', 'short')).toBe('wellbee-doctor-report-2026-11-13-short.pdf');
  });

  it('section order: daily habits right after the medicines and supplements, labs and readings after', () => {
    const sleep = Array.from({ length: 4 }, (_, n) => ({ ...base, id: `s${n}`, date: `2026-11-0${n + 1}`, durationMin: 420 }));
    const lab = { ...base, id: 'l', date: '2026-11-01', results: [{ analyte: 'ferritin', value: 20, unit: 'µg/L' }], attachmentPhotoIds: [] };
    const food = [{ ...base, id: 'f', date: '2026-11-01', meal: 'lunch', name: 'x', grams: 1, nutrients: { kcal: 500 }, kcal: 500, source: 'manual' }];
    const doc = buildReportDoc(input({ sleep: sleep as never, labs: [lab] as never, food: food as never, supplements: [{ ...base, id: 'su', name: 'D3', dose: 1, doseUnit: 'g', startedOn: '2026-09-01', ownedOn: '2026-09-01', inventoryItemId: 'x' }] as never, treatments: [{ ...base, id: 'm', name: 'Z', kind: 'medication', startedOn: '2026-09-01' }] as never }), defaultInclude(), t, 'en');
    const h = doc.blocks.filter((b) => b.t === 'h2').map((b) => (b as { text: string }).text);
    expect(h).toEqual(['report.d.summary', 'report.d.meds', 'report.d.supplements', 'report.d.nutrition', 'report.d.lifestyle', 'report.d.sleep', 'report.d.labs']);
  });

  it('nutrition & micronutrients: combines food + taken supplements, flags low/high intake, adds supplement adherence, and respects include/short', () => {
    const supps = [
      { ...base, id: 's-d3', name: 'Vitamin D3', dose: 2000, doseUnit: 'IU', startedOn: '2026-11-01', ownedOn: '2026-11-01', inventoryItemId: 'inv1' },
      { ...base, id: 's-fe', name: 'Iron', dose: 5, doseUnit: 'mg', startedOn: '2026-11-01', ownedOn: '2026-11-01', inventoryItemId: 'inv2' },
    ];
    const completions = [
      { itemId: 's-d3', date: '2026-11-01', status: 'done' },
      { itemId: 's-d3', date: '2026-11-02', status: 'done' },
      { itemId: 's-fe', date: '2026-11-01', status: 'done' },
    ];
    const food = [
      { ...base, id: 'f1', date: '2026-11-01', meal: 'lunch', name: 'Bowl', grams: 300, nutrients: { kcal: 600, protein: 30, carbs: 60, fat: 20, fibre: 10, fe: 4, na: 2500, vitA: 600 }, kcal: 600, source: 'manual' },
    ];
    const data = input({ range: { from: '2026-11-01', to: '2026-11-10' }, supplements: supps as never, completions: completions as never, food: food as never });
    const full = buildReportDoc(data, defaultInclude(), t, 'en', 'full');

    // Supplements table includes Taken column when completions exist
    const suppIdx = full.blocks.findIndex((b) => b.t === 'h2' && b.text === 'report.d.supplements');
    const suppTbl = full.blocks[suppIdx + 1] as { t: 'table'; cols: { label: string }[]; rows: unknown[][] };
    expect(suppTbl.cols.some((c) => c.label === 'report.d.colTaken')).toBe(true);

    // Nutrition section has macros kv + micronutrient table with low (fe) and high (na) flags
    const nutrIdx = full.blocks.findIndex((b) => b.t === 'h2' && b.text === 'report.d.nutrition');
    expect(nutrIdx).toBeGreaterThan(suppIdx);
    const nutrTbl = full.blocks.slice(nutrIdx + 1).find((b) => b.t === 'table') as { t: 'table'; rows: { text?: string; flag?: string }[][] };
    expect(nutrTbl).toBeDefined();
    const rowByKey = (k: string) => nutrTbl.rows.find((row) => (typeof row[0] === 'string' ? row[0] : row[0]?.text) === `food.nutrient.${k}`);
    expect(rowByKey('vitD')?.[4]).toBe('report.d.nutrOk'); // 50 ug / 15 ug -> on target (under 100 ug UL)
    expect((rowByKey('fe')?.[4] as { flag?: string })?.flag).toBe('low'); // 4 + 2.5 = 6.5 mg / 16 mg (<70%) -> low
    expect((rowByKey('na')?.[4] as { flag?: string })?.flag).toBe('high'); // 2500 mg > 2000 mg max -> high
    expect(rowByKey('vitA')).toBeDefined(); // extended nutrient included in full mode

    // Short mode omits unflagged extended nutrients (vitA) while keeping core + flagged
    const short = buildReportDoc(data, defaultInclude(), t, 'en', 'short');
    const sNutrIdx = short.blocks.findIndex((b) => b.t === 'h2' && b.text === 'report.d.nutrition');
    const sNutrTbl = short.blocks.slice(sNutrIdx + 1).find((b) => b.t === 'table') as { t: 'table'; rows: { text?: string }[][] };
    const sHasVitA = sNutrTbl.rows.some((row) => (typeof row[0] === 'string' ? row[0] : row[0]?.text) === 'food.nutrient.vitA');
    expect(sHasVitA).toBe(false);

    // Turning include.nutrition off hides the section
    const off = buildReportDoc(data, { ...defaultInclude(), nutrition: false }, t, 'en', 'full');
    expect(off.blocks.some((b) => b.t === 'h2' && b.text === 'report.d.nutrition')).toBe(false);
  });

  it('uses live medicalHistory allergies (translated) in About me over stale profile.allergies', () => {
    const doc = buildReportDoc(input({
      profile: { allergies: ['OldStale'] },
      history: [{ ...base, id: 'a1', kind: 'allergy', name: 'animalFur', createdAt: '2026-11-01T00:00:00Z' }, { ...base, id: 'a2', kind: 'allergy', name: 'Penicillin', createdAt: '2026-11-02T00:00:00Z' }] as never,
    }), defaultInclude(), t, 'hr');
    const kv = doc.blocks.filter((b) => b.t === 'kv').flatMap((b) => (b as { rows: [string, string][] }).rows);
    const row = kv.find(([k]) => k === 'report.d.allergies');
    expect(row?.[1]).toBe('tracker.allergy.animalFur, Penicillin');
  });
});
