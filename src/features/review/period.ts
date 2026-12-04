/**
 * Period review (pure): a calendar week (Monday to Sunday) or a calendar month, this one or any earlier one. Language-free: it returns
 * rows of numbers and keys, `reviewText.ts` turns them into words (the screen and the PDF share it). Rules:
 *  - an area appears only when it has data in the period; never a zero or a guess;
 *  - averages are per logged day, so a period that is still running is fair against the full one before it;
 *  - an arrow (delta) is told only when BOTH periods have at least MIN_FOR_DELTA data points.
 */
import type { PracticeSession, ActivityDay, BodyEntry, CalendarCompletion, CalendarItem, CycleDay, DateKey, FoodLogEntry, HomeReading, LabReport, MoodEntry, Period, SleepEntry, SupplementStackItem, WaterEntry, Workout } from '../../lib/db/entities.ts';
import type { ExperimentRec, UserGoal } from '../../lib/db/goal-entities.ts';
import { monthEnd, monthStart, occurrencesInRange, weekStart } from '../../lib/calendar.ts';
import { LAB_TESTS, flagOf } from '../../lib/labs/tests.ts';
import { addDays, expandOccurrences } from '../../lib/recurrence.ts';
import { entryMinutes } from '../../lib/sleep.ts';
import { stressOf } from '../../lib/stress.ts';
import { isOwned } from '../../lib/supplements/stack.ts';
import { practiceSummary } from '../../lib/mind/practice.ts';
import { lastDay } from '../../lib/experiments.ts';
import { dayTotals } from '../nutrition/diary.ts';

export type Span = 'week' | 'month';
export const MIN_FOR_DELTA = 3;

export interface Range { span: Span; offset: number; from: DateKey; to: DateKey; /** last day that can have data (today for the running period) */ upTo: DateKey; prevFrom: DateKey; prevTo: DateKey; days: number; running: boolean }

/** offset 0 = this week / month, -1 = the one before, and so on. */
export function periodRange(span: Span, today: DateKey, offset = 0): Range {
  let from: DateKey, to: DateKey, prevFrom: DateKey, prevTo: DateKey;
  if (span === 'week') {
    from = addDays(weekStart(today), offset * 7); to = addDays(from, 6);
    prevFrom = addDays(from, -7); prevTo = addDays(from, -1);
  } else {
    const [y, m] = today.split('-').map(Number);
    const idx = y * 12 + (m - 1) + offset;
    from = `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}-01`; to = monthEnd(from);
    prevTo = addDays(from, -1); prevFrom = monthStart(prevTo);
  }
  const upTo = to < today ? to : today;
  const days = Math.round((Date.parse(`${upTo}T12:00:00`) - Date.parse(`${from}T12:00:00`)) / 864e5) + 1;
  return { span, offset, from, to, upTo, prevFrom, prevTo, days, running: to > today };
}

export interface PeriodInput {
  today: DateKey;
  food: FoodLogEntry[]; water: WaterEntry[]; sleep: SleepEntry[]; mood: MoodEntry[]; workouts: Workout[]; activity: ActivityDay[]; body: BodyEntry[];
  periods: Period[]; cycleDays: CycleDay[]; readings: HomeReading[]; labs: LabReport[];
  supplements: SupplementStackItem[]; calItems: CalendarItem[]; completions: CalendarCompletion[];
  goals: UserGoal[]; experiments: ExperimentRec[];
  practice?: PracticeSession[];
  /** every weight reading with its time (same-day ones too), from the change history; the day record alone keeps the last of a day */
  weights?: { day: DateKey; value: number }[];
}

export type Unit = 'min' | 'kcal' | 'ml' | 'steps' | 'kg' | 'pct' | 'n';
export interface Delta { dir: 'up' | 'down'; amount: number; unit: Unit }
export type RowKey =
  | 'food' | 'water' | 'sleep' | 'mood' | 'stress' | 'workouts' | 'workoutsPlanned' | 'sets' | 'steps' | 'supplements' | 'skin' | 'hair'
  | 'meditation' | 'cold' | 'cycle' | 'bp' | 'glucose' | 'pulse' | 'temp' | 'labs' | 'weight' | 'goals' | 'experiments';
export interface Row { key: RowKey; vals: Record<string, number | string | string[] | undefined>; delta?: Delta }
export interface PeriodReview { range: Range; rows: Row[] }

const alive = <T extends { deletedAt?: unknown }>(l: readonly T[]): T[] => l.filter((x) => !x.deletedAt);
const inR = (d: DateKey | undefined, a: DateKey, b: DateKey): d is DateKey => !!d && d >= a && d <= b;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const round = (n: number, d = 0) => { const f = 10 ** d; return Math.round(n * f) / f; };

/** The up/down between two values, or nothing when equal after rounding or when either side has too little data. */
export function delta(now: number | undefined, before: number | undefined, nNow: number, nBefore: number, unit: Unit, dp = 0, minChange = 0): Delta | undefined {
  if (now == null || before == null || nNow < MIN_FOR_DELTA || nBefore < MIN_FOR_DELTA) return undefined;
  const diff = round(now - before, dp);
  if (Math.abs(diff) <= minChange) return undefined;
  return { dir: diff > 0 ? 'up' : 'down', amount: Math.abs(diff), unit };
}

interface Stats {
  foodDays: number; kcal?: number; protein?: number;
  waterDays: number; ml?: number;
  nights: number; sleepMin?: number; quality?: number;
  steps: number; stepsAvg?: number;
  sessions: number;
}
function stats(i: PeriodInput, from: DateKey, to: DateKey): Stats {
  const byDay = new Map<DateKey, FoodLogEntry[]>();
  for (const e of alive(i.food)) if (inR(e.date, from, to)) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const totals = [...byDay.values()].map((d) => dayTotals(d).totals);
  const avg = (k: string) => { const v = totals.map((t) => (t as Record<string, number | null | undefined>)[k]).filter((x): x is number => x != null); return v.length ? mean(v) : undefined; };
  const wDay = new Map<DateKey, number>();
  for (const w of alive(i.water)) if (inR(w.date, from, to)) wDay.set(w.date, (wDay.get(w.date) ?? 0) + w.ml);
  const nights: number[] = [], q: number[] = [];
  for (const s of alive(i.sleep)) {
    if (s.kind === 'nap' || !inR(s.date, from, to)) continue;
    const m = entryMinutes(s); if (m && m > 0) nights.push(m);
    if (s.quality) q.push(s.quality);
  }
  const steps = alive(i.activity).filter((a) => inR(a.date, from, to) && (a.steps ?? 0) > 0).map((a) => a.steps!);
  return {
    foodDays: byDay.size, kcal: avg('kcal'), protein: avg('protein'),
    waterDays: wDay.size, ml: wDay.size ? mean([...wDay.values()]) : undefined,
    nights: nights.length, sleepMin: nights.length ? mean(nights) : undefined, quality: q.length ? mean(q) : undefined,
    steps: steps.length, stepsAvg: steps.length ? mean(steps) : undefined,
    sessions: alive(i.workouts).filter((w) => inR(w.date, from, to)).length,
  };
}

const modeOf = (l: string[]): string | undefined => { const c = new Map<string, number>(); for (const x of l) c.set(x, (c.get(x) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1])[0]?.[0]; };
const top = (l: string[], n: number): string[] => { const c = new Map<string, number>(); for (const x of l) c.set(x, (c.get(x) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([k]) => k); };
const doneDays = (completions: CalendarCompletion[], itemId: string, from: DateKey, to: DateKey) => new Set(alive(completions).filter((c) => c.itemId === itemId && c.status === 'done' && inR(c.date, from, to)).map((c) => c.date)).size;

/** How well the supplements she takes were ticked: taken, and how many were expected from their schedules. */
export function supplementAdherence(i: Pick<PeriodInput, 'supplements' | 'completions'>, from: DateKey, to: DateKey): { taken: number; expected: number } {
  let taken = 0, expected = 0;
  for (const s of alive(i.supplements)) {
    if (!isOwned({ ...s, ranOutAt: undefined })) continue;
    const stop = s.stoppedOn ?? s.ranOutAt; // used up counts like stopped: nothing is expected after it ran out
    const a = s.startedOn && s.startedOn > from ? s.startedOn : from;
    const b = stop && stop < to ? stop : to;
    if (a > b) continue;
    const days = expandOccurrences(s.schedule, a, b).length;
    const got = new Set(alive(i.completions).filter((c) => c.itemId === s.id && c.status === 'done' && inR(c.date, a, b)).map((c) => c.date)).size;
    expected += Math.max(days, got); taken += got;
  }
  return { taken, expected };
}

export function buildPeriodReview(i: PeriodInput, range: Range): PeriodReview {
  const { from, upTo } = range;
  const now = stats(i, from, upTo);
  const prev = stats(i, range.prevFrom, range.prevTo);
  const rows: Row[] = [];

  if (now.foodDays > 0 && now.kcal != null) rows.push({ key: 'food', vals: { kcal: round(now.kcal), protein: round(now.protein ?? 0), days: now.foodDays }, delta: delta(now.kcal, prev.kcal, now.foodDays, prev.foodDays, 'kcal', 0, 49) });
  if (now.waterDays > 0 && now.ml != null) rows.push({ key: 'water', vals: { ml: round(now.ml, -1), days: now.waterDays }, delta: delta(round(now.ml, -1), prev.ml != null ? round(prev.ml, -1) : undefined, now.waterDays, prev.waterDays, 'ml', 0, 99) });
  if (now.nights > 0 && now.sleepMin != null) rows.push({ key: 'sleep', vals: { min: round(now.sleepMin), nights: now.nights, quality: now.quality != null ? round(now.quality, 1) : undefined }, delta: delta(now.sleepMin, prev.sleepMin, now.nights, prev.nights, 'min', 0, 4) });

  const moods = alive(i.mood).filter((m) => inR(m.date, from, upTo));
  if (moods.length) {
    rows.push({ key: 'mood', vals: { level: modeOf(moods.map((m) => m.mood)), n: moods.length } });
    const st = moods.map((m) => stressOf(m)).filter((x): x is NonNullable<typeof x> => x != null);
    if (st.length) rows.push({ key: 'stress', vals: { level: Math.min(5, Math.max(1, Math.round(mean(st)))), avg: round(mean(st), 1), n: st.length } });
  }

  const sess = alive(i.workouts).filter((w) => inR(w.date, from, upTo));
  const planned = occurrencesInRange(alive(i.calItems).filter((c) => c.type === 'workout'), i.completions, from, upTo).filter((o) => o.status !== 'skipped');
  const minutes = sess.reduce((a, w) => a + (w.durationMin || 0), 0);
  // a count in a period that is still running would always look lower than the full one before it: no arrow then
  const wDelta = range.running || !prev.sessions ? undefined : delta(sess.length, prev.sessions, MIN_FOR_DELTA, MIN_FOR_DELTA, 'n');
  if (planned.length > 0) rows.push({ key: 'workoutsPlanned', vals: { done: planned.filter((o) => o.status === 'done').length, planned: planned.length, min: minutes, n: sess.length } , delta: wDelta });
  else if (sess.length > 0) rows.push({ key: 'workouts', vals: { n: sess.length, min: minutes }, delta: wDelta });
  let setsDone = 0, setsAll = 0; const exDone = new Set<string>();
  for (const w of sess) for (const e of w.exercises) { const d = e.sets.filter((s) => s.done).length; setsDone += d; setsAll += e.sets.length; if (d) exDone.add(e.name); }
  if (setsDone > 0) rows.push({ key: 'sets', vals: { sets: setsDone, of: setsAll, exercises: exDone.size } });

  if (now.steps > 0 && now.stepsAvg != null) rows.push({ key: 'steps', vals: { avg: round(now.stepsAvg, -2), days: now.steps }, delta: delta(round(now.stepsAvg, -2), prev.stepsAvg != null ? round(prev.stepsAvg, -2) : undefined, now.steps, prev.steps, 'steps', 0, 199) });

  const sup = supplementAdherence(i, from, upTo);
  if (sup.expected > 0 && sup.taken > 0) {
    const pct = round((sup.taken / sup.expected) * 100); const p = supplementAdherence(i, range.prevFrom, range.prevTo);
    rows.push({ key: 'supplements', vals: { taken: sup.taken, expected: sup.expected, pct }, delta: delta(pct, p.expected ? round((p.taken / p.expected) * 100) : undefined, sup.expected, p.expected, 'pct', 0, 4) });
  }
  const am = doneDays(i.completions, 'skin-am', from, upTo), pm = doneDays(i.completions, 'skin-pm', from, upTo);
  if (am + pm > 0) rows.push({ key: 'skin', vals: { am, pm, days: range.days } });
  for (const kind of ['meditation', 'cold'] as const) {
    const p = practiceSummary(i.practice ?? [], kind, { from, to: upTo });
    if (p.sessions > 0) rows.push({ key: kind, vals: { n: p.sessions, min: Math.round(p.totalSec / 60), days: p.days } });
  }
  const hair = doneDays(i.completions, 'hair-care', from, upTo);
  if (hair > 0) rows.push({ key: 'hair', vals: { n: hair } });

  const cd = alive(i.cycleDays).filter((d) => inR(d.date, from, upTo));
  const started = alive(i.periods).filter((p) => inR(p.start, from, upTo)).length;
  const flows = cd.map((d) => d.flow).filter((f): f is NonNullable<CycleDay['flow']> => f != null && f > 0);
  const crampsL = cd.map((d) => d.cramps).filter((c): c is NonNullable<CycleDay['cramps']> => c != null);
  const symptoms = top(cd.flatMap((d) => d.symptoms ?? []), 3);
  if (started > 0 || flows.length > 0 || crampsL.some((c) => c > 0) || symptoms.length > 0) {
    rows.push({ key: 'cycle', vals: { started, flowDays: flows.length, flow: flows.length ? Math.min(4, Math.max(...flows)) : undefined, cramps: crampsL.length ? Math.max(...crampsL) : undefined, colour: modeOf(cd.map((d) => d.flowColour).filter((c): c is NonNullable<typeof c> => !!c)), symptoms } });
  }

  const rd = alive(i.readings).filter((r) => inR(r.date, from, upTo));
  const bp = rd.filter((r) => r.kind === 'bp' && r.sys && r.dia);
  if (bp.length) { const p = bp.filter((r) => r.pulse); rows.push({ key: 'bp', vals: { sys: round(mean(bp.map((r) => r.sys!))), dia: round(mean(bp.map((r) => r.dia!))), n: bp.length, pulse: p.length ? round(mean(p.map((r) => r.pulse!))) : undefined } }); }
  const gl = rd.filter((r) => r.kind === 'glucose' && r.mmol);
  if (gl.length) rows.push({ key: 'glucose', vals: { mmol: round(mean(gl.map((r) => r.mmol!)), 1), n: gl.length } });
  const pu = rd.filter((r) => r.kind === 'pulse' && r.value);
  if (pu.length) rows.push({ key: 'pulse', vals: { bpm: round(mean(pu.map((r) => r.value!))), n: pu.length } });
  const te = rd.filter((r) => r.kind === 'temp' && r.value);
  if (te.length) rows.push({ key: 'temp', vals: { c: round(mean(te.map((r) => r.value!)), 1), n: te.length } });

  const reports = alive(i.labs).filter((l) => inR(l.date, from, upTo));
  if (reports.length) {
    const out: string[] = [];
    for (const l of reports) for (const r of l.results) {
      const test = LAB_TESTS.find((t) => t.id === r.analyte);
      const flag = test ? flagOf(test, r.value) : r.flag;
      if (flag && flag !== 'normal') out.push(`${r.analyte}:${flag}`);
    }
    rows.push({ key: 'labs', vals: { reports: reports.length, out: [...new Set(out)] } });
  }

  const readings = (i.weights ?? alive(i.body).filter((b) => b.weightKg).map((b) => ({ day: b.date, value: b.weightKg! }))).filter((w) => w.value > 0);
  const wNow = readings.filter((w) => inR(w.day, from, upTo));
  if (wNow.length) {
    const before = readings.filter((w) => w.day < from);
    const last = wNow[wNow.length - 1].value, was = before.length ? before[before.length - 1].value : undefined;
    const d = was != null ? round(last - was, 1) : 0;
    rows.push({ key: 'weight', vals: { kg: last, n: wNow.length, min: Math.min(...wNow.map((w) => w.value)), max: Math.max(...wNow.map((w) => w.value)) }, delta: d !== 0 ? { dir: d > 0 ? 'up' : 'down', amount: Math.abs(d), unit: 'kg' } : undefined });
  }

  const reached: { id: string; label?: string; kind: string; value?: number }[] = [];
  for (const g of alive(i.goals)) for (const m of g.milestones) if (inR(m.doneOn, from, upTo)) reached.push({ id: g.id, kind: g.kind, label: m.label, value: m.value });
  if (reached.length) rows.push({ key: 'goals', vals: { n: reached.length, items: reached.slice(0, 3).map((r) => `${r.kind}|${r.value ?? ''}|${r.label ?? ''}|${(i.goals.find((g) => g.id === r.id)?.title) ?? ''}`) } });

  const ticks = alive(i.experiments).filter((e) => e.kind === 'tick' && inR(e.date, from, upTo));
  const exps = alive(i.experiments).filter((e) => e.kind === 'experiment' && e.startDate && e.startDate <= upTo && lastDay(e) >= from);
  if (exps.length) rows.push({ key: 'experiments', vals: { n: exps.length, ticks: ticks.filter((t) => exps.some((e) => e.id === t.expId)).length, names: exps.slice(0, 3).map((e) => (e.preset === 'custom' || !e.preset ? `custom|${e.title ?? ''}` : `${e.preset}|`)) } });

  return { range, rows };
}

/** The earliest day any log has data (to stop the back arrow). */
export function earliestDay(i: PeriodInput): DateKey | undefined {
  const days: DateKey[] = [];
  for (const l of [i.food, i.water, i.sleep, i.mood, i.workouts, i.activity, i.body, i.readings, i.labs, i.cycleDays] as { date: DateKey; deletedAt?: unknown }[][]) for (const e of l) if (!e.deletedAt && e.date) days.push(e.date);
  return days.sort()[0];
}

/**
 * Every weight reading, oldest first: the logged changes of `weightKg` (so two readings on one day both count; the day is the entry's day)
 * plus the day records that have no logged change (data from before the history existed).
 */
export function mergeWeights(body: Pick<BodyEntry, 'id' | 'date' | 'weightKg' | 'deletedAt'>[], changes: { store: string; entityId: string; field: string; to?: unknown; at: string; label?: string; day: string }[]): { day: DateKey; value: number }[] {
  const out: { day: DateKey; value: number; at: string }[] = [];
  const seen = new Set<string>();
  const live = new Map(body.filter((b) => !b.deletedAt).map((b) => [b.id, b]));
  for (const c of changes) {
    if (c.store !== 'bodyLog' || c.field !== 'weightKg' || typeof c.to !== 'number') continue;
    const rec = live.get(c.entityId);
    if (!rec) continue; // that day's record was removed
    seen.add(c.entityId);
    out.push({ day: rec.date, value: c.to, at: c.at });
  }
  for (const b of live.values()) if (!seen.has(b.id) && b.weightKg) out.push({ day: b.date, value: b.weightKg, at: b.date });
  return out.sort((a, b) => a.day.localeCompare(b.day) || a.at.localeCompare(b.at)).map(({ day, value }) => ({ day, value }));
}
