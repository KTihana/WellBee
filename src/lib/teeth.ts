import type { DateKey } from './db/entities.ts';
import type { Bleeding, GumChip, TeethSlot, TeethStep } from './db/teeth-entities.ts';
import { addDays } from './recurrence.ts';
import { trackedSince } from './trackedDays.ts';

/** Teeth & gums rules, all pure. Data comes in as plain records; nothing here reads the database. */
export const SLOTS: readonly TeethSlot[] = ['am', 'mid', 'pm'];
export const STEPS: readonly TeethStep[] = ['brush', 'interdental', 'tongue', 'mouthwash', 'salt'];
/** Steps that are never required: ticking them is a bonus, the day is fine without them. */
export const OPTIONAL: readonly TeethStep[] = ['mouthwash', 'salt'];
export const BRUSH_SECONDS = 120;
/** Four quadrants, 30 s each. */
export const QUADRANTS = ['upperRight', 'upperLeft', 'lowerLeft', 'lowerRight'] as const;
export const QUADRANT_SECONDS = BRUSH_SECONDS / QUADRANTS.length;
export const BRUSH_CHANGE_MONTHS = 3;
/** Which quadrant (0-3) the brushing is in after `elapsed` seconds. */
export const quadrantAt = (elapsed: number): number => Math.min(QUADRANTS.length - 1, Math.max(0, Math.floor(elapsed / QUADRANT_SECONDS)));

/**
 * The default plan. Evening is the main clean (between the teeth first, then brush, tongue; spit, do not rinse). Morning is brush and tongue.
 * Mouthwash and the salt rinse sit in their own slot, after lunch, away from brushing (so the toothpaste is not rinsed off).
 */
export const DEFAULT_ROUTINE: Record<TeethSlot, readonly TeethStep[]> = {
  am: ['brush', 'tongue'],
  mid: ['mouthwash', 'salt'],
  pm: ['interdental', 'brush', 'tongue'],
};
export const defaultRoutine = (): Record<TeethSlot, TeethStep[]> => ({ am: [...DEFAULT_ROUTINE.am], mid: [...DEFAULT_ROUTINE.mid], pm: [...DEFAULT_ROUTINE.pm] });

/** A step list as saved (or the default when she never edited the slot). Unknown ids are dropped, duplicates collapse. */
export function stepsOf(slot: TeethSlot, saved?: readonly string[] | null): TeethStep[] {
  if (!saved) return [...DEFAULT_ROUTINE[slot]];
  const seen = new Set<string>();
  return saved.filter((s): s is TeethStep => (STEPS as readonly string[]).includes(s) && !seen.has(s) && !!seen.add(s));
}

/** The slot that fits the time of day: morning until 11:59, after lunch until 16:59, evening after. */
export const slotAt = (hour: number): TeethSlot => (hour < 12 ? 'am' : hour < 17 ? 'mid' : 'pm');

/** The product types each step uses (a tongue step uses a scraper; the interdental step uses brushes or floss). */
export const STEP_PRODUCT: Record<TeethStep, readonly string[]> = { brush: ['toothpaste', 'brush'], interdental: ['interdental', 'floss'], tongue: ['scraper'], mouthwash: ['mouthwash'], salt: [] };

/* ---------- ticks ---------- */
export interface Tick { date: DateKey; at: string; step: TeethStep; slot: TeethSlot; seconds?: number; /** brush and interdental steps: how much her gums bled at that step. Absent = she did not say (unknown, never "none"). */ bleeding?: Bleeding }

export const tickKey = (slot: TeethSlot, step: TeethStep) => `${slot}:${step}`;
/** What is ticked on one day, as `slot:step` keys. */
export function tickedOn(ticks: readonly Tick[], date: DateKey): Set<string> {
  return new Set(ticks.filter((t) => t.date === date).map((t) => tickKey(t.slot, t.step)));
}
export interface SkipRow { date: DateKey; slot: TeethSlot; step: TeethStep }
/** What she left out on purpose on one day, as `slot:step` keys. */
export const skippedOn = (skips: readonly SkipRow[], date: DateKey): Set<string> => new Set(skips.filter((s) => s.date === date).map((s) => tickKey(s.slot, s.step)));
/** Is the slot done: every required step in it ticked or left out on purpose (a slot with only optional steps counts as done once one is ticked). */
export function slotDone(steps: readonly TeethStep[], ticked: ReadonlySet<string>, slot: TeethSlot, skipped: ReadonlySet<string> = new Set()): boolean {
  const req = steps.filter((s) => !OPTIONAL.includes(s) && !skipped.has(tickKey(slot, s)));
  if (steps.length && !steps.some((s) => ticked.has(tickKey(slot, s)))) return false; // everything left out: nothing was done
  if (req.length) return req.every((s) => ticked.has(tickKey(slot, s)));
  return steps.some((s) => ticked.has(tickKey(slot, s)));
}
/** The steps where gums can bleed, so the tick offers "Bleeding?". */
export const BLEED_STEPS: readonly TeethStep[] = ['brush', 'interdental'];

export interface Adherence {
  /** days in the range */
  days: number;
  /** days each step was done at least once */
  brush: number; interdental: number; tongue: number; mouthwash: number; salt: number;
  /** days brushed in the morning and in the evening */
  brushedTwice: number;
  /** days with an evening brush */
  eveningBrush: number;
  /** days each step was left out on purpose (and not done that day): neither done nor missed */
  skipped: Record<TeethStep, number>;
}
const inRange = (d: DateKey, from: DateKey, to: DateKey) => d >= from && d <= to;
const daysBetween = (from: DateKey, to: DateKey) => Math.round((Date.parse(to) - Date.parse(from)) / 864e5) + 1;

export function adherence(ticks: readonly Tick[], from: DateKey, to: DateKey, skips: readonly SkipRow[] = []): Adherence {
  const by = new Map<DateKey, Tick[]>();
  for (const t of ticks) if (inRange(t.date, from, to)) by.set(t.date, [...(by.get(t.date) ?? []), t]);
  const out: Adherence = { days: Math.max(0, daysBetween(from, to)), brush: 0, interdental: 0, tongue: 0, mouthwash: 0, salt: 0, brushedTwice: 0, eveningBrush: 0, skipped: { brush: 0, interdental: 0, tongue: 0, mouthwash: 0, salt: 0 } };
  const left = new Map<string, Set<TeethStep>>();
  for (const k of skips) if (inRange(k.date, from, to)) left.set(k.date, (left.get(k.date) ?? new Set()).add(k.step));
  for (const [d, steps] of left) for (const st of steps) if (!by.get(d)?.some((t) => t.step === st)) out.skipped[st]++;
  for (const list of by.values()) {
    for (const s of STEPS) if (list.some((t) => t.step === s)) out[s]++;
    const brushes = list.filter((t) => t.step === 'brush');
    if (new Set(brushes.map((t) => t.slot)).size >= 2) out.brushedTwice++;
    if (brushes.some((t) => t.slot === 'pm')) out.eveningBrush++;
  }
  return out;
}

/* ---------- gums ---------- */
/** The optional extras of the evening gum check (chips only; the bleeding itself is answered on the brushing and interdental steps). */
export interface GumCheck { date: DateKey; chips: readonly GumChip[] }
export const GUM_CHIPS: readonly GumChip[] = ['swollen', 'tender', 'taste', 'sensitive'];
/** The gum chips ticked in the last `days` days (ending today), how many days each, only those ticked, in the chips' own order. Nothing ticked = an empty list. */
export function gumSymptoms(checks: readonly GumCheck[], today: DateKey, days = 14): { chip: GumChip; days: number }[] {
  const from = addDays(today, -(days - 1));
  return GUM_CHIPS.map((chip) => ({ chip, days: new Set(checks.filter((k) => inRange(k.date, from, today) && k.chips.includes(chip)).map((k) => k.date)).size })).filter((x) => x.days > 0);
}
export const bleeds = (b: Bleeding | undefined) => b === 'little' || b === 'lot';

/** The kinds of cleaning the trend is kept for: morning brushing, evening brushing, and cleaning between the teeth (any time of day). */
export type BleedGroup = 'brushAm' | 'brushPm' | 'interdental';
export const BLEED_GROUPS: readonly BleedGroup[] = ['brushAm', 'brushPm', 'interdental'];
export function groupOf(t: Pick<Tick, 'step' | 'slot'>): BleedGroup | null {
  if (t.step === 'interdental') return 'interdental';
  if (t.step === 'brush') return t.slot === 'pm' ? 'brushPm' : 'brushAm';
  return null;
}

export interface Week { from: DateKey; to: DateKey; /** ticks where she answered */ answered: number; bleeding: number; lot: number; interdentalDays: number }
const weekOf = (ticks: readonly Tick[], from: DateKey, to: DateKey, group?: BleedGroup): Week => {
  const mine = ticks.filter((t) => inRange(t.date, from, to) && t.bleeding && (!group || groupOf(t) === group));
  return {
    from, to, answered: mine.length, bleeding: mine.filter((t) => bleeds(t.bleeding)).length, lot: mine.filter((t) => t.bleeding === 'lot').length,
    interdentalDays: new Set(ticks.filter((t) => t.step === 'interdental' && inRange(t.date, from, to)).map((t) => t.date)).size,
  };
};
/** Up to the last `n` weeks with at least one answered tick on or before `today` (oldest first, skipping unlogged weeks). Falls back to `n` empty weeks when nothing is answered yet. */
export function weeks(ticks: readonly Tick[], today: DateKey, n = 6, group?: BleedGroup): Week[] {
  const relevant = ticks.filter((t) => t.date <= today && t.bleeding && (!group || groupOf(t) === group));
  if (!relevant.length) {
    return Array.from({ length: n }, (_, i) => { const to = addDays(today, -7 * (n - 1 - i)); return weekOf(ticks, addDays(to, -6), to, group); });
  }
  const buckets = new Set<number>();
  for (const t of relevant) {
    const diff = Math.max(0, daysBetween(t.date, today) - 1);
    buckets.add(Math.floor(diff / 7));
  }
  return [...buckets]
    .sort((a, b) => b - a) // oldest first (larger week-back index first)
    .slice(-n)
    .map((k) => { const to = addDays(today, -7 * k); return weekOf(ticks, addDays(to, -6), to, group); });
}

export type Trend = 'better' | 'steady' | 'worse';
export interface BleedingTrend {
  weeks: Week[]; trend: Trend | null;
  /** share of answered ticks with bleeding: the last two logged weeks, and the two before them */
  recent: number | null; before: number | null;
  /** interdental cleaning on 4+ days in each of the last two logged weeks */
  cleaned: boolean;
}
const MIN_ANSWERS = 4; // answers needed in a two-week window before the trend says anything
const rate = (ws: readonly Week[]) => { const c = ws.reduce((a, w) => a + w.answered, 0); return c >= MIN_ANSWERS ? ws.reduce((a, w) => a + w.bleeding, 0) / c : null; };
/**
 * Bleeding over the weeks, for one kind of cleaning or all together. The trend compares the share of answered ticks with bleeding in the last two logged weeks with the
 * two before: it needs at least four answers in each window; a drop of 0.15 or more is "better", a rise of 0.15 or more is "worse". No score: the answer is a word.
 */
export function bleedingTrend(ticks: readonly Tick[], today: DateKey, group?: BleedGroup): BleedingTrend {
  const ws = weeks(ticks, today, 6, group);
  const lastTwo = ws.slice(-2);
  const prevTwo = ws.length > 2 ? ws.slice(Math.max(0, ws.length - 4), -2) : [];
  const recent = rate(lastTwo), before = rate(prevTwo);
  const trend: Trend | null = recent === null || before === null ? null : recent <= before - 0.15 ? 'better' : recent >= before + 0.15 ? 'worse' : 'steady';
  return { weeks: ws, trend, recent, before, cleaned: lastTwo.length >= 2 && lastTwo.every((w) => w.interdentalDays >= 4) };
}

/**
 * Bleeding that keeps showing up for two weeks or more although she cleans between her teeth regularly: at least half of the answers in the last 14 days AND at
 * least half of the answers in the 14 days before them were "a little" or "a lot" (each window needs 4 answers), and she cleaned between the teeth on 8 or more of the last 14 days.
 * The wording shows no number: "worth a check with your dentist or hygienist".
 */
export function persistentBleeding(ticks: readonly Tick[], today: DateKey): boolean {
  const win = (from: DateKey, to: DateKey) => { const w = weekOf(ticks, from, to); return w.answered >= MIN_ANSWERS ? w.bleeding / w.answered : null; };
  const a = win(addDays(today, -13), today), b = win(addDays(today, -27), addDays(today, -14));
  const regular = weekOf(ticks, addDays(today, -13), today).interdentalDays >= 8;
  return a !== null && b !== null && a >= 0.5 && b >= 0.5 && regular;
}

/* ---------- dentist ---------- */
/** A dentist or hygienist visit, as kept in Health > Check-ups (last done, and the next due day if set). */
export interface Visit { date: DateKey; nextDue?: DateKey }
export const RECALL_CHOICES = [6, 12, 24] as const;
export type DueStatus = 'unknown' | 'ok' | 'soon' | 'due';
export interface Due { last?: Visit; nextDue?: DateKey; status: DueStatus }
const addMonths = (d: DateKey, n: number): DateKey => { const x = new Date(`${d}T12:00:00`); x.setMonth(x.getMonth() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
/**
 * When the next visit is due. The date the dentist gave at the last visit wins; else the last visit plus the interval she set ("as your dentist advises");
 * with neither there is no date and the status is "unknown". Soon = within 30 days.
 */
export function dentistDue(visits: readonly Visit[], recallMonths: number | undefined, today: DateKey): Due {
  const last = [...visits].sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const nextDue = last?.nextDue ?? (last && recallMonths ? addMonths(last.date, recallMonths) : undefined);
  if (!nextDue) return { last, status: 'unknown' };
  return { last, nextDue, status: nextDue <= today ? 'due' : nextDue <= addDays(today, 30) ? 'soon' : 'ok' };
}

/** A brush or head gets a reminder 3 months after it was new. `since` = the day it was new. */
export function brushDue(since: DateKey | undefined, today: DateKey): { status: 'new' | 'ok' | 'due'; on?: DateKey } {
  if (!since) return { status: 'new' };
  const on = addMonths(since, BRUSH_CHANGE_MONTHS);
  return { status: on <= today ? 'due' : 'ok', on };
}

/* ---------- product replacements ---------- */
/** One "New one today" on a shelf product. */
export interface Replacement { date: DateKey; at: string; productId: string; type?: string }
/** Whole days since a product was new (0 on the day itself); undefined when no day is known. A fact, not a score. */
export const ageDays = (since: DateKey | undefined, today: DateKey): number | undefined => (since ? Math.max(0, daysBetween(since, today) - 1) : undefined);
/** The dates of a product's replacements, newest first. */
export const replacementDates = (events: readonly Replacement[], productId: string): DateKey[] => events.filter((e) => e.productId === productId).map((e) => e.date).sort().reverse();
/** Average days between replacements (needs two or more); null otherwise. */
export function avgIntervalDays(dates: readonly DateKey[]): number | null {
  const d = [...dates].sort();
  if (d.length < 2) return null;
  return (Date.parse(d[d.length - 1]) - Date.parse(d[0])) / 864e5 / (d.length - 1);
}
/** Days as months in halves ("2.5"), for "every ~2.5 months". */
export const monthsOf = (days: number): number => Math.max(0.5, Math.round((days / 30.44) * 2) / 2);

/* ---------- report ---------- */
export interface GroupReport { answered: number; bleeding: number; lot: number; trend: Trend | null; recent: number | null; before: number | null }
export interface TeethReport {
  from: DateKey; to: DateKey; adherence: Adherence;
  /** bleeding as answered on the steps, in the range: all together and per kind of cleaning (morning brush, evening brush, between the teeth) */
  bleeding: GroupReport & { byGroup: Record<BleedGroup, GroupReport>; persistent: boolean };
  /** days each optional gum chip was ticked */
  chips: Record<GumChip, number>;
  lastVisit?: Visit; nextDue?: DateKey;
  /** the day each step was first ticked inside the range: the report counts days only from there, never from before she tracked */
  since: Partial<Record<TeethStep, DateKey>>;
  /** toothbrush (and head) replacements up to the end of the range: the last one and the average gap */
  brush: { count: number; last?: DateKey; avgDays: number | null };
}
const brushOf = (events: readonly Replacement[], to: DateKey) => {
  const dates = events.filter((e) => e.type === 'brush' && e.date <= to).map((e) => e.date).sort();
  return { count: dates.length, last: dates[dates.length - 1], avgDays: avgIntervalDays(dates) };
};
const groupReport = (ticks: readonly Tick[], from: DateKey, to: DateKey, group?: BleedGroup): GroupReport => {
  const mine = ticks.filter((t) => inRange(t.date, from, to) && t.bleeding && (!group || groupOf(t) === group));
  const bt = bleedingTrend(ticks, to, group);
  return { answered: mine.length, bleeding: mine.filter((t) => bleeds(t.bleeding)).length, lot: mine.filter((t) => t.bleeding === 'lot').length, trend: bt.trend, recent: bt.recent, before: bt.before };
};
/** For the doctor report: how the routine went in the range, how the bleeding on the steps moved (per kind of cleaning), the gum chips and the last dentist visit. Pure: the caller passes the records (see `loadTeethForReport`). */
export function teethForReport(range: { from: DateKey; to: DateKey }, data: { ticks: readonly Tick[]; skips?: readonly SkipRow[]; checks: readonly GumCheck[]; visits: readonly Visit[]; recallMonths?: number; replacements?: readonly Replacement[] }): TeethReport {
  const { from, to } = range;
  const due = dentistDue(data.visits.filter((v) => v.date <= to), data.recallMonths, to);
  const chips = Object.fromEntries(GUM_CHIPS.map((c) => [c, data.checks.filter((k) => inRange(k.date, from, to) && k.chips.includes(c)).length])) as Record<GumChip, number>;
  return {
    from, to, adherence: adherence(data.ticks, from, to, data.skips),
    bleeding: { ...groupReport(data.ticks, from, to), byGroup: Object.fromEntries(BLEED_GROUPS.map((g) => [g, groupReport(data.ticks, from, to, g)])) as Record<BleedGroup, GroupReport>, persistent: persistentBleeding(data.ticks, to) },
    chips, since: Object.fromEntries(STEPS.map((s) => [s, trackedSince(data.ticks.filter((x) => x.step === s).map((x) => x.date), range)]).filter(([, d]) => d)) as Partial<Record<TeethStep, DateKey>>, lastVisit: due.last, nextDue: due.nextDue, brush: brushOf(data.replacements ?? [], to),
  };
}
