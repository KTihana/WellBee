import { describe, expect, it } from 'vitest';
import type { HomeReading } from './db/entities.ts';
import type { HealthEntry, HistoryRecord, IllnessEntry, QuestionRec, StoolEntry, SymptomEntry, VisitItem, VisitRec } from './db/health-entities.ts';
import { allergiesToMigrate, allergyNames, historyForReport } from './medicalHistory.ts';
import { pulseOf, waistHipRatio } from './readings.ts';
import { exactPatch, groupOf, latestStool, recentStool, shapeOf, shapePatch, dailyCounts, digestionForReport, frequency, currentIllness, endPatch, episodesPerYear, groupByDay, illnessDays, isOngoing, lasted, ongoingSymptoms, symptomsForReport, tempOf, trends } from './symptoms.ts';
import { trackerSections, trackerSummary } from './trackersReport.ts';
import { openQuestions, questionsForReport, sortedQuestions, visitNotesForReport } from './visitPrep.ts';

const meta = { createdAt: '2026-11-01T00:00:00Z', updatedAt: '2026-11-01T00:00:00Z' };
let n = 0;
const sym = (p: Partial<SymptomEntry>): SymptomEntry => ({ id: `s${n++}`, ...meta, kind: 'symptom', date: '2026-11-10', time: '09:00', symptom: 'headache', severity: 5, ...p });
const ill = (p: Partial<IllnessEntry>): IllnessEntry => ({ id: `i${n++}`, ...meta, kind: 'illness', date: '2026-11-10', time: '09:00', type: 'cold', ...p });
const stool = (p: Partial<StoolEntry>): StoolEntry => ({ id: `t${n++}`, ...meta, kind: 'stool', date: '2026-11-10', time: '09:00', bristol: 4, ...p });
const rec = (p: Partial<HistoryRecord>): HistoryRecord => ({ id: `h${n++}`, ...meta, kind: 'diagnosis', name: 'Asthma', ...p });
const t = (k: string, o?: Record<string, unknown>) => (o ? `${k}${JSON.stringify(o)}` : k);

describe('symptoms: ongoing and end', () => {
  it('ongoing until ended; ending keeps everything and adds endedAt; removed ones are not ongoing', () => {
    const a = sym({ duration: 'ongoing' }), b = sym({ duration: 'hours' }), c = sym({ duration: 'ongoing', deletedAt: '2026-11-11T00:00:00Z' });
    expect(ongoingSymptoms([a, b, c]).map((x) => x.id)).toEqual([a.id]);
    const ended = { ...a, ...endPatch('2026-11-10', '12:30') };
    expect(isOngoing(ended)).toBe(false);
    expect(ended.severity).toBe(5);
    expect(lasted(ended)).toBe(210);
    expect(lasted(a)).toBeNull();
  });
  it('groups by day, newest first', () => {
    const g = groupByDay([sym({ date: '2026-11-09' }), sym({ time: '08:00' }), sym({ time: '18:00' })]);
    expect(g.map((d) => d.date)).toEqual(['2026-11-10', '2026-11-09']);
    expect(g[0].entries.map((e) => e.time)).toEqual(['18:00', '08:00']);
  });
  it('trend per symptom: this 30 days against the 30 before', () => {
    const l = [sym({ date: '2026-11-12', severity: 8 }), sym({ date: '2026-11-11', severity: 6 }), sym({ date: '2026-10-01', severity: 4 }), sym({ symptom: 'rash', date: '2026-11-01' }), sym({ symptom: 'rash', date: '2026-10-05' }), sym({ symptom: 'rash', date: '2026-10-04' }), sym({ symptom: 'nausea', date: '2026-11-02' })];
    const tr = trends(l, '2026-11-13');
    const h = tr.find((x) => x.symptom === 'headache')!;
    expect(h).toMatchObject({ count: 2, avgSeverity: 7, prevCount: 1, direction: 'up' });
    expect(tr.find((x) => x.symptom === 'rash')!.direction).toBe('down');
    expect(tr.find((x) => x.symptom === 'nausea')!.direction).toBe('new');
  });
});

describe('sick days', () => {
  it('current episode, days, per year, temperature from the home reading', () => {
    const a = ill({ date: '2026-11-11', readingId: 'r1' }), b = ill({ date: '2026-03-01', end: '2026-03-04' }), c = ill({ date: '2025-12-01', end: '2025-12-02' });
    expect(currentIllness([a, b, c])?.id).toBe(a.id);
    expect(illnessDays(a, '2026-11-13')).toBe(3);
    expect(illnessDays(b, '2026-11-13')).toBe(4);
    expect(episodesPerYear([a, b, c])).toEqual([{ year: 2026, count: 2 }, { year: 2025, count: 1 }]);
    const r = { id: 'r1', ...meta, date: '2026-11-11', time: '10:00', kind: 'temp', value: 38.4 } as HomeReading;
    expect(tempOf(a, [r])).toBe(38.4);
    expect(tempOf(b, [r])).toBeUndefined();
  });
});

describe('bowel movements', () => {
  const none = (date: string): HealthEntry => ({ id: `n${n++}`, ...meta, kind: 'stoolNone', date, time: '21:00' });
  it('a day without an entry is unknown, not zero; "None today" is a known zero', () => {
    const l = [stool({ date: '2026-11-13' }), stool({ date: '2026-11-13', time: '18:00' }), none('2026-11-12'), stool({ date: '2026-11-10' })];
    const d = dailyCounts(l, '2026-11-13', 4);
    expect(d.map((x) => x.count)).toEqual([1, null, 0, 2]);
    expect(dailyCounts([stool({ date: '2026-11-13', deletedAt: 'x' })], '2026-11-13', 1)[0].count).toBeNull();
  });
  it('frequency: today, average over known days only, weekly bars with unknown weeks', () => {
    const l = [stool({ date: '2026-11-13' }), stool({ date: '2026-11-13', time: '19:00' }), stool({ date: '2026-11-12' }), none('2026-11-11')];
    const f = frequency(l, '2026-11-13', 3);
    expect(f.today).toBe(2);
    expect(f.knownDays).toBe(3);
    expect(f.perDay).toBe(1);
    expect(f.perWeek).toBe(7);
    expect(f.weeks).toHaveLength(3);
    expect(f.weeks[0].perDay).toBeNull();
    expect(f.weeks[2]).toMatchObject({ movements: 3, knownDays: 3, perDay: 1 });
    expect(frequency([], '2026-11-13').perDay).toBeNull();
    expect(frequency([], '2026-11-13').today).toBeNull();
  });
  it('digestionForReport: frequency over logged days, types, flags, bloating; nothing when empty', () => {
    const l = [stool({ bristol: 4, blood: true }), stool({ bristol: 6, date: '2026-11-11' }), none('2026-11-09')];
    const b = digestionForReport(l, { from: '2026-11-01', to: '2026-11-13' }, t, 'en');
    const txt = JSON.stringify(b);
    expect(txt).toContain('tracker.r.stoolFreq');
    expect(txt).toContain('days\\":3');
    expect(txt).toContain('tracker.dig.flag.blood');
    expect(digestionForReport([], { from: '2026-11-01', to: '2026-11-13' }, t, 'en')).toEqual([]);
  });
});

describe('shape groups and blood', () => {
  it('Bristol types map to Hard 1-2, Normal 3-4, Loose 5-7', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map(groupOf)).toEqual(['hard', 'hard', 'normal', 'normal', 'loose', 'loose', 'loose']);
  });
  it('old entries (exact type only) still show their group; a new group pick keeps the exact type only inside that group', () => {
    expect(shapeOf({ bristol: 4 })).toBe('normal');
    expect(shapeOf({ shape: 'loose' })).toBe('loose');
    expect(shapeOf({})).toBeUndefined();
    expect(shapePatch({ bristol: 4 }, 'normal')).toEqual({ shape: undefined, bristol: undefined }); // tapping the shown group clears it
    expect(shapePatch({ bristol: 4 }, 'hard')).toEqual({ shape: 'hard', bristol: undefined });
    expect(shapePatch({ shape: 'normal', bristol: 3 }, 'loose')).toEqual({ shape: 'loose', bristol: undefined });
    expect(shapePatch({}, 'hard')).toEqual({ shape: 'hard', bristol: undefined });
  });
  it('choosing an exact type also selects its group; the same type again clears only the exact type', () => {
    expect(exactPatch({}, 6)).toEqual({ shape: 'loose', bristol: 6 });
    expect(exactPatch({ bristol: 6 }, 6)).toEqual({ shape: 'loose', bristol: undefined });
  });
  it('the report shows groups (old entries too), exact types and blood with its colour', () => {
    const l: HealthEntry[] = [stool({ bristol: 4 }), stool({ shape: 'hard' } as never), stool({ bristol: undefined, shape: 'loose', blood: true, bloodColour: 'dark' } as never), stool({ bristol: 2, blood: true, bloodColour: 'red' } as never)];
    const txt = JSON.stringify(digestionForReport(l, { from: '2026-11-01', to: '2026-11-13' }, t, 'en'));
    expect(txt).toContain('tracker.shape.hard');
    expect(txt).toContain('tracker.shape.normal');
    expect(txt).toContain('tracker.shape.loose');
    expect(txt).toContain('tracker.dig.bloodColour.dark');
    expect(txt).toContain('tracker.dig.bloodColour.red');
  });
});

describe('waist-to-hip ratio and resting pulse', () => {
  it('ratio is waist / hips to 2 decimals; null without both or when implausible', () => {
    expect(waistHipRatio(76, 98)).toBe(0.78);
    expect(waistHipRatio(76)).toBeNull();
    expect(waistHipRatio(10, 98)).toBeNull();
  });
  it('resting pulse readings are separate from the others', () => {
    const p = (id: string, resting?: boolean) => ({ id, ...meta, date: '2026-11-10', time: '07:00', kind: 'pulse', value: 60, ...(resting ? { resting } : {}) }) as HomeReading;
    const l = [p('a'), p('b', true), p('c', true)];
    expect(pulseOf(l, true).map((r) => r.id).sort()).toEqual(['b', 'c']);
    expect(pulseOf(l, false).map((r) => r.id)).toEqual(['a']);
  });
});

describe('my history', () => {
  it('moves profile allergies into records once, case-insensitively, and mirrors the names back', () => {
    const have = [rec({ kind: 'allergy', name: 'Penicillin' })];
    expect(allergiesToMigrate(['penicillin', ' Peanuts ', 'peanuts', ''], have)).toEqual(['Peanuts']);
    expect(allergiesToMigrate(['Peanuts'], [...have, rec({ kind: 'allergy', name: 'Peanuts', deletedAt: 'x' })])).toEqual(['Peanuts']);
    expect(allergyNames([...have, rec({ kind: 'allergy', name: 'Peanuts' })]).sort()).toEqual(['Peanuts', 'Penicillin']);
  });
});

describe('visit prep', () => {
  const q = (text: string, p: Partial<QuestionRec> = {}): QuestionRec => ({ id: `q${n++}`, ...meta, kind: 'question', text, date: '2026-11-10', ...p });
  it('open questions first in the order asked; answered ones are not printed', () => {
    const l: VisitItem[] = [q('second', { createdAt: '2026-11-02T00:00:00Z' }), q('first', { createdAt: '2026-11-01T00:00:00Z' }), q('done', { answered: true }), q('gone', { deletedAt: 'x' })];
    expect(sortedQuestions(l).map((x) => x.text)).toEqual(['first', 'second', 'done']);
    expect(openQuestions(l)).toHaveLength(2);
    expect(questionsForReport(l)).toEqual(['first', 'second']);
  });
  it('visit notes inside the period', () => {
    const v = (date: string): VisitRec => ({ id: `v${n++}`, ...meta, kind: 'visit', date, notes: 'ok', doctor: 'Dr X' });
    expect(visitNotesForReport([v('2026-11-01'), v('2026-05-01')], { from: '2026-10-01', to: '2026-11-13' })).toEqual([{ date: '2026-11-01', doctor: 'Dr X', notes: 'ok' }]);
  });
});

describe('report functions', () => {
  const range = { from: '2026-11-01', to: '2026-11-13' };
  const health: HealthEntry[] = [sym({}), sym({ severity: 9, symptom: 'other', other: 'Tingling' }), ill({ readingId: 'r1' }), stool({ bristol: 6 }), ({ id: 'b1', ...meta, kind: 'bloating', date: '2026-11-10', time: '20:00' } as HealthEntry), sym({ date: '2025-01-01' })];
  const temp = { id: 'r1', ...meta, date: '2026-11-10', time: '10:00', kind: 'temp', value: 38.6 } as HomeReading;
  it('symptomsForReport: frequency table, entries, sick days with fever flag, digestion; nothing outside the period', () => {
    const b = symptomsForReport(health, [temp], range, t, 'en');
    const tables = b.filter((x) => x.t === 'table');
    expect(tables).toHaveLength(2);
    const first = tables[0] as { rows: string[][] };
    expect(first.rows.map((r) => r[1]).sort()).toEqual(['Tingling', 'tracker.symptom.headache']);
    const sick = tables[1] as { rows: unknown[][] };
    expect(sick.rows[0][3]).toMatchObject({ flag: 'high' });
    expect(b.some((x) => x.t === 'p' && x.text.includes('tracker.r.bloated'))).toBe(true);
    expect(symptomsForReport([], [], range, t, 'en')).toEqual([]);
  });
  it('historyForReport and trackerSections: only sections with content', () => {
    expect(historyForReport([], t)).toEqual([]);
    const hist = [rec({}), rec({ kind: 'allergy', name: 'Penicillin', reaction: 'rash', severity: 'severe' }), rec({ kind: 'vaccine', name: 'tetanus', when: '2020-05-01' })];
    expect(historyForReport(hist, t).filter((x) => x.t === 'h3')).toHaveLength(3);
    const s = trackerSections({ health, history: hist, visits: [], readings: [temp] }, range, t, 'en');
    expect(s.map((x) => x.id)).toEqual(['symptoms', 'history']);
    expect(trackerSections({ health: [], history: [], visits: [], readings: [] }, range, t, 'en')).toEqual([]);
  });
});

describe('trackerSummary (page 1)', () => {
  const range = { from: '2026-11-01', to: '2026-11-13' };
  it('main symptoms, sick episodes, bowel frequency, resting pulse and ratio; none when the area is off or empty', () => {
    const health: HealthEntry[] = [sym({}), sym({}), sym({ symptom: 'nausea' }), ill({}), stool({}), stool({ date: '2026-11-11' })];
    const readings = [{ id: 'p', ...meta, date: '2026-11-10', time: '07:00', kind: 'pulse', value: 58, resting: true }] as HomeReading[];
    const rows = trackerSummary({ health, history: [], visits: [], readings }, range, {}, t, 'en', [{ date: '2026-11-05', waistCm: 76, hipsCm: 98 }]);
    expect(rows.map((r) => r[0])).toEqual(['tracker.r.sumSymptoms', 'tracker.r.sick', 'tracker.r.digestion', 'tracker.resting.card', 'tracker.body.ratio']);
    expect(rows[0][1]).toBe('tracker.symptom.headache (2), tracker.symptom.nausea (1)');
    expect(rows[4][1]).toBe('0.78 (5 Nov 2026)'); // the date of the measurement is in the line
    expect(trackerSummary({ health, history: [], visits: [], readings: [] }, range, { symptoms: false }, t, 'en')).toEqual([]);
  });
});
