/**
 * Doctor report (pure): what goes into the PDF the user can hand to a doctor. Only sections that have data exist; nothing is guessed.
 * Language-free: it returns ids, keys and numbers, the document turns them into words. DNA lines are plain text prepared by the caller
 * (never genotypes) and are included only when `includeDna` is true (default off).
 */
import type { BodyEntry, Checkup, DateKey, GlucoseContext, HomeReading, LabReport, SleepEntry, SupplementStackItem } from './db/entities.ts';
import { addMonthsKey, dueState } from './checkups.ts';
import type { CycleRecord } from './cycle-history.ts';
import { summarizeHistory } from './cycle-history.ts';
import { LAB_TESTS, flagOf, seriesFor, trendOf, type LabFlag } from './labs/tests.ts';
import { GLUCOSE_CONTEXTS, average, ofKind } from './readings.ts';
import { addDays } from './recurrence.ts';
import { doseText } from './supplements/stack.ts';
import { medicationsIn, type MedicationLine } from './habits.ts';
import type { HabitEntry } from './db/habit-entities.ts';

export type ReportMonths = 1 | 3 | 12;
/** A DNA result in plain words for a doctor: the topic, a headline and one sentence. Never a genotype or an rsID. */
export interface DnaLine { topic: string; headline: string; text: string }

export interface ReportInput {
  today: DateKey;
  months: ReportMonths;
  profile?: { birthDate?: DateKey; ageYears?: number; heightCm?: number; weightKg?: number } | null;
  labs: Pick<LabReport, 'id' | 'date' | 'results' | 'createdAt' | 'deletedAt'>[];
  /** newest first, as `cycleHistory` returns them */
  cycles: CycleRecord[];
  checkups: Pick<Checkup, 'id' | 'title' | 'specialty' | 'lastDate' | 'nextDue' | 'deletedAt'>[];
  supplements: Pick<SupplementStackItem, 'id' | 'name' | 'dose' | 'doseUnit' | 'stoppedOn' | 'deletedAt'>[];
  sleep: Pick<SleepEntry, 'date' | 'durationMin' | 'quality' | 'kind' | 'deletedAt'>[];
  body: Pick<BodyEntry, 'date' | 'weightKg' | 'deletedAt'>[];
  /** home readings (blood pressure, blood sugar), any order */
  readings?: HomeReading[];
  /** habit log: only painkillers and other OTC medicines reach the report; cannabis and alcohol (category private) never do */
  habits?: HabitEntry[];
  dna?: DnaLine[];
  includeDna?: boolean;
}

export interface ReportLab { test: string; unit: string; value: number; date: DateKey; low?: number; high?: number; flag: LabFlag; trend: 'up' | 'down' | 'same' | null; previous?: number }
export interface ReportCheckup { id: string; title: string; specialty?: string; lastDate?: DateKey; nextDue?: DateKey; status: 'now' | 'soon' | 'later' | 'none' }
export interface Averages { n30?: number; n90?: number; days30: number; days90: number }
export interface DoctorReport {
  today: DateKey; months: ReportMonths; since: DateKey;
  basics?: { age?: number; heightCm?: number; weightKg?: number };
  labs: ReportLab[];
  cycle?: { cycles: number; avgCycle?: number; avgPeriod?: number; recent: { start: DateKey; periodLength?: number; cycleLength?: number; peakFlow?: 1 | 2 | 3 | 4; avgFlow?: number; avgCramps?: number; peakCramps?: 0 | 1 | 2 | 3 | 4; flowColour?: string; flowColourEnd?: string }[]; symptoms: string[] };
  checkups: ReportCheckup[];
  supplements: { id: string; name: string; dose: string }[];
  /** painkillers and OTC medicines taken inside the period (from the habit log) */
  medications: MedicationLine[];
  sleep?: { avgMin30?: number; avgMin90?: number; nights30: number; nights90: number; avgQuality30?: number };
  weight?: { avg30?: number; avg90?: number; latest: number; latestDate?: DateKey };
  /** home readings inside the period: averages and the latest ones (newest first) */
  readings?: { bp?: ReportBp; sugar?: ReportSugar };
  dna?: DnaLine[];
  /** the sections that exist, in document order */
  sections: ReportSection[];
}
export interface ReportBp { n: number; avg30?: { sys: number; dia: number; pulse?: number; n: number }; avgPeriod?: { sys: number; dia: number; pulse?: number; n: number }; list: { date: DateKey; time: string; sys: number; dia: number; pulse?: number }[] }
export interface ReportSugar { n: number; byContext: { context: GlucoseContext; n: number; avg: number }[]; list: { date: DateKey; time: string; mmol: number; context?: GlucoseContext }[] }
export const REPORT_READINGS_LISTED = 10;
export type ReportSection = 'basics' | 'labs' | 'cycle' | 'checkups' | 'supplements' | 'medications' | 'sleep' | 'weight' | 'readings' | 'dna';

const MIN_AVG = 3;
const alive = <T extends { deletedAt?: unknown }>(l: T[]): T[] => l.filter((x) => !x.deletedAt);
const round = (n: number, dp: number) => Math.round(n * 10 ** dp) / 10 ** dp;
const mean = (n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
const ageFrom = (birth: DateKey, today: DateKey) => { const [by, bm, bd] = birth.split('-').map(Number), [ty, tm, td] = today.split('-').map(Number); return ty - by - (tm < bm || (tm === bm && td < bd) ? 1 : 0); };

export function buildDoctorReport(input: ReportInput): DoctorReport {
  const { today, months } = input;
  const since = addMonthsKey(today, -months);
  const from30 = addDays(today, -30), from90 = addDays(today, -90);
  const sections: ReportSection[] = [];

  // labs: the latest result of each test inside the period (the previous one, if any, gives the change)
  const reports = alive(input.labs);
  const labs: ReportLab[] = [];
  for (const test of LAB_TESTS) {
    const points = seriesFor(reports, test.id);
    const last = points[points.length - 1];
    if (!last || last.date < since || last.date > today) continue;
    labs.push({ test: test.id, unit: last.unit, value: last.value, date: last.date, low: test.low, high: test.high, flag: flagOf(test, last.value), trend: trendOf(points, test.dp), previous: points.length > 1 ? points[points.length - 2].value : undefined });
  }
  labs.sort((a, b) => b.date.localeCompare(a.date) || a.test.localeCompare(b.test));

  // weight and sleep
  const body = alive(input.body).filter((b) => b.weightKg && b.date <= today).sort((a, b) => a.date.localeCompare(b.date));
  const avgW = (from: DateKey) => { const l = body.filter((b) => b.date > from).map((b) => b.weightKg!); return l.length >= 2 ? round(mean(l), 1) : undefined; };
  const lastBody = body[body.length - 1];
  const weightAll = lastBody ? { avg30: avgW(from30), avg90: avgW(from90), latest: lastBody.weightKg!, latestDate: lastBody.date } : undefined;
  const weight = weightAll && (weightAll.avg30 || weightAll.avg90) ? weightAll : undefined; // a lone weight is in the basics
  const nights = alive(input.sleep).filter((s) => s.kind !== 'nap' && s.durationMin && s.date <= today);
  const night = (from: DateKey) => nights.filter((s) => s.date > from);
  const n30 = night(from30), n90 = night(from90);
  const avgS = (l: typeof nights) => (l.length >= MIN_AVG ? Math.round(mean(l.map((s) => s.durationMin!))) : undefined);
  const q30 = n30.filter((s) => s.quality);
  const sleep = n90.length >= MIN_AVG ? { avgMin30: avgS(n30), avgMin90: avgS(n90), nights30: n30.length, nights90: n90.length, avgQuality30: q30.length >= MIN_AVG ? round(mean(q30.map((s) => s.quality!)), 1) : undefined } : undefined;

  // home readings: what she measured herself inside the period (averages need 2 or more readings)
  const inPeriod = (list: HomeReading[]) => list.filter((r) => r.date >= since && r.date <= today);
  const periodAvg = (kind: 'bp' | 'glucose', days: number, ctx?: GlucoseContext) => average(input.readings ?? [], kind, today, days, ctx);
  const bpAll = inPeriod(ofKind(input.readings ?? [], 'bp'));
  const sugarAll = inPeriod(ofKind(input.readings ?? [], 'glucose'));
  const days = Math.max(1, Math.round((Date.parse(`${today}T12:00:00`) - Date.parse(`${since}T12:00:00`)) / 86400000) + 1);
  const a30 = periodAvg('bp', 30), aP = periodAvg('bp', days);
  const bp: ReportBp | undefined = bpAll.length ? {
    n: bpAll.length,
    avg30: a30 ? { sys: a30.sys!, dia: a30.dia!, pulse: a30.pulse, n: a30.n } : undefined,
    avgPeriod: aP && aP.n !== a30?.n ? { sys: aP.sys!, dia: aP.dia!, pulse: aP.pulse, n: aP.n } : undefined,
    list: bpAll.slice(0, REPORT_READINGS_LISTED).map((r) => ({ date: r.date, time: r.time, sys: r.sys!, dia: r.dia!, pulse: r.pulse })),
  } : undefined;
  const byContext = GLUCOSE_CONTEXTS.flatMap((c) => { const a = periodAvg('glucose', days, c); return a ? [{ context: c, n: a.n, avg: a.mmol! }] : []; });
  const sugar: ReportSugar | undefined = sugarAll.length ? { n: sugarAll.length, byContext, list: sugarAll.slice(0, REPORT_READINGS_LISTED).map((r) => ({ date: r.date, time: r.time, mmol: r.mmol!, context: r.context })) } : undefined;
  const readings = bp || sugar ? { bp, sugar } : undefined;

  // cycle
  const sum = summarizeHistory(input.cycles);
  const recentCycles = input.cycles.filter((c) => c.start >= since && c.start <= today);
  const sym = new Map<string, number>();
  for (const c of recentCycles) for (const s of c.topSymptoms) sym.set(s, (sym.get(s) ?? 0) + 1);
  const cycle = input.cycles.length
    ? { cycles: sum.cycles, avgCycle: sum.avgCycle, avgPeriod: sum.avgPeriod, recent: recentCycles.slice(0, 6).map((c) => ({ start: c.start, periodLength: c.periodLength, cycleLength: c.cycleLength, peakFlow: c.peakFlow, avgFlow: c.avgFlow, avgCramps: c.avgCramps, peakCramps: c.peakCramps, flowColour: c.flowColour, flowColourEnd: c.flowColourEnd })), symptoms: [...sym.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 5).map(([k]) => k) }
    : undefined;

  const checkups: ReportCheckup[] = alive(input.checkups).filter((c) => c.lastDate || c.nextDue)
    .map((c) => ({ id: c.id, title: c.title, specialty: c.specialty, lastDate: c.lastDate, nextDue: c.nextDue, status: c.nextDue ? dueState(c.nextDue, today).kind : 'none' as const }))
    .sort((a, b) => (a.nextDue ?? '9999').localeCompare(b.nextDue ?? '9999') || a.title.localeCompare(b.title));
  const supplements = alive(input.supplements).filter((s) => !s.stoppedOn).map((s) => ({ id: s.id, name: s.name, dose: doseText(s) }));

  const medications = medicationsIn(input.habits ?? [], since, today);

  const p = input.profile ?? undefined;
  const age = p?.birthDate ? ageFrom(p.birthDate, today) : p?.ageYears;
  const wKg = weight ? undefined : weightAll?.latest ?? p?.weightKg; // averages carry the weight when there are some
  const basics = age || p?.heightCm || wKg ? { age, heightCm: p?.heightCm, weightKg: wKg } : undefined;
  const dna = input.includeDna && input.dna?.length ? input.dna : undefined;

  if (basics) sections.push('basics');
  if (labs.length) sections.push('labs');
  if (cycle) sections.push('cycle');
  if (checkups.length) sections.push('checkups');
  if (supplements.length) sections.push('supplements');
  if (medications.length) sections.push('medications');
  if (sleep) sections.push('sleep');
  if (weight) sections.push('weight');
  if (readings) sections.push('readings');
  if (dna) sections.push('dna');
  return { today, months, since, basics, labs, cycle, checkups, supplements, medications, sleep, weight, readings, dna, sections };
}

/** Is there anything to put in the report besides the basics? */
export const hasReportContent = (r: DoctorReport): boolean => r.sections.some((s) => s !== 'basics');
