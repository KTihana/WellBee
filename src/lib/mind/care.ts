import { phaseOn, type CycleModel, type Phase } from '../cycle.ts';
import type { CalmEntry, DateKey, MoodEntry, PracticeSession, VentEntry } from '../db/entities.ts';
import type { HelpAnswer, MindKind, MindRec, PmsKey } from '../db/mind-entities.ts';
import { MOOD_VALUE, shiftDay, weekStart } from './series.ts';

/**
 * Mind phase 2, pure logic: energy, social contact, cycle mood, hard moments, "did it help", good things, burnout check, the Sunday summary.
 * Nothing here makes a score for the user: results are words, patterns need a minimum of days before they are shown.
 */
export type Range = { from: DateKey; to: DateKey };
const inR = (d: DateKey, r: Range) => d >= r.from && d <= r.to;
const at = (a: MindRec, b: MindRec) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt);

/** Live rows of one kind, oldest first. */
export const ofKind = (list: readonly MindRec[], kind: MindKind): MindRec[] => list.filter((r) => !r.deletedAt && r.kind === kind).sort((a, b) => a.date.localeCompare(b.date) || at(a, b));
/** The latest row of a kind on a day (what the card shows). */
export const latestOn = (list: readonly MindRec[], kind: MindKind, date: DateKey): MindRec | undefined => ofKind(list, kind).filter((r) => r.date === date).at(-1);
/** The latest row per day. */
export function perDay(list: readonly MindRec[], kind: MindKind): Map<DateKey, MindRec> { const m = new Map<DateKey, MindRec>(); for (const r of ofKind(list, kind)) m.set(r.date, r); return m; }

/* ---------- energy ---------- */
/** Same five faces as mood and stress, left to right: value 5 is the first face. Words are about energy and drive. */
export const ENERGY_SCALE = [{ value: 5, key: 'full', face: 'great' }, { value: 4, key: 'good', face: 'good' }, { value: 3, key: 'okay', face: 'okay' }, { value: 2, key: 'low', face: 'low' }, { value: 1, key: 'drained', face: 'rough' }] as const;
export const energyKey = (v: number): (typeof ENERGY_SCALE)[number]['key'] => ENERGY_SCALE.find((e) => e.value === Math.round(v))?.key ?? 'okay';

/** Focus uses the same five faces: value 5 is the first face. */
export const FOCUS_SCALE = [{ value: 5, key: 'sharp', face: 'great' }, { value: 4, key: 'good', face: 'good' }, { value: 3, key: 'okay', face: 'okay' }, { value: 2, key: 'foggy', face: 'low' }, { value: 1, key: 'scattered', face: 'rough' }] as const;
export const focusKey = (v: number): (typeof FOCUS_SCALE)[number]['key'] => FOCUS_SCALE.find((e) => e.value === Math.round(v))?.key ?? 'okay';

/* ---------- cycle mood (inspired by the symptom domains of the DRSP; own short wording, not the form) ---------- */
export const PMS_KEYS: readonly PmsKey[] = ['swings', 'irritable', 'anxious', 'low'];
export const isLuteal = (model: CycleModel, date: DateKey): boolean => phaseOn(model, date)?.phase === 'luteal';
export const MIN_PHASE_DAYS = 3;

export interface PhaseRow { phase: Phase; moodDays: number; mood?: number; focusDays: number; focus?: number; checkDays: number; symptoms: { key: PmsKey; days: number }[] }
/** Per cycle phase: the average mood of the days she logged (1 rough .. 5 great) and, for the days with a cycle-mood check, how many days each chip was tapped. Phases with fewer than MIN_PHASE_DAYS of both are left out. */
export function phasePattern(mind: readonly MindRec[], mood: readonly MoodEntry[], model: CycleModel, range?: Range): PhaseRow[] {
  const rows = new Map<Phase, { m: number[]; f: number[]; checks: MindRec[] }>();
  const bucket = (p: Phase) => { let b = rows.get(p); if (!b) { b = { m: [], f: [], checks: [] }; rows.set(p, b); } return b; };
  const moodByDay = new Map<DateKey, MoodEntry>();
  for (const e of mood.filter((x) => !x.deletedAt).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt))) moodByDay.set(e.date, e);
  for (const [d, e] of moodByDay) { if (range && !inR(d, range)) continue; const p = phaseOn(model, d); const v = MOOD_VALUE[e.mood]; if (p && !p.predicted && v) bucket(p.phase).m.push(v); }
  for (const [d, r] of perDay(mind, 'focus')) { if (range && !inR(d, range)) continue; const p = phaseOn(model, d); if (p && !p.predicted && r.level) bucket(p.phase).f.push(r.level); }
  for (const [d, r] of perDay(mind, 'pms')) { if (range && !inR(d, range)) continue; const p = phaseOn(model, d); if (p && !p.predicted) bucket(p.phase).checks.push(r); }
  const order: Phase[] = ['menstrual', 'follicular', 'ovulatory', 'luteal'];
  return order.flatMap((phase) => {
    const b = rows.get(phase);
    if (!b || (b.m.length < MIN_PHASE_DAYS && b.f.length < MIN_PHASE_DAYS && b.checks.length < MIN_PHASE_DAYS)) return [];
    return [{ phase, moodDays: b.m.length, ...(b.m.length >= MIN_PHASE_DAYS ? { mood: b.m.reduce((a, x) => a + x, 0) / b.m.length } : {}), focusDays: b.f.length, ...(b.f.length >= MIN_PHASE_DAYS ? { focus: b.f.reduce((a, x) => a + x, 0) / b.f.length } : {}), checkDays: b.checks.length, symptoms: PMS_KEYS.map((key) => ({ key, days: b.checks.filter((c) => c.symptoms?.includes(key)).length })).filter((s) => s.days > 0) }];
  });
}

/* ---------- hard moments ---------- */
export const TRIGGERS = ['work', 'people', 'health', 'money', 'tired', 'alone', 'unknown'] as const;
export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night';
export const dayPartOf = (time?: string): DayPart | undefined => { if (!time) return undefined; const h = Number(time.slice(0, 2)); if (Number.isNaN(h)) return undefined; return h >= 5 && h < 12 ? 'morning' : h < 17 ? 'afternoon' : h < 22 ? 'evening' : 'night'; };
export const MIN_HARD = 3;
export interface HardSummary { n: number; days: number; triggers: { key: string; n: number }[]; part?: DayPart; strong: number }
/** Counts in a range; the most common triggers (at least twice) and time of day only from MIN_HARD moments on. */
export function hardSummary(list: readonly MindRec[], range: Range): HardSummary {
  const rows = ofKind(list, 'hard').filter((r) => inR(r.date, range));
  const tc = new Map<string, number>(), pc = new Map<DayPart, number>();
  for (const r of rows) { for (const k of r.triggers ?? []) tc.set(k, (tc.get(k) ?? 0) + 1); const p = dayPartOf(r.time); if (p) pc.set(p, (pc.get(p) ?? 0) + 1); }
  const enough = rows.length >= MIN_HARD;
  const part = enough ? [...pc.entries()].sort((a, b) => b[1] - a[1])[0] : undefined;
  return { n: rows.length, days: new Set(rows.map((r) => r.date)).size, triggers: enough ? [...tc.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([key, n]) => ({ key, n })) : [], ...(part && part[1] >= 2 ? { part: part[0] } : {}), strong: rows.filter((r) => (r.intensity ?? 0) >= 2).length };
}

/* ---------- what helps me ---------- */
export const MIN_HELP = 2;
export interface HelpItem { what: string; yes: number; bit: number; no: number; n: number }
const WEIGHT: Record<HelpAnswer, number> = { yes: 1, bit: 0.5, no: 0 };
/** All answers by thing: "Did it help?" rows plus the calm exercises' own yes/no. Key = `calm:<kind>` (every breathing pattern counts as Breathing), `meditation[:type]`, `vent`, `cold`. */
export function helpTally(mind: readonly MindRec[], calm: readonly CalmEntry[], range?: Range): HelpItem[] {
  const m = new Map<string, HelpItem>();
  const add = (what: string, a: HelpAnswer) => { const c = m.get(what) ?? { what, yes: 0, bit: 0, no: 0, n: 0 }; c[a] += 1; c.n += 1; m.set(what, c); };
  for (const r of ofKind(mind, 'helped')) if (r.what && r.answer && (!range || inR(r.date, range))) add(r.what, r.answer);
  for (const c of calm) if (!c.deletedAt && c.helped != null && (!range || inR(c.date, range))) add(`calm:${c.kind}`, c.helped ? 'yes' : 'no');
  return [...m.values()];
}
/** The things that helped most: at least MIN_HELP answers and more than half helped; ordered by how often, then by how many answers. Top 3. */
const ratio = (h: HelpItem) => (h.yes * WEIGHT.yes + h.bit * WEIGHT.bit) / h.n;
/** Words instead of counts: helped at least three times in four = usually, otherwise sometimes. */
export const helpLevel = (h: HelpItem): 'usually' | 'sometimes' => (ratio(h) >= 0.75 ? 'usually' : 'sometimes');
export function whatHelps(tally: readonly HelpItem[]): HelpItem[] {
  return tally.filter((h) => h.n >= MIN_HELP && ratio(h) > 0.5).sort((a, b) => ratio(b) - ratio(a) || b.n - a.n || a.what.localeCompare(b.what)).slice(0, 3);
}

/* ---------- good things ---------- */
export const MAX_GOOD = 3;
export const cleanLines = (lines: readonly string[]): string[] => lines.map((l) => l.trim()).filter(Boolean).slice(0, MAX_GOOD);

/* ---------- burnout check (Copenhagen Burnout Inventory, personal burnout: 6 items, free to use; answers kept 0 never .. 4 always, never shown as a number) ---------- */
export const BURN_ITEMS = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'] as const;
export const BURN_DAYS = 30;
export type BurnBand = 'light' | 'some' | 'heavy' | 'veryHeavy';
/** Internal band from the mean answer on the published 0-100 scale (Never 0, Seldom 25, Sometimes 50, Often 75, Always 100). The CBI has no official cut-offs: these thresholds are our own and only pick which gentle words to show (not clinical). */
export function burnBand(answers: readonly number[]): BurnBand {
  const mean = answers.length ? (answers.reduce((a, v) => a + v, 0) / answers.length) * 25 : 0;
  return mean < 30 ? 'light' : mean < 55 ? 'some' : mean < 80 ? 'heavy' : 'veryHeavy';
}
export const burnNeedsSupport = (answers: readonly number[]): boolean => burnBand(answers) === 'veryHeavy';
export function burnDue(list: readonly MindRec[], today: DateKey): boolean { const last = ofKind(list, 'burnout').at(-1); return !last || last.date <= shiftDay(today, -BURN_DAYS); }

/* ---------- Sunday summary ---------- */
/** The week to summarise: Sunday = this week so far, Monday = the week that just ended, any other day = this week so far. */
export function summaryWeek(today: DateKey): Range {
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay(); // 0 Sunday, 1 Monday
  const from = dow === 1 ? shiftDay(weekStart(today), -7) : weekStart(today);
  return { from, to: shiftDay(from, 6) > today ? today : shiftDay(from, 6) };
}
/** Show on Mind Today on Sundays and Mondays. */
export const showSunday = (today: DateKey): boolean => { const d = new Date(`${today}T12:00:00Z`).getUTCDay(); return d === 0 || d === 1; };

export interface WeekInput { mind: readonly MindRec[]; mood: readonly MoodEntry[]; calm: readonly CalmEntry[]; practice: readonly PracticeSession[]; vent: readonly VentEntry[] }
export interface WeekSummary {
  any: boolean;
  vent: number; meditation: number; cold: number; calm: number; hard: number;
  helps: HelpItem[];
  /** days with some or a lot of company, and days she answered */
  socialDays: number; socialAnswered: number;
  energy?: string;
  focus?: string;
  goodDays: number; goodLine?: string;
}
export function weekSummary(i: WeekInput, range: Range): WeekSummary {
  const live = <T extends { deletedAt?: string; date: DateKey }>(l: readonly T[]) => l.filter((x) => !x.deletedAt && inR(x.date, range));
  const sess = live(i.practice);
  const soc = [...perDay(i.mind, 'social').values()].filter((r) => inR(r.date, range));
  const fo = [...perDay(i.mind, 'focus').values()].filter((r) => inR(r.date, range) && r.level);
  const en = [...perDay(i.mind, 'energy').values()].filter((r) => inR(r.date, range) && r.level);
  const good = [...perDay(i.mind, 'good').values()].filter((r) => inR(r.date, range) && r.lines?.length);
  const tally = helpTally(i.mind, i.calm, range);
  const w: WeekSummary = {
    any: false,
    vent: live(i.vent).length, meditation: sess.filter((s) => s.kind === 'meditation').length, cold: sess.filter((s) => s.kind === 'cold').length, calm: live(i.calm).length, hard: ofKind(i.mind, 'hard').filter((r) => inR(r.date, range)).length,
    helps: tally.filter((h) => h.yes + h.bit > 0).sort((a, b) => b.yes - a.yes || b.bit - a.bit || a.what.localeCompare(b.what)).slice(0, 2),
    socialDays: soc.filter((r) => r.social && r.social !== 'none').length, socialAnswered: soc.length,
    ...(en.length ? { energy: energyKey(en.reduce((a, r) => a + (r.level ?? 3), 0) / en.length) } : {}),
    ...(fo.length ? { focus: focusKey(fo.reduce((a, r) => a + (r.level ?? 3), 0) / fo.length) } : {}),
    goodDays: good.length, ...(good.at(-1)?.lines?.[0] ? { goodLine: good.at(-1)!.lines![0] } : {}),
  };
  w.any = w.vent + w.meditation + w.cold + w.calm + w.hard + w.socialAnswered + w.goodDays + en.length + fo.length > 0;
  return w;
}

/* ---------- doctor report (pure data for src/lib/mindReport.ts) ---------- */
export interface MindReportData { pms: PhaseRow[]; pmsDays: number; /** days with a focus tap and the average word key (1 scattered .. 5 sharp) */ focusDays: number; focusAvg?: number; hard: HardSummary; goodLines: { date: DateKey; lines: string[] }[] }
function focusStats(mind: readonly MindRec[], range: Range): { focusDays: number; focusAvg?: number } {
  const v = [...perDay(mind, 'focus').values()].filter((r) => inR(r.date, range) && r.level).map((r) => r.level!);
  return { focusDays: v.length, ...(v.length ? { focusAvg: v.reduce((a, x) => a + x, 0) / v.length } : {}) };
}
/** Everything the report wants from the Mind phase 2 data in a range. The personal parts (hard moments, good things) are only shown when she includes them. */
export function mindForReport(mind: readonly MindRec[], mood: readonly MoodEntry[], model: CycleModel, range: Range): MindReportData {
  const pmsAll = [...perDay(mind, 'pms').values()].filter((r) => inR(r.date, range));
  return {
    pms: phasePattern(mind, mood, model, range).filter((p) => p.checkDays > 0 || p.focusDays >= MIN_PHASE_DAYS), pmsDays: pmsAll.length, ...focusStats(mind, range), hard: hardSummary(mind, range),
    goodLines: [...perDay(mind, 'good').values()].filter((r) => inR(r.date, range) && r.lines?.length).map((r) => ({ date: r.date, lines: r.lines! })).sort((a, b) => b.date.localeCompare(a.date)),
  };
}
