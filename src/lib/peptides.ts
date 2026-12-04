import { dayText } from '../features/pdf/header.ts'; // the shared PDF date format: 8. 11. 2026. / 8 Nov 2026
/**
 * Peptides (pure): injection-site rotation, vial maths, the weekly schedule, side-effect checks, vitals trend and the doctor-report section.
 * Language-free: returns ids and numbers, the screens turn them into words. Nothing here is dosing advice: it only counts what she logged.
 */
import type { BodyEntry, DateKey, HomeReading, PregnancyMode } from './db/entities.ts';
import type { CheckRec, DoseRec, EffectKey, EffectLevel, InjectionSite, PeptideRec, VialRec } from './db/peptide-entities.ts';
import type { Block } from './pdf/model.ts';
import { formatStartWhen } from './approxDate.ts';
import { addDays, isoWeekday, parseDate } from './recurrence.ts';
import { ofKind, pulseOf } from './readings.ts';

export const SITES: readonly InjectionSite[] = ['abdomenL', 'abdomenR', 'thighL', 'thighR', 'armL', 'armR'];
/** Order the sites are offered when none was used yet: it alternates body area and side, so two neighbouring doses never share an area. */
export const ROTATION: readonly InjectionSite[] = ['abdomenL', 'thighR', 'armL', 'abdomenR', 'thighL', 'armR'];
/**
 * Where each site sits on the body outline (viewBox 120 x 190), drawn as seen from the FRONT: the person's left is on the viewer's right
 * (x > FIGURE_CENTRE), as on any figure facing you. The picker also prints a small L / R at each side.
 */
export const FIGURE_CENTRE = 60;
export const SITE_SPOT: Record<InjectionSite, { x: number; y: number }> = {
  armR: { x: 24, y: 76 }, abdomenR: { x: 49, y: 100 }, thighR: { x: 51, y: 148 },
  armL: { x: 96, y: 76 }, abdomenL: { x: 71, y: 100 }, thighL: { x: 69, y: 148 },
};
export const siteSide = (s: InjectionSite): 'left' | 'right' => (s.endsWith('L') ? 'left' : 'right');
export const EFFECTS: readonly EffectKey[] = ['nausea', 'appetite', 'reflux', 'constipation', 'diarrhoea', 'fatigue', 'siteReaction', 'heartRacing'];
export const EFFECT_LEVELS: readonly EffectLevel[] = ['mild', 'strong'];

const alive = <T extends { deletedAt?: unknown }>(l: readonly T[]): T[] => l.filter((x) => !x.deletedAt);
const byNewest = (a: { date: DateKey; time?: string; createdAt?: string }, b: { date: DateKey; time?: string; createdAt?: string }) =>
  b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? '') || (b.createdAt ?? '').localeCompare(a.createdAt ?? '');

/** Doses of one peptide (or all), newest first. */
export function dosesOf(doses: readonly DoseRec[], peptideId?: string): DoseRec[] {
  return alive(doses).filter((d) => !peptideId || d.peptideId === peptideId).sort(byNewest);
}

/** The site to suggest next: the one used longest ago (never used first), looking at the last six doses. `recent` is newest first. */
export function nextSite(recent: readonly (InjectionSite | undefined)[]): InjectionSite {
  const last = recent.filter((s): s is InjectionSite => !!s).slice(0, SITES.length);
  let best: InjectionSite = ROTATION[0], bestAge = -1;
  for (const s of ROTATION) {
    const i = last.indexOf(s);
    const age = i < 0 ? Infinity : i;
    if (age > bestAge) { best = s; bestAge = age; }
  }
  return best;
}

/** Her last dose size for a peptide (remembered as the next default). */
export function lastMg(doses: readonly DoseRec[], peptideId: string): number | undefined { return dosesOf(doses, peptideId)[0]?.mg; }

/** mg per mL once the vial is mixed with `waterMl`. null when either is missing. */
export function concentrationMgPerMl(strengthMg: number | undefined, waterMl: number | undefined): number | null {
  if (!strengthMg || !waterMl || strengthMg <= 0 || waterMl <= 0) return null;
  return Math.round((strengthMg / waterMl) * 1000) / 1000;
}

/** mg of this vial already taken (doses logged against it). */
export function mgUsed(vial: Pick<VialRec, 'id'>, doses: readonly DoseRec[]): number {
  return Math.round(alive(doses).filter((d) => d.vialId === vial.id).reduce((a, d) => a + d.mg, 0) * 1000) / 1000;
}
/** Whole doses left, at her usual dose (the last one from this vial, else the last of the peptide). null when no usual dose is known yet. */
export function dosesLeft(vial: Pick<VialRec, 'id' | 'strengthMg' | 'peptideId'>, doses: readonly DoseRec[]): number | null {
  const mine = dosesOf(doses).filter((d) => d.vialId === vial.id);
  const usual = mine[0]?.mg ?? lastMg(doses, vial.peptideId);
  if (!usual || usual <= 0) return null;
  const left = vial.strengthMg - mgUsed(vial, doses);
  return Math.max(0, Math.floor(left / usual + 1e-9));
}

export type SupplyNote =
  | { kind: 'low'; vialId: string; left: number }
  | { kind: 'empty'; vialId: string }
  | { kind: 'expiring'; vialId: string; days: number }
  | { kind: 'expired'; vialId: string }
  | { kind: 'fridge'; vialId: string };
export const EXPIRY_SOON_DAYS = 14;
export const LOW_DOSES = 2;

/** Low-supply and expiry notes for the open vials (finished ones are ignored). */
export function supplyNotes(vials: readonly VialRec[], doses: readonly DoseRec[], today: DateKey): SupplyNote[] {
  const out: SupplyNote[] = [];
  for (const v of alive(vials).filter((x) => !x.finishedOn)) {
    const left = dosesLeft(v, doses);
    if (left === 0) out.push({ kind: 'empty', vialId: v.id });
    else if (left !== null && left <= LOW_DOSES) out.push({ kind: 'low', vialId: v.id, left });
    if (v.expiresOn) {
      if (v.expiresOn < today) out.push({ kind: 'expired', vialId: v.id });
      else { const days = parseDate(v.expiresOn) - parseDate(today); if (days <= EXPIRY_SOON_DAYS) out.push({ kind: 'expiring', vialId: v.id, days }); }
    }
    if (v.fridge && v.openedOn) out.push({ kind: 'fridge', vialId: v.id });
  }
  return out;
}

/** The vial a new dose is counted against: the newest open one of that peptide. */
export function activeVial(vials: readonly VialRec[], peptideId: string): VialRec | undefined {
  return alive(vials).filter((v) => v.peptideId === peptideId && !v.finishedOn).sort((a, b) => (b.openedOn ?? b.createdAt).localeCompare(a.openedOn ?? a.createdAt))[0];
}

export type DueState = 'overdue' | 'today' | 'later';
export interface NextDose { date: DateKey; state: DueState; /** days late (overdue), or days to go (later) */ days: number }
/** Smallest gap after a dose before the next scheduled weekday counts (so a dose taken two days early does not make the next one due in two days). */
const MIN_GAP = 4;
/**
 * The next dose: on her weekly day when she set one (the first such day at least four days after the last dose), else a week after the last dose.
 * No schedule and no dose yet: null. `weekday` is ISO 1..7.
 */
export function nextDose(lastDate: DateKey | undefined, weekday: number | undefined, today: DateKey, intervalDays = 7): NextDose | null {
  let date: DateKey;
  if (weekday) {
    let d = lastDate ? addDays(lastDate, MIN_GAP) : today;
    while (isoWeekday(parseDate(d)) !== weekday) d = addDays(d, 1);
    date = d;
  } else if (lastDate) date = addDays(lastDate, intervalDays);
  else return null;
  const diff = parseDate(date) - parseDate(today);
  return { date, state: diff < 0 ? 'overdue' : diff === 0 ? 'today' : 'later', days: Math.abs(diff) };
}
/** A dose is taken today already: nothing is due now. */
export const dueNow = (n: NextDose | null): boolean => !!n && n.state !== 'later';

/** Calm warning shown on Peptides when she is trying to conceive or pregnant. */
export const pregnancyWarn = (mode: PregnancyMode | undefined): boolean => mode === 'trying' || mode === 'pregnant';

/* ---------- side-effect checks ---------- */
export function checkOf(checks: readonly CheckRec[], doseId: string): CheckRec | undefined { return alive(checks).find((c) => c.doseId === doseId); }
export interface EffectCount { effect: EffectKey; mild: number; strong: number }
/** How often each effect was felt over the given checks (only effects felt at least once). */
export function effectCounts(checks: readonly CheckRec[]): EffectCount[] {
  const out: EffectCount[] = [];
  for (const e of EFFECTS) {
    let mild = 0, strong = 0;
    for (const c of alive(checks)) { const l = c.effects?.[e]; if (l === 'mild') mild++; else if (l === 'strong') strong++; }
    if (mild || strong) out.push({ effect: e, mild, strong });
  }
  return out.sort((a, b) => b.mild + b.strong - (a.mild + a.strong));
}

/* ---------- vitals next to the doses (read from the body and home-readings stores; nothing is stored twice) ---------- */
export interface Trend { start: number; startDate: DateKey; now: number; nowDate: DateKey; change: number }
export interface Vitals { weight: Trend | null; pulse: Trend | null; bp: { start: string; now: string; startDate: DateKey; nowDate: DateKey; sys: number; dia: number } | null }
function trendOf(points: { date: DateKey; v: number }[], first: DateKey, dp = 1): Trend | null {
  const p = [...points].sort((a, b) => a.date.localeCompare(b.date));
  if (p.length < 2) return null;
  const before = p.filter((x) => x.date <= first);
  const start = before.length ? before[before.length - 1] : p[0], now = p[p.length - 1];
  if (start.date === now.date) return null;
  const f = 10 ** dp;
  return { start: start.v, startDate: start.date, now: now.v, nowDate: now.date, change: Math.round((now.v - start.v) * f) / f };
}
/** Weight, resting pulse and blood pressure from the first dose until now: the value at (or just before) the first dose against the latest one. */
export function vitalsSince(doses: readonly DoseRec[], body: readonly BodyEntry[], readings: readonly HomeReading[]): Vitals {
  const ds = dosesOf(doses);
  if (!ds.length) return { weight: null, pulse: null, bp: null };
  const first = ds[ds.length - 1].date;
  const weight = trendOf(alive(body).filter((b) => b.weightKg).map((b) => ({ date: b.date, v: b.weightKg! })), first);
  const pulse = trendOf(pulseOf(alive(readings) as HomeReading[], true).map((r) => ({ date: r.date, v: r.value! })), first, 0);
  const bps = ofKind(alive(readings) as HomeReading[], 'bp').sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  let bp: Vitals['bp'] = null;
  if (bps.length >= 2) {
    const before = bps.filter((r) => r.date <= first);
    const s = before.length ? before[before.length - 1] : bps[0], n = bps[bps.length - 1];
    if (s.id !== n.id) bp = { start: `${s.sys}/${s.dia}`, now: `${n.sys}/${n.dia}`, startDate: s.date, nowDate: n.date, sys: n.sys! - s.sys!, dia: n.dia! - s.dia! };
  }
  return { weight, pulse, bp };
}

/* ---------- doctor report ---------- */
export interface PeptideData {
  peptides: readonly PeptideRec[]; doses: readonly DoseRec[]; checks: readonly CheckRec[]; vials: readonly VialRec[];
  body: readonly BodyEntry[]; readings: readonly HomeReading[];
}
type T = (k: string, o?: Record<string, unknown>) => string;
const num = (n: number, lang: string, dp = 1) => n.toLocaleString(lang === 'hr' ? 'hr-HR' : 'en-GB', { maximumFractionDigits: dp });
const inR = (d: DateKey, r: { from: DateKey; to: DateKey }) => d >= r.from && d <= r.to;
export const peptideName = (p: Pick<PeptideRec, 'preset' | 'name'>, t: T): string => (p.preset === 'retatrutide' ? t('pept.retatrutide') : p.name);

/** One-line summary rows for page 1 of the doctor report: [label, text]. Empty when nothing was logged in the period. */
export function peptideSummary(d: PeptideData, range: { from: DateKey; to: DateKey }, t: T, lang: string): [string, string][] {
  const rows: [string, string][] = [];
  for (const p of alive(d.peptides)) {
    const ds = dosesOf(d.doses, p.id).filter((x) => inR(x.date, range));
    if (!ds.length) continue;
    const mgs = ds.map((x) => x.mg);
    const mg = Math.min(...mgs) === Math.max(...mgs) ? `${num(mgs[0], lang, 2)} mg` : `${num(Math.min(...mgs), lang, 2)}–${num(Math.max(...mgs), lang, 2)} mg`;
    rows.push([peptideName(p, t), t('pept.r.sum', { count: ds.length, mg, last: dayText(ds[0].date, lang), now: `${num(ds[0].mg, lang, 2)} mg` })]);
  }
  return rows;
}

/** The report section: per peptide the doses in the period (table), the side-effect checks, and weight / pulse / blood pressure since the first dose. No dose in the period = no section. */
export function peptidesForReport(d: PeptideData, range: { from: DateKey; to: DateKey }, t: T, lang: string): Block[] {
  const blocks: Block[] = [];
  const inRange = dosesOf(d.doses).filter((x) => inR(x.date, range));
  if (!inRange.length) return blocks;
  for (const p of alive(d.peptides)) {
    const ds = dosesOf(d.doses, p.id).filter((x) => inR(x.date, range));
    if (!ds.length) continue;
    const all = dosesOf(d.doses, p.id);
    blocks.push({ t: 'h3', text: peptideName(p, t) });
    blocks.push({ t: 'kv', rows: [
      [t('pept.r.started'), p.startWhen ? formatStartWhen(p.startWhen, lang) : dayText(all[all.length - 1].date, lang)],
      [t('pept.r.count'), String(ds.length)],
      [t('pept.r.last'), `${dayText(ds[0].date, lang)} · ${num(ds[0].mg, lang, 2)} mg`],
    ] });
    const shown = ds.slice(0, 30);
    blocks.push({ t: 'table', cols: [{ label: t('pept.r.date'), w: 2 }, { label: t('pept.r.time'), w: 1 }, { label: 'mg', w: 1, align: 'r' }, { label: t('pept.r.site'), w: 2 }],
      rows: shown.map((x) => [dayText(x.date, lang), x.time, num(x.mg, lang, 2), x.site ? t(`pept.site.${x.site}`) : '–']),
      note: ds.length > shown.length ? t('pept.r.latest', { n: shown.length, total: ds.length }) : undefined });
    const ids = new Set(ds.map((x) => x.id));
    const checks = alive(d.checks).filter((c) => ids.has(c.doseId));
    const counts = effectCounts(checks);
    if (checks.length) {
      blocks.push({ t: 'p', text: t('pept.r.checks', { count: checks.length }) });
      blocks.push(counts.length
        ? { t: 'list', items: counts.map((c) => `${t(`pept.effect.${c.effect}`)}: ${[c.mild ? `${t('pept.level.mild')} ${c.mild}` : '', c.strong ? `${t('pept.level.strong')} ${c.strong}` : ''].filter(Boolean).join(', ')}`) }
        : { t: 'p', text: t('pept.r.noEffects'), muted: true });
    }
    const v = vitalsSince(all, d.body.filter((b) => b.date <= range.to), d.readings.filter((r) => r.date <= range.to));
    const rows: [string, string][] = [];
    if (v.weight) rows.push([t('pept.v.weight'), `${num(v.weight.start, lang)} → ${num(v.weight.now, lang)} kg (${v.weight.change > 0 ? '+' : ''}${num(v.weight.change, lang)})`]);
    if (v.pulse) rows.push([t('pept.v.pulse'), `${num(v.pulse.start, lang, 0)} → ${num(v.pulse.now, lang, 0)} bpm`]);
    if (v.bp) rows.push([t('pept.v.bp'), `${v.bp.start} → ${v.bp.now} mmHg`]);
    if (rows.length) blocks.push({ t: 'kv', rows });
  }
  return blocks;
}

/* ---------- trial step-up plan ("Planned (trial step-up)": what the phase 3 trials used, never advice) ---------- */
export const TRIAL_TARGETS = [4, 9, 12] as const;
export type TrialTarget = (typeof TRIAL_TARGETS)[number];
/** Weekly doses at each step; every step lasts four weeks (four doses) until the last one, which is kept. Phase 3 (TRIUMPH): everyone starts at 2 mg. */
const TRIAL_STEPS: Record<TrialTarget, readonly number[]> = { 4: [2, 4], 9: [2, 4, 6, 9], 12: [2, 4, 6, 9, 12] };
export const STEP_DOSES = 4;
export const trialSteps = (target: TrialTarget): number[] => [...TRIAL_STEPS[target]];
export interface PlanStep { mg: number; /** first week of the step (1-based) */ from: number; /** last week of the step; absent = from then on */ to?: number }
/** The week-by-week table of a step list (week 1 = the first injection). */
export function planTable(steps: readonly number[]): PlanStep[] {
  return steps.map((mg, i) => (i < steps.length - 1 ? { mg, from: i * STEP_DOSES + 1, to: (i + 1) * STEP_DOSES } : { mg, from: i * STEP_DOSES + 1 }));
}
export interface StepPlan { target: number; steps: number[]; startedOn: DateKey }
export const newTrialPlan = (target: TrialTarget, startedOn: DateKey): StepPlan => ({ target, steps: trialSteps(target), startedOn });
/** Doses logged on or after the plan's start day. */
export const dosesInPlan = (plan: Pick<StepPlan, 'startedOn'>, doses: readonly DoseRec[], peptideId: string): number => dosesOf(doses, peptideId).filter((d) => d.date >= plan.startedOn).length;
/** The planned mg of the NEXT dose: the step the number of doses taken so far falls in (the last step is kept). undefined without a usable plan. */
export function plannedMg(plan: StepPlan | undefined, taken: number): number | undefined {
  if (!plan || !plan.steps.length) return undefined;
  const mg = plan.steps[Math.min(Math.floor(Math.max(0, taken) / STEP_DOSES), plan.steps.length - 1)];
  return mg > 0 ? mg : undefined;
}

/* ---------- volume to draw: plain arithmetic on HER OWN vial numbers (never a suggested reconstitution) ---------- */
export const UNITS_PER_ML = 100; // a U-100 insulin syringe: 100 units = 1 ml
export type VolumeNote = 'noWater' | 'overVial' | 'tiny' | 'large';
export interface Volume { ml: number | null; units: number | null; concentration: number | null; note?: VolumeNote }
export const VOLUME_TINY_ML = 0.05;
export const VOLUME_LARGE_ML = 1;
/**
 * Dose in mg -> volume in ml at the vial's concentration (strength / water), and the same on a U-100 syringe. Warns when the number looks wrong:
 * no water entered, a dose bigger than the whole vial, a volume too small to measure (under 0.05 ml) or bigger than a 1 ml syringe.
 */
export function drawVolume(doseMg: number, strengthMg: number | undefined, waterMl: number | undefined): Volume {
  const concentration = concentrationMgPerMl(strengthMg, waterMl);
  if (!(doseMg > 0)) return { ml: null, units: null, concentration };
  if (concentration === null) return { ml: null, units: null, concentration, note: 'noWater' };
  const ml = Math.round((doseMg / concentration) * 1000) / 1000;
  const units = Math.round(ml * UNITS_PER_ML * 10) / 10;
  const note: VolumeNote | undefined = strengthMg && doseMg > strengthMg ? 'overVial' : ml < VOLUME_TINY_ML ? 'tiny' : ml > VOLUME_LARGE_ML ? 'large' : undefined;
  return { ml, units, concentration, note };
}
