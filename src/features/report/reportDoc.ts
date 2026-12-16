/**
 * The doctor report as a PDF document (pure given `t`). Each area is one switch (`include`); an area without data in the period is simply not there.
 * Order: header, questions for my doctor, about me (allergies, diet), medicines and treatments, supplements, labs (a table per test), home readings,
 * cycle, sleep, mood and stress, screens, body, check-ups, everyday numbers, then the areas that are off by default (journal, cannabis and alcohol, DNA).
 * Units on every value; reference ranges where the app has them.
 */
import type { TFunction } from 'i18next';
import type { PracticeSession, SkinLogEntry, SkinProduct, BodyEntry, Checkup, CycleDay, DateKey, FoodLogEntry, HomeReading, LabReport, MoodEntry, Profile, Screening, SleepEntry, SupplementStackItem, Treatment, VentEntry, WaterEntry, Workout, ActivityDay } from '../../lib/db/entities.ts';
import type { ChangeRec } from '../../lib/db/change-entities.ts';
import type { HabitEntry } from '../../lib/db/habit-entities.ts';
import type { HistoryRecord } from '../../lib/db/health-entities.ts';
import type { HairLogEntry, HairProduct } from '../../lib/db/hair-entities.ts';
import { ALLERGIES, historyLabel, ofHistoryKind } from '../../lib/medicalHistory.ts';
import type { CycleRecord } from '../../lib/cycle-history.ts';
import { summarizeHistory } from '../../lib/cycle-history.ts';
import { medicationsIn } from '../../lib/habits.ts';
import { LAB_TESTS, flagOf, labName, seriesFor } from '../../lib/labs/tests.ts';
import { bpCategory, ofKind, SIMPLE, sugarCategory } from '../../lib/readings.ts';
import { entryMinutes } from '../../lib/sleep.ts';
import { stressOf } from '../../lib/stress.ts';
import { doseText } from '../../lib/supplements/stack.ts';
import { doseSummary, groupRecords } from '../../lib/supplements/shelf.ts';
import { suppLabel } from '../../lib/supplements/names.ts';
import type { Block, Cell, PdfDoc } from '../../lib/pdf/model.ts';
import { dayText, whoLine } from '../pdf/header.ts';
import { dueState } from '../../lib/checkups.ts';
import { dayTotals } from '../nutrition/diary.ts';
import { averageTotals } from '../nutrition/macroSplit.ts';
import { mergeSupplementAverages } from '../nutrition/supplementNutrients.ts';
import { dailyTargets } from '../nutrition/targets.ts';
import { NUTRIENT_UNITS, type NutrientKey } from '../../lib/foods/types.ts';
import '../nutrition/strings.ts';
import { mergeWeights } from '../review/period.ts';
import { formatStartWhen, sortKey, startWhenOf, type StartWhen } from '../../lib/approxDate.ts';
import type { Detail, Include } from './areas.ts';
import '../pdf/strings.ts';
import '../labs/readingStrings.ts';
import '../cycle/strings.ts';
import '../habits/strings.ts';
import '../today/strings.ts';
import '../review/strings.ts';
import '../mind/practiceStrings.ts';
import { highestSpf, spfLabel } from '../../lib/skin/spf.ts';
import { stepDays } from '../../lib/skin/stepAdherence.ts';
import { adherenceText } from '../../lib/adherence.ts';
import { practiceSummary } from '../../lib/mind/practice.ts';
import '../skincare/strings.ts';
import '../haircare/strings.ts';
import './strings.ts';
import { dietOf } from '../../lib/diet.ts';
import { levelFrom } from '../../lib/skin/level.ts';
import { haveFrom, planNights } from '../../lib/skin/plan.ts';
import { isTreatMask } from '../../lib/skin/masks.ts';

export interface DnaLineIn { topic: string; headline: string; text: string }
export interface ReportInput {
  today: DateKey; range: { from: DateKey; to: DateKey };
  profile?: (Partial<Profile> & { name?: string }) | null;
  treatments: Treatment[]; supplements: SupplementStackItem[]; labs: LabReport[]; readings: HomeReading[];
  cycles: CycleRecord[]; cycleDays: CycleDay[]; checkups: Checkup[]; sleep: SleepEntry[]; mood: MoodEntry[]; screenings: Screening[];
  body: BodyEntry[]; changes: ChangeRec[]; food: FoodLogEntry[]; water: WaterEntry[]; activity: ActivityDay[]; workouts: Workout[];
  habits: HabitEntry[]; vent: VentEntry[]; dna?: DnaLineIn[];
  /** live medical history records (used so About me -> Allergies always matches My history, translated to the report language) */
  history?: readonly HistoryRecord[];
  /** skin and hair care: their own section, never part of the medicines */
  practice?: PracticeSession[];
  /** calendar completions (the routine's done days; with the skin steps they give the sunscreen line) */
  completions?: { itemId: string; date: DateKey; status?: string }[];
  skinShelf?: SkinProduct[]; skinLog?: SkinLogEntry[]; hairShelf?: HairProduct[]; hairLog?: HairLogEntry[];
  /** hook: "questions for my doctor" (the visit-prep tracker fills this when it exists) */
  questions?: string[];
  /** hook: extra sections from trackers that arrive later (peptides, symptom diary, medical history, ...), each with its own switch id */
  extra?: { id: string; blocks: Block[] }[];
  /** hook: extra rows for the page-1 summary (src/lib/trackersReport.ts `trackerSummary`) */
  extraSummary?: [string, string][];
}

const alive = <T extends { deletedAt?: unknown }>(l: readonly T[]): T[] => l.filter((x) => !x.deletedAt);
const inR = (d: string | undefined, r: { from: string; to: string }) => !!d && d >= r.from && d <= r.to;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
/** a fixed number of decimals (97,0 cm next to 97,4 cm) */
const fx = (n: number, lang: string, dp = 1) => n.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
const num = (n: number, lang: string, dp = 1) => n.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: dp });
const hmin = (m: number) => `${Math.floor(m / 60)} h ${String(Math.round(m % 60)).padStart(2, '0')} min`;
const fmtRef = (low: number | undefined, high: number | undefined, unit: string, lang: string) =>
  low != null && high != null ? `${num(low, lang, 2)} – ${num(high, lang, 2)} ${unit}` : high != null ? `< ${num(high, lang, 2)} ${unit}` : low != null ? `> ${num(low, lang, 2)} ${unit}` : '';

export type { Detail };
/** Report order of the sections: daily habits right after the medicines, then the clinical numbers, then the rest. Same order as the Include chips. */
export const REPORT_ORDER = ['profile', 'meds', 'supplements', 'nutrition', 'lifestyle', 'sleep', 'labs', 'readings', 'cycle', 'symptoms', 'history', 'checkups', 'teeth', 'care', 'mood', 'screens', 'body', 'visits', 'peptides', 'practice', 'journal', 'private', 'dna'] as const;
/** The same areas in brief form: current items only, latest values, one chart where it helps, no long tables and no appendix. */
const briefify = (blocks: Block[]): Block[] => blocks.map((b): Block => (b.t === 'table' ? { ...b, rows: b.rows.slice(0, 3) } : b.t === 'list' ? { ...b, items: b.items.slice(0, 5) } : b));

export function buildReportDoc(i: ReportInput, include: Include, t: TFunction, lang: string, detail: Detail = 'full'): PdfDoc {
  const short = detail === 'short';
  const R = i.range, D = (d: string) => dayText(d, lang), r = (k: string, o?: Record<string, unknown>) => t(`report.d.${k}`, o as never) as unknown as string;
  const blocks: Block[] = [];
  // sections are collected by id and put in the report order at the end (the Include chips follow the same order, see AREAS)
  const parts = new Map<string, Block[]>();
  const section = (id: string, title: string, ...b0: Block[]) => { const b = b0.filter((x) => !(x.t === 'p' && x.text === '')); if (b.length) parts.set(id, [{ t: 'h2', text: title }, ...b]); };

  // questions for my doctor (hook)

  // about me
  if (include.profile && i.profile) {
    const p = i.profile, rows: [string, string][] = [];
    const tStr = (k: string, o?: Record<string, unknown>) => t(k as never, o as never) as unknown as string;
    const hasHistoryAllergies = (i.history ?? []).some((rec) => rec.kind === 'allergy');
    const allergyList = hasHistoryAllergies
      ? ofHistoryKind(i.history!, 'allergy').map((rec) => historyLabel(rec, tStr)).reverse()
      : (p.allergies ?? []).map((a) => ((ALLERGIES as readonly string[]).includes(a) ? tStr(`tracker.allergy.${a}`) : a));
    if (allergyList.length) rows.push([r('allergies'), allergyList.join(', ')]);
    if (p.diet) rows.push([r('diet'), (t(`report.d.dietKind.${dietOf(p)}`, { defaultValue: p.diet } as never) as unknown as string)]);
    if (p.dislikes?.length) rows.push([r('dislikes'), p.dislikes.join(', ')]);
    if (p.pregnancyMode && p.pregnancyMode !== 'off') rows.push([r('pregnancy'), r(`preg.${p.pregnancyMode}`)]);
    if (rows.length) section('profile', r('aboutMe'), { t: 'kv', rows });
  }

  // an item logged in both stores (e.g. iron) is shown once, under the one logged first; supplements never mix with medicines
  const norm = (n: string) => n.trim().toLowerCase();
  const medFirst = new Map(alive(i.treatments).map((m) => [norm(m.name), m.createdAt]));
  const suppList = alive(i.supplements).filter((s) => { const m = medFirst.get(norm(s.name)); return !(m !== undefined && m <= s.createdAt); });
  const medList = alive(i.treatments).filter((m) => { const s = alive(i.supplements).find((x) => norm(x.name) === norm(m.name)); return !(s && s.createdAt < m.createdAt); });
  // medicines and treatments (current and stopped, dated) + what changed
  const changesOf = (store: string, id: string, fields: string[]) => i.changes.filter((c) => c.store === store && c.entityId === id && fields.includes(c.field)).sort((a, b) => a.at.localeCompare(b.at));
  if (include.meds) {
    const rows: Cell[][] = [];
    for (const m of medList) {
      const start = m.startedOn ?? changesOf('treatments', m.id, ['name', 'dose', 'startedOn'])[0]?.day ?? m.createdAt.slice(0, 10);
      if (start > R.to || (m.endedOn && m.endedOn < R.from) || (short && m.endedOn)) continue;
      const dose = changesOf('treatments', m.id, ['dose']).filter((c) => c.from != null);
      rows.push([{ text: m.name, bold: true }, r(`kind.${m.kind}`), m.dose ?? '', m.startWhen ? formatStartWhen(m.startWhen, lang) : D(start), m.endedOn ? D(m.endedOn) : r('ongoing'), [m.prescriber, dose.length ? dose.map((c) => `${D(c.day)}: ${String(c.from)} > ${String(c.to ?? '')}`).join('; ') : '', m.note].filter(Boolean).join('. ')]);
    }
    const bs: Block[] = [];
    const txtM = (c: Cell | undefined) => (c === undefined ? '' : typeof c === 'string' ? c : c.text);
    if (short && rows.length) bs.push({ t: 'p', text: rows.map((row) => `${txtM(row[0])} (${r('sinceDate', { date: txtM(row[3]) })})`).join('; ') });
    else if (rows.length) bs.push({ t: 'table', cols: [{ label: r('colName'), w: 2.4 }, { label: r('colKind'), w: 1.4 }, { label: r('colDose'), w: 1.5 }, { label: r('colStart'), w: 1.4 }, { label: r('colStop'), w: 1.4 }, { label: r('colNote'), w: 3 }], rows });
    const otc = medicationsIn(i.habits, R.from, R.to);
    if (otc.length) bs.push({ t: 'h3', text: r('otc') }, { t: 'table', cols: [{ label: r('colName'), w: 3 }, { label: r('colTimes'), w: 1.2 }, { label: r('colDose'), w: 1.6 }, { label: r('colLast'), w: 1.6 }], rows: otc.map((o) => [{ text: t(`habits.sub.painkiller.${o.sub}`, { defaultValue: o.sub }) as string, bold: true }, String(o.times), o.dose ?? '', D(o.lastDate)]) });
    section('meds', r('meds'), ...bs);
  }

  const ed = (d: string) => Date.parse(`${d}T12:00:00Z`) / 864e5;
  // supplements: their own section, never mixed with medicines. An item logged in both stores is shown once, under the one logged first.
  if (include.supplements) {
    const rawRows: { base: Cell[]; taken: string; pct: number; doneCount: number; key: string }[] = [];
    const doneComps = (i.completions ?? []).filter((c) => !(c as { deletedAt?: unknown }).deletedAt && (c.status ?? 'done') === 'done' && inR(c.date, R));
    // one row per product: a supplement taken twice a day (a morning and an evening record) is ONE row, as on the shelf
    const hers = suppList.filter((s) => !(s.inventoryItemId == null && !s.ownedOn && !s.startedOn)); // a guide suggestion is not hers
    for (const g of groupRecords(hers)) {
      const startOf = (s: SupplementStackItem) => s.startedOn ?? s.ownedOn ?? s.createdAt.slice(0, 10);
      const first = [...g.records].sort((a, b) => startOf(a).localeCompare(startOf(b)))[0];
      const start = startOf(first);
      const stops = g.records.map((s) => s.stoppedOn ?? s.ranOutAt); // a used-up supplement stops counting on the day it ran out
      const stop = stops.every(Boolean) ? [...stops].sort().at(-1) : undefined;
      if (start > R.to || (stop && stop < R.from) || (short && stop)) continue;
      const ch = g.records.flatMap((s) => changesOf('supplements', s.id, ['dose', 'doseUnit']).filter((c) => c.from != null)).sort((a, b) => a.at.localeCompare(b.at));
      const many = g.records.length > 1;
      const units = new Set(g.records.map((s) => s.doseUnit));
      const perDayN = g.records.reduce((n, s) => n + s.dose, 0);
      const dose = many
        ? [doseSummary(g), g.slots.map((x) => r(`suppSlot.${x}`)).join(' + '), units.size === 1 && perDayN > 0 ? `(${r('suppDay', { n: perDayN })})` : ''].filter(Boolean).join(' ')
        : doseText(g.records[0]);
      const brief = (v?: string) => { const s = (v ?? '').trim(); if (!s || /^notes:/i.test(s) || (lang === 'hr' && s.length > 60)) return ''; return s.length > 45 ? `${s.slice(0, 42)}…` : s; };
      const reasons = [...new Set(g.records.map((s) => brief(s.reason)).filter(Boolean))];
      const recIds = new Set(g.records.map((s) => s.id));
      const takenDates = new Set(doneComps.filter((c) => recIds.has(c.itemId)).map((c) => c.date));
      const winFrom = start > R.from ? start : R.from;
      const winTo = stop && stop < R.to ? stop : R.to;
      const totalDays = Math.max(1, Math.round(ed(winTo) - ed(winFrom)) + 1);
      const pctVal = Math.min(100, Math.round((takenDates.size / totalDays) * 100));
      const taken = takenDates.size > 0
        ? r('takenDays', { done: takenDates.size, total: totalDays, pct: pctVal })
        : '';
      rawRows.push({
        base: [{ text: suppLabel(g.name, lang), bold: true }, dose, first.startWhen ? formatStartWhen(first.startWhen, lang) : D(start), stop ? D(stop) : r('ongoing'), [reasons.join('. '), ch.length ? ch.map((c) => `${D(c.day)}: ${String(c.from)} > ${String(c.to ?? '')}`).join('; ') : ''].filter(Boolean).join('. ')],
        taken,
        pct: pctVal,
        doneCount: takenDates.size,
        key: norm(g.name),
      });
    }
    const txt = (c: Cell | undefined) => (c === undefined ? '' : typeof c === 'string' ? c : c.text);
    const hasTaken = rawRows.some((x) => x.taken);
    // short: show only the most active / commonly taken supplements (adherence >= 50% or top 5) as a clean concise summary instead of the full table
    if (short && rawRows.length) {
      const sorted = [...rawRows].sort((a, b) => b.pct - a.pct || b.doneCount - a.doneCount);
      const frequent = hasTaken ? sorted.filter((x) => x.pct >= 50) : sorted;
      const shown = (frequent.length ? frequent : sorted).slice(0, 5);
      const omitted = rawRows.length - shown.length;
      const line = shown.map((x) => `${txt(x.base[0])}${txt(x.base[1]) ? ` ${txt(x.base[1])}` : ''} (${r('sinceDate', { date: txt(x.base[2]) })}${x.taken ? `, ${x.taken}` : ''})`).join('; ');
      section('supplements', r('supplements'), { t: 'p', text: omitted > 0 ? `${line}; ${r('suppMoreOccasional', { count: omitted })}` : line });
    } else if (rawRows.length) {
      const cols = hasTaken
        ? [{ label: r('colName'), w: 2.1 }, { label: r('colDose'), w: 2.1 }, { label: r('colTaken'), w: 1.7 }, { label: r('colStart'), w: 1.3 }, { label: r('colStop'), w: 1.3 }, { label: r('colNote'), w: 1.8 }]
        : [{ label: r('colName'), w: 2.3 }, { label: r('colDose'), w: 2.4 }, { label: r('colStart'), w: 1.5 }, { label: r('colStop'), w: 1.5 }, { label: r('colNote'), w: 2.2 }];
      const rows = hasTaken
        ? rawRows.map((x) => [x.base[0], x.base[1], x.taken, x.base[2], x.base[3], x.base[4]])
        : rawRows.map((x) => x.base);
      section('supplements', r('supplements'), { t: 'table', cols, rows });
    }
  }

  // nutrition & micronutrients: daily averages (food + taken supplements combined, skipping unlogged days) with EFSA targets and low/high flags
  if (include.nutrition !== false) {
    const foodInR = alive(i.food).filter((e) => inR(e.date, R));
    const foodDays = new Set(foodInR.map((e) => e.date)).size;
    const baseAvg = averageTotals(foodInR, R.from, R.to);
    const normComps = (i.completions ?? []).map((c) => ({
      itemId: c.itemId,
      date: c.date,
      status: c.status ?? 'done',
      deletedAt: (c as { deletedAt?: string }).deletedAt,
    }));
    const combined = mergeSupplementAverages(baseAvg, suppList, normComps, R.from, R.to);
    const T = combined.totals;
    const targets = dailyTargets({ ageYears: i.profile?.ageYears, weightKg: i.profile?.weightKg });
    // EFSA safe upper limits (in Nutrition DB units: ug / mg) for flagging very high daily averages
    const UL: Partial<Record<NutrientKey, number>> = {
      vitD: 100, fe: 45, zn: 25, ca: 2500, se: 255, vitA: 3000, vitE: 300, vitC: 2000, folate: 1000, i: 600,
    };
    const CORE_MICROS: NutrientKey[] = ['vitD', 'fe', 'b12', 'folate', 'ca', 'mg', 'zn', 'vitC', 'ala'];
    const EXT_MICROS: NutrientKey[] = ['vitA', 'vitE', 'vitK', 'choline', 'k', 'na', 'se', 'i'];
    const allMicros: NutrientKey[] = [...CORE_MICROS, ...EXT_MICROS];
    const fmtN = (v: number, unit: string, key?: NutrientKey) => ((unit === 'g' && key !== 'ala') || v >= 100 ? num(v, lang, 0) : num(v, lang, 1));
    const microRows: Cell[][] = [];
    for (const k of allMicros) {
      const v = T[k];
      if (v == null || !(v > 0)) continue;
      const unit = NUTRIENT_UNITS[k] === 'ug' ? 'µg' : NUTRIENT_UNITS[k];
      const tgt = targets[k];
      const ul = UL[k];
      const pctVal = tgt ? Math.round((v / tgt.amount) * 100) : null;
      const isOverUl = ul != null && v > ul;
      const isHighMax = tgt?.kind === 'max' && v > tgt.amount;
      const isLow = tgt?.kind === 'min' && pctVal != null && pctVal < 70;
      const flag = isOverUl || isHighMax ? ('high' as const) : isLow ? ('low' as const) : undefined;
      if (short && !CORE_MICROS.includes(k) && !flag) continue;
      const partial = k !== 'i' && combined.unknownCount[k] > 0 && foodDays > 0;
      const valText = `${fmtN(v, unit, k)}${partial ? '+' : ''} ${unit}`;
      const tgtText = tgt ? `${tgt.kind === 'max' ? '≤ ' : ''}${fmtN(tgt.amount, unit, k)} ${unit}` : '';
      const pctText = pctVal != null ? `${pctVal}%` : '';
      const statusCell: Cell = flag === 'high'
        ? { text: r('nutrHigh'), flag: 'high' }
        : flag === 'low'
          ? { text: r('nutrLow'), flag: 'low' }
          : tgt ? r('nutrOk') : '';
      microRows.push([
        { text: t(`food.nutrient.${k}`) as unknown as string, bold: true },
        { text: valText, flag },
        tgtText,
        pctText,
        statusCell,
      ]);
    }
    const kvRows: [string, string][] = [];
    if (foodDays > 0) kvRows.push([r('nutrLoggedDays'), r('daysN', { count: foodDays })]);
    if (T.kcal != null && T.kcal > 0) kvRows.push([r('nutrEnergy'), `${num(T.kcal, lang, 0)} kcal`]);
    const macroParts = [
      T.protein != null && T.protein > 0 ? `${r('protein')} ${num(T.protein, lang, 0)} g` : '',
      T.carbs != null && T.carbs > 0 ? `${r('nutrCarbs')} ${num(T.carbs, lang, 0)} g` : '',
      T.fat != null && T.fat > 0 ? `${r('nutrFat')} ${num(T.fat, lang, 0)} g` : '',
    ].filter(Boolean);
    if (macroParts.length) kvRows.push([r('nutrMacros'), macroParts.join(' · ')]);
    const fibreOmegaParts = [
      T.fibre != null && T.fibre > 0 ? `${r('nutrFibre')} ${num(T.fibre, lang, 0)} g${targets.fibre ? ` (${Math.round((T.fibre / targets.fibre.amount) * 100)}%)` : ''}` : '',
      T.ala != null && T.ala > 0 ? `${r('nutrOmega3')} ${num(T.ala, lang, 1)} g` : '',
    ].filter(Boolean);
    if (fibreOmegaParts.length) kvRows.push([r('nutrFibreOmega'), fibreOmegaParts.join(' · ')]);
    const nutrBlocks: Block[] = [];
    if (kvRows.length) nutrBlocks.push({ t: 'kv', rows: kvRows });
    if (microRows.length) {
      nutrBlocks.push({
        t: 'table',
        cols: [
          { label: r('colNutrient'), w: 2.6 },
          { label: r('colDailyAvg'), w: 1.8, align: 'r' },
          { label: r('colTarget'), w: 1.8, align: 'r' },
          { label: r('colPct'), w: 1.3, align: 'r' },
          { label: r('colStatus'), w: 2.3 },
        ],
        rows: microRows,
        note: r('nutrNote'),
      });
    }
    if (nutrBlocks.length) section('nutrition', r('nutrition'), ...nutrBlocks);
  }

  const appendix: Block[] = [];
  const mm = (l: number[], dp = 0) => `${num(Math.min(...l), lang, dp)} – ${num(Math.max(...l), lang, dp)}`;
  const pct = (n: number, of: number) => `${Math.round((n / of) * 100)} %`;

  // labs: a chart (2 or more results, reference range shaded) and a table per test, all results in the period
  if (include.labs) {
    const reports = alive(i.labs), bs: Block[] = [], latest: Cell[][] = [];
    for (const test of LAB_TESTS) {
      const pts = seriesFor(reports, test.id).filter((p) => inR(p.date, R));
      if (!pts.length) continue;
      if (short) { // latest value with the one before it; the full history only for a test that is outside its range now
        const z = pts[pts.length - 1], pv = pts.length > 1 ? pts[pts.length - 2] : undefined, f = flagOf(test, z.value);
        latest.push([{ text: labName(test, lang), bold: true }, { text: `${num(z.value, lang, test.dp)} ${z.unit}`, flag: f === 'normal' ? undefined : f }, pv ? `${num(pv.value, lang, test.dp)} ${pv.unit}` : '', D(z.date), f === 'normal' ? r('inRange') : r(f)]);
        if (f === 'normal') continue;
      }
      const ref = fmtRef(test.low, test.high, test.unit, lang);
      bs.push({ t: 'h3', text: `${labName(test, lang)} (${test.unit})${ref ? `, ${r('reference')}: ${ref}` : ''}` });
      if (pts.length > 1) bs.push({ t: 'chart', chart: { h: short ? 86 : undefined, title: '', unit: test.unit, series: [{ label: labName(test, lang), points: pts.map((p) => ({ x: ed(p.date), y: p.value })) }], band: test.low != null || test.high != null ? { low: test.low, high: test.high, label: r('reference') } : undefined, xFirst: D(pts[0].date), xLast: D(pts[pts.length - 1].date) } });
      bs.push({ t: 'table', cols: [{ label: r('colDate'), w: 2 }, { label: r('colValue'), w: 2, align: 'r' }, { label: r('colFlag'), w: 2 }], rows: pts.map((p) => { const f = flagOf(test, p.value); return [D(p.date), { text: `${num(p.value, lang, test.dp)} ${p.unit}`, flag: f === 'normal' ? undefined : f }, f === 'normal' ? r('inRange') : r(f)]; }) });
    }
    if (short && latest.length) bs.unshift({ t: 'table', cols: [{ label: r('colName'), w: 2.6 }, { label: r('latest'), w: 2, align: 'r' }, { label: r('previous'), w: 2, align: 'r' }, { label: r('colDate'), w: 1.8 }, { label: r('colFlag'), w: 2.6 }], rows: latest });
    section('labs', r('labs'), ...bs);
  }

  // home readings: statistics, a chart and the last 10; the full list goes in the appendix
  const LAST = 10;
  if (include.readings) {
    const rd = alive(i.readings).filter((x) => inR(x.date, R)), bs: Block[] = [];
    const bp = ofKind(rd, 'bp').reverse(); // oldest first
    if (bp.length) {
      const inN = bp.filter((x) => bpCategory(x.sys!, x.dia!) === 'normal').length;
      const cols = [{ label: r('colDate'), w: 2 }, { label: r('colTime'), w: 1 }, { label: 'mmHg', w: 1.6, align: 'r' as const }, { label: r('pulseBpm'), w: 1.2, align: 'r' as const }, { label: r('colFlag'), w: 2.4 }];
      const rowsOf = (l: typeof bp): Cell[][] => l.map((x) => { const c = bpCategory(x.sys!, x.dia!); return [D(x.date), x.time, { text: `${x.sys}/${x.dia}`, flag: c === 'normal' ? undefined : (c === 'elevated' ? 'warn' : 'high') }, x.pulse ? String(x.pulse) : '', r(`cat.${c}`)]; });
      bs.push({ t: 'h3', text: r('bp') }, (short ? { t: 'p' as const, text: '' } : { t: 'kv', rows: [[r('n'), String(bp.length)], [r('mean'), `${Math.round(mean(bp.map((x) => x.sys!)))}/${Math.round(mean(bp.map((x) => x.dia!)))} mmHg`], [r('minmaxSys'), `${mm(bp.map((x) => x.sys!))} mmHg`], [r('minmaxDia'), `${mm(bp.map((x) => x.dia!))} mmHg`], [r('inNormal'), pct(inN, bp.length)]] }));
      if (bp.length > 1) bs.push({ t: 'chart', chart: { h: short ? 86 : undefined, title: '', unit: 'mmHg', series: [{ label: r('sys'), points: bp.map((x) => ({ x: ed(x.date), y: x.sys! })) }, { label: r('dia'), dashed: true, points: bp.map((x) => ({ x: ed(x.date), y: x.dia! })) }], xFirst: D(bp[0].date), xLast: D(bp[bp.length - 1].date) } });
      if (!short) bs.push({ t: 'p', text: r('lastN', { n: Math.min(LAST, bp.length) }), muted: true }, { t: 'table', cols, rows: rowsOf(bp.slice(-LAST).reverse()), note: r('bpRef') });
      if (!short && bp.length > LAST) appendix.push({ t: 'h3', text: r('bp') }, { t: 'table', cols, rows: rowsOf([...bp].reverse()) });
    }
    const gl = ofKind(rd, 'glucose').reverse();
    if (gl.length && !short) {
      const cat = (x: (typeof gl)[number]) => sugarCategory(x.mmol!, x.context ?? 'random');
      const inN = gl.filter((x) => cat(x) === 'normal').length;
      const cols = [{ label: r('colDate'), w: 2 }, { label: r('colTime'), w: 1 }, { label: 'mmol/L', w: 1.4, align: 'r' as const }, { label: r('colWhen'), w: 2.2 }, { label: r('colFlag'), w: 2 }];
      const rowsOf = (l: typeof gl): Cell[][] => l.map((x) => { const c = cat(x); return [D(x.date), x.time, { text: num(x.mmol!, lang, 1), flag: c === 'normal' ? undefined : (c === 'low' ? 'low' : c === 'raised' ? 'warn' : 'high') }, x.context ? r(`ctx.${x.context}`) : '', r(`cat.${c}`)]; });
      bs.push({ t: 'h3', text: `${r('glucose')} (mmol/L)` }, (short ? { t: 'p' as const, text: `${r('avgOf', { n: gl.length, v: `${num(mean(gl.map((x) => x.mmol!)), lang, 1)} mmol/L` })}; ${mm(gl.map((x) => x.mmol!), 1)} mmol/L; ${pct(inN, gl.length)} ${r('inNormal')}` } : { t: 'kv', rows: [[r('n'), String(gl.length)], [r('mean'), `${num(mean(gl.map((x) => x.mmol!)), lang, 1)} mmol/L`], [r('minmax'), `${mm(gl.map((x) => x.mmol!), 1)} mmol/L`], [r('inNormal'), pct(inN, gl.length)]] }));
      if (gl.length > 1 && !short) bs.push({ t: 'chart', chart: { title: '', unit: 'mmol/L', series: [{ label: r('glucose'), points: gl.map((x) => ({ x: ed(x.date), y: x.mmol! })) }], band: { low: 3.9, high: 5.5, label: r('fastingRange') }, xFirst: D(gl[0].date), xLast: D(gl[gl.length - 1].date) } });
      if (!short) bs.push({ t: 'p', text: r('lastN', { n: Math.min(LAST, gl.length) }), muted: true }, { t: 'table', cols, rows: rowsOf(gl.slice(-LAST).reverse()), note: r('sugarRef') });
      if (!short && gl.length > LAST) appendix.push({ t: 'h3', text: `${r('glucose')} (mmol/L)` }, { t: 'table', cols, rows: rowsOf([...gl].reverse()) });
    }
    for (const k of ['pulse', 'temp'] as const) {
      const l = ofKind(rd, k).reverse();
      if (!l.length) continue;
      const u = k === 'pulse' && lang === 'hr' ? '/min' : SIMPLE[k].unit, sp = u.startsWith('/') ? '' : ' ', dp = SIMPLE[k].dp, cols = [{ label: r('colDate'), w: 2 }, { label: r('colTime'), w: 1 }, { label: u, w: 1.4, align: 'r' as const }];
      const rowsOf = (x: typeof l): Cell[][] => x.map((y) => [D(y.date), y.time, num(y.value!, lang, dp)]);
      bs.push({ t: 'h3', text: `${t(`readings.kind.${k}`)} (${u})` }, (short ? { t: 'p' as const, text: `${r('avgOf', { n: l.length, v: `${num(mean(l.map((x) => x.value!)), lang, dp)}${sp}${u}` })}; ${mm(l.map((x) => x.value!), dp)}${sp}${u}` } : { t: 'kv', rows: [[r('n'), String(l.length)], [r('mean'), `${num(mean(l.map((x) => x.value!)), lang, dp)}${sp}${u}`], [r('minmax'), `${mm(l.map((x) => x.value!), dp)}${sp}${u}`]] }),
        ...(short ? [] : [{ t: 'p' as const, text: r('lastN', { n: Math.min(LAST, l.length) }), muted: true }, { t: 'table' as const, cols, rows: rowsOf(l.slice(-LAST).reverse()) }]));
      if (!short && l.length > LAST) appendix.push({ t: 'h3', text: `${t(`readings.kind.${k}`)} (${u})` }, { t: 'table', cols, rows: rowsOf([...l].reverse()) });
    }
    section('readings', r('readings'), ...bs);
  }

  // cycle: detail and symptoms
  if (include.cycle) {
    const recent = i.cycles.filter((c) => inR(c.start, R)), days = alive(i.cycleDays).filter((d) => inR(d.date, R)), bs: Block[] = [];
    const sum = summarizeHistory(i.cycles);
    if (recent.length) {
      const rows: [string, string][] = [];
      if (sum.avgCycle) rows.push([r('avgCycle'), r('daysN', { count: sum.avgCycle })]);
      if (sum.avgPeriod) rows.push([r('avgPeriod'), r('daysN', { count: sum.avgPeriod })]);
      if (rows.length) bs.push({ t: 'kv', rows });
      const lens = [...recent].reverse().filter((c) => c.cycleLength);
      if (lens.length > 1 && !short) bs.push({ t: 'chart', chart: { title: r('cycleChart'), unit: r('daysUnit'), series: [{ label: r('cycleChart'), points: lens.map((c) => ({ x: ed(c.start), y: c.cycleLength! })) }], band: { low: 21, high: 35, label: r('typicalCycle') }, xFirst: D(lens[0].start), xLast: D(lens[lens.length - 1].start) } });
      const lvl = (k: string, v?: number) => (v == null ? '' : (t(k, { defaultValue: '' }) as string));
      void lvl;
      bs.push({ t: 'table', cols: [{ label: r('colStarted'), w: 1.7 }, { label: r('colPeriod'), w: 1.2 }, { label: r('colCycle'), w: 1.2 }, { label: r('colFlow'), w: 1.5 }, { label: r('colCramps'), w: 1.5 }, { label: r('colColour'), w: 1.8 }, { label: r('colSymptoms'), w: 3 }],
        rows: recent.slice(0, short ? 3 : 99).map((c) => [D(c.start), c.periodLength ? r('daysN', { count: c.periodLength }) : '', c.cycleLength ? r('daysN', { count: c.cycleLength }) : '', c.peakFlow ? r(`flow.${c.peakFlow}`) : '', c.peakCramps != null && c.peakCramps > 0 ? r(`crampsLvl.${['none', 'mild', 'moderate', 'strong', 'severe'][c.peakCramps]}`) : '', [c.flowColour, c.flowColourEnd].filter(Boolean).map((x) => t(`cycle.colour.${x}`) as string).join(' / ').replace(/­/g, ''), c.topSymptoms.map((s) => t(`cycle.symptom.${s}`, { defaultValue: s }) as string).join(', ')]) });
    }
    const tests = days.filter((d) => d.basalTempC || d.ovulationTest || d.pregnancyTest).sort((a, b) => a.date.localeCompare(b.date));
    if (tests.length && !short) bs.push({ t: 'h3', text: r('cycleTests') }, { t: 'table', cols: [{ label: r('colDate'), w: 2 }, { label: r('bbt'), w: 1.6, align: 'r' }, { label: r('ovTest'), w: 1.6 }, { label: r('pregTest'), w: 1.6 }], rows: tests.map((d) => [D(d.date), d.basalTempC ? `${num(d.basalTempC, lang, 2)} °C` : '', d.ovulationTest ? r(`test.${d.ovulationTest}`) : '', d.pregnancyTest ? r(`test.${d.pregnancyTest}`) : '']) });
    const sym = new Map<string, number>(); for (const d of days) for (const s of d.symptoms ?? []) sym.set(s, (sym.get(s) ?? 0) + 1);
    if (sym.size) bs.push({ t: 'h3', text: r('symptomsLogged') }, { t: 'table', cols: [{ label: r('colSymptom'), w: 4 }, { label: r('colDays'), w: 1.4, align: 'r' }], rows: [...sym.entries()].sort((a, b) => b[1] - a[1]).slice(0, short ? 3 : 99).map(([s, n]) => [t(`cycle.symptom.${s}`, { defaultValue: s }) as string, String(n)]) });
    section('cycle', r('cycle'), ...bs);
  }

  // sleep
  if (include.sleep) {
    const nights = alive(i.sleep).filter((s) => s.kind !== 'nap' && inR(s.date, R)), mins = nights.map((s) => entryMinutes(s)).filter((m): m is number => !!m && m > 0);
    if (mins.length) {
      const q = nights.map((s) => s.quality).filter((x): x is NonNullable<typeof x> => !!x);
      const rows: [string, string][] = short ? [[r('avgSleep'), `${hmin(mean(mins))} (${r('nights').toLowerCase()}: ${mins.length}; ${hmin(Math.min(...mins))} – ${hmin(Math.max(...mins))})`]] : [[r('nights'), String(mins.length)], [r('avgSleep'), hmin(mean(mins))], [r('shortLong'), `${hmin(Math.min(...mins))} – ${hmin(Math.max(...mins))}`]];
      if (q.length && !short) rows.push([r('avgQuality'), `${num(mean(q), lang, 1)} / 5`]);
      const naps = alive(i.sleep).filter((s) => s.kind === 'nap' && inR(s.date, R)); if (naps.length && !short) rows.push([r('naps'), String(naps.length)]);
      section('sleep', r('sleep'), { t: 'kv', rows });
    }
  }

  // mood and stress
  if (include.mood) {
    const m = alive(i.mood).filter((x) => inR(x.date, R));
    if (m.length) {
      const c = new Map<string, number>(); for (const x of m) c.set(x.mood, (c.get(x.mood) ?? 0) + 1);
      const st = m.map((x) => stressOf(x)).filter((x): x is NonNullable<typeof x> => x != null);
      const rows: [string, string][] = [[r('checkins'), String(m.length)], [r('moods'), [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${(t(`today.mood.level.${k}`, { defaultValue: k }) as string).toLowerCase()} ${n}`).join(', ')]];
      if (st.length) rows.push([r('stress'), `${t(`review.p.stress${Math.min(5, Math.max(1, Math.round(mean(st))))}`) as string} (${num(mean(st), lang, 1)} / 5), ${r('highDays', { n: st.filter((x) => x >= 4).length })}`]);
      section('mood', r('mood'), { t: 'kv', rows });
    }
  }
  if (include.screens) {
    const s = alive(i.screenings).filter((x) => inR(x.date, R)).sort((a, b) => a.date.localeCompare(b.date));
    if (s.length) section('screens', r('screens'), { t: 'table', cols: [{ label: r('colDate'), w: 2 }, { label: 'PHQ-2 (0–6)', w: 2, align: 'r' }, { label: 'GAD-2 (0–6)', w: 2, align: 'r' }], rows: s.slice(short ? -2 : 0).map((x) => [D(x.date), { text: String(x.phqScore), flag: x.phqScore >= 3 ? 'warn' : undefined }, { text: String(x.gadScore), flag: x.gadScore >= 3 ? 'warn' : undefined }]), note: r('screensNote') });
  }

  // body: weight readings (every one) and measures
  if (include.body) {
    const bs: Block[] = [];
    const w = mergeWeights(i.body, i.changes).filter((x) => inR(x.day, R));
    if (w.length) bs.push({ t: 'kv', rows: [[r('weightLatest'), `${fx(w[w.length - 1].value, lang)} kg (${D(w[w.length - 1].day)})`], ...(w.length > 1 ? [[r('weightRange'), `${fx(Math.min(...w.map((x) => x.value)), lang)} – ${fx(Math.max(...w.map((x) => x.value)), lang)} kg`] as [string, string], [r('weightReadings'), String(w.length)] as [string, string]] : [])] });
    if (w.length > 1) bs.push({ t: 'chart', chart: { h: short ? 86 : undefined, title: r('weightChart'), unit: 'kg', series: [{ label: 'kg', points: w.map((x) => ({ x: ed(x.day), y: x.value })) }], xFirst: D(w[0].day), xLast: D(w[w.length - 1].day) } });
    if (w.length > 1 && !short) { const wc = [{ label: r('colDate'), w: 2 }, { label: 'kg', w: 1.4, align: 'r' as const }]; const wr = (l: typeof w): Cell[][] => l.map((x) => [D(x.day), fx(x.value, lang)]); bs.push({ t: 'p', text: r('lastN', { n: Math.min(LAST, w.length) }), muted: true }, { t: 'table', cols: wc, rows: wr(w.slice(-LAST).reverse()) }); if (w.length > LAST) appendix.push({ t: 'h3', text: r('weightChart') }, { t: 'table', cols: wc, rows: wr([...w].reverse()) }); }
    const ms = alive(i.body).filter((b) => inR(b.date, R) && (b.waistCm || b.hipsCm || b.chestCm || b.armCm || b.thighCm || b.bodyFatPct)).sort((a, b) => a.date.localeCompare(b.date));
    if (ms.length && !short) bs.push({ t: 'h3', text: r('measures') }, { t: 'table', cols: [{ label: r('colDate'), w: 1.8 }, { label: r('waist'), w: 1.2, align: 'r' }, { label: r('hips'), w: 1.2, align: 'r' }, { label: r('whr'), w: 1.5, align: 'r' }, { label: r('chest'), w: 1.2, align: 'r' }, { label: r('arm'), w: 1.2, align: 'r' }, { label: r('thigh'), w: 1.6, align: 'r' }, { label: r('bodyFat'), w: 1.2, align: 'r' }],
      rows: ms.map((b) => [D(b.date), b.waistCm ? `${fx(b.waistCm, lang)} cm` : '', b.hipsCm ? `${fx(b.hipsCm, lang)} cm` : '', b.waistCm && b.hipsCm ? num(b.waistCm / b.hipsCm, lang, 2) : '', b.chestCm ? `${fx(b.chestCm, lang)} cm` : '', b.armCm ? `${fx(b.armCm, lang)} cm` : '', b.thighCm ? `${fx(b.thighCm, lang)} cm` : '', b.bodyFatPct ? `${fx(b.bodyFatPct, lang)} %` : '']) });
    section('body', r('body'), ...bs);
  }

  // check-ups with their results
  if (include.checkups) {
    const rows = alive(i.checkups).filter((c) => c.lastDate || c.result).sort((a, b) => (b.lastDate ?? '').localeCompare(a.lastDate ?? '')).map((c): Cell[] => [{ text: c.title, bold: true }, c.lastDate ? D(c.lastDate) : r('never'), c.nextDue ? `${D(c.nextDue)}${dueState(c.nextDue, i.today).kind === 'now' ? ` (${r('due')})` : ''}` : '', c.result ?? '']);
    if (rows.length) section('checkups', r('checkups'), { t: 'table', cols: [{ label: r('colName'), w: 2.4 }, { label: r('colLast'), w: 1.6 }, { label: r('colNext'), w: 1.8 }, { label: r('colResult'), w: 3.6 }], rows });
  }

  // skin and hair care: products in use and treatments (microneedling, peels ...). Their own section, never under medicines.
  if (include.care) {
    type Started = { openedOn?: string; startWhen?: StartWhen; createdAt: string };
    const since = (p: Started) => { const s = startWhenOf(p.openedOn, p.startWhen); return s ? sortKey(s, i.today) : p.createdAt.slice(0, 10); }; // a rough start sorts by its approximate day
    const sinceText = (p: Started) => (p.startWhen ? formatStartWhen(p.startWhen, lang) : D(since(p)));
    const bs: Block[] = [];
    const here = (p: { ranOutAt?: string }) => !p.ranOutAt || (!short && p.ranOutAt >= R.from); // used up before the period (or any, in the short list) is no longer in use
    const skin = alive(i.skinShelf ?? []).filter((p) => p.type !== 'mask' && since(p) <= R.to && here(p));
    // the weekly frequencies of the actives, from the same plan Skincare shows (level and pregnancy applied)
    const lvl = levelFrom(alive(i.skinLog ?? []));
    const wk = planNights({ start: i.today, days: 7, have: haveFrom(skin), level: lvl, pregnancy: i.profile?.pregnancyMode ?? 'off', slowStart: lvl === 'gentle' });
    const cnt = (n: string) => wk.filter((x) => x.night === n).length;
    const hasAz = skin.some((p) => p.type === 'azelaic');
    const planBits = [cnt('R') ? r('plRet', { count: cnt('R') }) : '', cnt('G') ? r('plEx', { count: cnt('G') }) : '', hasAz ? (lvl === 'experienced' ? r('plAzAm') : cnt('A') ? r('plAz', { count: cnt('A') }) : '') : ''].filter(Boolean);
    const planLine: [string, string][] = planBits.length ? [[r('skinPlan'), `${planBits.join(', ')}${lvl === 'standard' ? '' : ` (${r(lvl === 'gentle' ? 'lvGentle' : 'lvExp')})`}`]] : [];
    const hairAll = alive(i.hairShelf ?? []).filter((p) => since(p) <= R.to && here(p));
    const hi = highestSpf(skin); // layered SPF products are not added up: the highest one is her protection
    const spfMax = hi ? spfLabel(hi, skin.some((p) => (p.info?.spf ?? 0) === hi && p.info?.spfPlus)) : '';
    if (short) { // active products, one line each
      const rows: [string, string][] = [];
      if (skin.length) rows.push([r('skinProducts'), skin.map((p) => p.name).join(', ')]);
      if (spfMax) rows.push([r('sunProt'), spfMax]);
      rows.push(...planLine);
      if (hairAll.length) rows.push([r('hairProducts'), hairAll.map((p) => p.name).join(', ')]);
      const n = alive(i.skinLog ?? []).filter((e) => e.kind === 'treatment' && inR(e.date, R)).length + alive(i.hairLog ?? []).filter((e) => e.kind === 'needling' && inR(e.date, R)).length;
      if (n) rows.push([r('careTreatments'), String(n)]);
      if (rows.length) bs.push({ t: 'kv', rows });
    } else if (skin.length) bs.push({ t: 'h3', text: r('skinProducts') }, ...(spfMax || planLine.length ? [{ t: 'kv' as const, rows: [...(spfMax ? [[r('sunProt'), spfMax] as [string, string]] : []), ...planLine] }] : []), { t: 'table', cols: [{ label: r('colProduct'), w: 3.4 }, { label: r('colKind'), w: 2 }, { label: r('colSince'), w: 1.8 }], rows: skin.sort((a, b) => since(a).localeCompare(since(b))).map((p) => [{ text: p.name, bold: true }, isTreatMask(p) ? `${t('skin.type.mask') as unknown as string} (${r('occasional')})` : t(`skin.type.${p.type}`, { defaultValue: p.type } as never) as unknown as string, sinceText(p)]) });
    const hair = alive(i.hairShelf ?? []).filter((p) => since(p) <= R.to && here(p));
    if (!short && hair.length) bs.push({ t: 'h3', text: r('hairProducts') }, { t: 'table', cols: [{ label: r('colProduct'), w: 3.4 }, { label: r('colKind'), w: 2 }, { label: r('colSince'), w: 1.8 }], rows: hair.sort((a, b) => since(a).localeCompare(since(b))).map((p) => [{ text: p.name, bold: true }, t(`hair.type.${p.type}`, { defaultValue: p.type } as never) as unknown as string, sinceText(p)]) });
    const tr: { date: string; name: string; depth?: number; where?: string; note?: string }[] = [];
    for (const e of alive(i.skinLog ?? [])) if (e.kind === 'treatment' && inR(e.date, R)) tr.push({ date: e.date!, name: r(`tr.${e.treatment ?? 'other'}`), depth: e.depth, where: e.setting, note: e.note });
    for (const e of alive(i.hairLog ?? [])) if (e.kind === 'needling' && inR(e.date, R)) tr.push({ date: e.date!, name: r('scalpNeedling'), depth: e.depth, where: e.setting, note: undefined });
    if (tr.length && !short) bs.push({ t: 'h3', text: r('careTreatments') }, { t: 'table', cols: [{ label: r('colDate'), w: 1.8 }, { label: r('colKind'), w: 3 }, { label: r('colDepth'), w: 1.5, align: 'r' }, { label: r('colWhere'), w: 1.8 }, { label: r('colNote'), w: 2 }], rows: tr.sort((a, b) => a.date.localeCompare(b.date)).map((x) => [D(x.date), { text: x.name, bold: true }, x.depth != null ? `${num(x.depth, lang, 1)} mm` : '', x.where ? r(`where.${x.where}`) : '', x.note ?? '']) });
    // the morning sunscreen: days she did it, days she left it out on purpose are not counted (neither done nor missed)
    const spfIds = new Set<string>(['spf', ...skin.filter((p) => p.type === 'spf').map((p) => p.id)]);
    if (!short && skin.some((p) => p.type === 'spf')) {
      const sd = stepDays(alive(i.skinLog ?? []), (i.completions ?? []).filter((c) => !(c as { deletedAt?: string }).deletedAt), spfIds, 'am', R);
      const line = adherenceText(sd.done, sd.since, R.to, t, lang, sd.skipped);
      if (line) bs.push({ t: 'kv', rows: [[r('spfDays'), line]] });
    }
    section('care', r('care'), ...bs);
  }

  // everyday numbers
  if (include.lifestyle) {
    const rows: [string, string][] = [];
    const byDay = new Map<string, FoodLogEntry[]>(); for (const e of alive(i.food)) if (inR(e.date, R)) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
    const tot = [...byDay.values()].map((d) => dayTotals(d).totals) as Record<string, number | null | undefined>[];
    const kc = tot.map((x) => x.kcal).filter((x): x is number => x != null), pr = tot.map((x) => x.protein).filter((x): x is number => x != null);
    if (kc.length) rows.push([r('food'), `${num(mean(kc), lang, 0)} kcal${pr.length ? `, ${num(mean(pr), lang, 0)} g ${r('protein')}` : ''}`]);
    const wd = new Map<string, number>(); for (const x of alive(i.water)) if (inR(x.date, R)) wd.set(x.date, (wd.get(x.date) ?? 0) + x.ml);
    if (wd.size) rows.push([r('water'), `${num(mean([...wd.values()]), lang, 0)} ml`]);
    const st = alive(i.activity).filter((a) => inR(a.date, R) && (a.steps ?? 0) > 0).map((a) => a.steps!);
    if (st.length) rows.push([r('steps'), `${num(mean(st), lang, 0)}`]);
    const ws = alive(i.workouts).filter((x) => inR(x.date, R)); if (ws.length) rows.push([r('workouts'), r('workoutsTotal', { count: ws.length, min: num(ws.reduce((a2, x) => a2 + (x.durationMin || 0), 0), lang, 0) })]);
    if (rows.length) section('lifestyle', r('lifestyle'), { t: 'kv', rows });
  }

  // meditation and cold showers: personal, off by default (counts and minutes only)
  if (include.practice) {
    const bs: Block[] = [];
    for (const kind of ['meditation', 'cold'] as const) {
      const p = practiceSummary(i.practice ?? [], kind, R);
      if (!p.sessions) continue;
      const rows: [string, string][] = [[r('pSessions'), r('pSessionsV', { count: p.sessions, days: p.days })], [r('pTotal'), `${num(Math.round(p.totalSec / 60), lang, 0)} min`], [r('pAvg'), `${num(Math.round((p.totalSec / p.sessions / 60) * 10) / 10, lang, 1)} min`]];
      const types = Object.entries(p.byType).filter(([k]) => k !== 'other').sort((a, b) => b[1] - a[1]).slice(0, 3);
      if (kind === 'meditation' && types.length) rows.push([r('pTypes'), types.map(([k, n]) => `${t(`practice.meditation.type.${k}`, { defaultValue: k } as never) as unknown as string} (${n})`).join(', ')]);
      bs.push({ t: 'h3', text: r(kind) }, { t: 'kv', rows });
    }
    section('practice', r('practice'), ...bs);
  }

  // hooks: trackers that arrive later bring their own sections (each has a switch id in `include`)
  for (const e of i.extra ?? []) if ((include as Record<string, boolean>)[e.id] !== false && e.blocks.length) parts.set(e.id, [{ t: 'h2', text: r(`extra.${e.id}`) }, ...(short ? briefify(e.blocks) : e.blocks)]);

  // off by default
  if (include.journal) { const v = alive(i.vent).filter((x) => inR(x.date, R)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, short ? 3 : 30); if (v.length) section('journal', r('journal'), { t: 'list', items: v.map((x) => `${D(x.date)} – ${x.text}`) }); }
  if (include.private) {
    const l = alive(i.habits).filter((h) => h.category === 'private' && inR(h.date, R)), rows: [string, string][] = [];
    for (const k of ['cannabis', 'alcohol'] as const) { const x = l.filter((h) => h.kind === k); if (x.length) rows.push([t(`habits.kind.${k}`) as string, k === 'alcohol' ? r('drinksOn', { n: x.reduce((a, h) => a + (h.count ?? 1), 0), days: new Set(x.map((h) => h.date)).size }) : r('timesOn', { n: x.length, days: new Set(x.map((h) => h.date)).size })]); }
    if (rows.length) section('private', r('private'), { t: 'kv', rows });
  }
  if (include.dna && i.dna?.length) section('dna', r('dna'), { t: 'p', text: r('dnaNote'), muted: true }, { t: 'table', cols: [{ label: r('colTopic'), w: 2 }, { label: r('colResult'), w: 5 }], rows: i.dna.map((d) => [{ text: d.topic, bold: true }, `${d.headline}. ${d.text}`]) });

  // appendix: the full lists
  for (const id of REPORT_ORDER) { const p = parts.get(id); if (p) blocks.push(...p); }
  for (const [id, p] of parts) if (!(REPORT_ORDER as readonly string[]).includes(id)) blocks.push(...p); // a section from a tracker that arrives later still shows
  if (appendix.length) blocks.push({ t: 'pageBreak' }, { t: 'h2', text: r('appendix') }, ...appendix);

  // summary on the first page: questions, what is outside the range, current medicines, cycle, BP and glucose, main symptoms (no diagnosis)
  const sum: Block[] = [], sRows: [string, string][] = [], flags: string[] = [];
  if (include.labs) for (const test of LAB_TESTS) {
    const pts = seriesFor(alive(i.labs), test.id).filter((p) => inR(p.date, R));
    if (!pts.length || !pts.some((p) => flagOf(test, p.value) !== 'normal')) continue;
    const a = pts[0], z = pts[pts.length - 1], f = flagOf(test, z.value), v = (p: typeof a) => `${num(p.value, lang, test.dp)} ${p.unit}`;
    flags.push(`${labName(test, lang)}: ${pts.length > 1 ? `${v(a)} (${D(a.date)}) → ${v(z)} (${D(z.date)})` : `${v(z)} (${D(z.date)})`}${f === 'high' ? ' ↑' : f === 'low' ? ' ↓' : `, ${r('nowInRange')}`}`);
  }
  const cur: string[] = [];
  if (include.meds) for (const m of medList) if (m.kind === 'medication' && (!m.endedOn || m.endedOn >= i.today) && (m.startedOn ?? '0') <= i.today) cur.push([m.name, m.dose].filter(Boolean).join(' '));
  const curS: string[] = [];
  if (include.supplements) {
    const activeGroups = groupRecords(suppList.filter((s2) => !s2.stoppedOn && (s2.ownedOn || s2.startedOn || s2.inventoryItemId)));
    const doneCompsTop = (i.completions ?? []).filter((c) => !(c as { deletedAt?: unknown }).deletedAt && (c.status ?? 'done') === 'done' && inR(c.date, R));
    const ranked = activeGroups.map((g) => {
      const ids = new Set(g.records.map((x) => x.id));
      const days = new Set(doneCompsTop.filter((c) => ids.has(c.itemId)).map((c) => c.date)).size;
      return { g, days, label: [suppLabel(g.name, lang), g.records.length > 1 ? [doseSummary(g), g.slots.map((x) => r(`suppSlot.${x}`)).join(' + ')].filter(Boolean).join(' ') : doseText(g.records[0])].filter(Boolean).join(' ') };
    });
    if (short && ranked.length > 5) {
      const top = [...ranked].sort((a, b) => b.days - a.days).slice(0, 5);
      for (const x of top) curS.push(x.label);
      curS.push(r('suppMoreOccasional', { count: ranked.length - top.length }));
    } else {
      for (const x of ranked) curS.push(x.label);
    }
  }
  if (cur.length) sRows.push([r('currentMeds'), cur.join('; ')]);
  if (curS.length) sRows.push([r('currentSupps'), curS.join('; ')]);
  if (include.cycle) {
    const rec = i.cycles.filter((c) => inR(c.start, R)), cs = summarizeHistory(i.cycles);
    if (rec.length) sRows.push([r('cycle'), [r('cyclesN', { count: rec.length }), cs.avgCycle ? `${r('avgCycle').toLowerCase()} ${r('daysN', { count: cs.avgCycle })}` : '', cs.avgPeriod ? `${r('avgPeriod').toLowerCase()} ${r('daysN', { count: cs.avgPeriod })}` : ''].filter(Boolean).join(', ')]);
  }
  if (include.readings) {
    const rd = alive(i.readings).filter((x) => inR(x.date, R)), bp = ofKind(rd, 'bp'), gl = ofKind(rd, 'glucose');
    if (bp.length) sRows.push([r('bp'), `${Math.round(mean(bp.map((x) => x.sys!)))}/${Math.round(mean(bp.map((x) => x.dia!)))} mmHg (${bp.length}), ${pct(bp.filter((x) => bpCategory(x.sys!, x.dia!) === 'normal').length, bp.length)} ${r('inNormal')}`]);
    if (gl.length) sRows.push([r('glucose'), `${num(mean(gl.map((x) => x.mmol!)), lang, 1)} mmol/L (${gl.length}), ${pct(gl.filter((x) => sugarCategory(x.mmol!, x.context ?? 'random') === 'normal').length, gl.length)} ${r('inNormal')}`]);
  }
  // the rows the trackers and peptides bring, put in the one summary order:
  // questions, out of range, medicines, supplements, peptides, cycle, BP, glucose, symptoms, illnesses, digestion, resting pulse, waist-hip ratio
  const known = ['tracker.r.sumSymptoms', 'tracker.r.sick', 'tracker.r.digestion', 'tracker.resting.card', 'tracker.body.ratio'].map((k) => t(k, { defaultValue: k } as never) as unknown as string);
  const extra = i.extraSummary ?? [], tail = known.map((lab) => extra.filter((x) => x[0] === lab)), peptidesRows = extra.filter((x) => !known.includes(x[0]));
  const at = (id: string) => sRows.findIndex((x) => x[0] === r(id));
  const after = (id: string, rows: [string, string][]) => { const k = at(id); sRows.splice(k < 0 ? sRows.length : k + 1, 0, ...rows); };
  if (peptidesRows.length) after(curS.length ? 'currentSupps' : cur.length ? 'currentMeds' : 'cycle', peptidesRows);
  for (const rows of tail) sRows.push(...rows);
  if (include.questions && i.questions?.length) sum.push({ t: 'h3', text: r('questions') }, { t: 'list', items: i.questions });
  if (flags.length) sum.push({ t: 'h3', text: r('outsideRange') }, { t: 'list', items: flags });
  if (sRows.length) sum.push({ t: 'kv', rows: sRows });
  if (sum.length) blocks.unshift({ t: 'h2', text: r('summary') }, ...sum);

  const who = whoLine(i.profile, i.today, t);
  const title = r('title');
  const period = r('covers', { from: D(R.from), to: D(R.to) });
  return {
    title, lang, lines: [period, ...(who ? [who] : [])], runningTitle: `${title}, ${period}`, blocks,
    footer: `${t('pdf.generated', { date: D(i.today) })}${D(i.today).endsWith('.') ? '' : '.'} ${t('pdf.notDiagnosis')}`, pageLabel: (n, total) => t('pdf.page', { n, total }) as string,
  };
}
export const doctorFileName = (today: DateKey, detail: Detail = 'full') => `wellbee-doctor-report-${today}${detail === 'short' ? '-short' : ''}.pdf`;
