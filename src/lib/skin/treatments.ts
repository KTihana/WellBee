import type { DateKey, SkinLogEntry, SkinTreatmentKind } from '../db/entities.ts';
import { addDays } from '../recurrence.ts';

export const TREATMENT_KINDS: readonly SkinTreatmentKind[] = ['facial', 'peel', 'microneedling', 'laser', 'other'];
/**
 * Days the skin is left alone after a treatment (strong actives and acids wait, nights stay gentle) and the usual gap before the next one, in weeks.
 * General dermatology practice (moderate evidence): her clinician's advice always comes first.
 */
export const TREATMENT_INFO: Record<SkinTreatmentKind, { downtimeDays: number; nextWeeks: number }> = {
  facial: { downtimeDays: 0, nextWeeks: 4 },
  peel: { downtimeDays: 5, nextWeeks: 6 },
  microneedling: { downtimeDays: 3, nextWeeks: 6 },
  laser: { downtimeDays: 7, nextWeeks: 8 },
  other: { downtimeDays: 0, nextWeeks: 0 },
};

export type NeedleSetting = 'home' | 'clinic';
export type Redness = 'none' | 'mild' | 'red' | 'veryRed';
export const REDNESS: readonly Redness[] = ['none', 'mild', 'red', 'veryRed'];
/** The shared face set for the redness scale (same face = same feeling as the mood check-in: great / okay / low / rough). */
export const REDNESS_FACE: Record<Redness, 'great' | 'okay' | 'low' | 'rough'> = { none: 'great', mild: 'okay', red: 'low', veryRed: 'rough' };
/** Days after a session the redness check appears (day 0 is the session day). */
export const REDNESS_DAYS = 2;
export interface TreatmentEntry { id: string; date: DateKey; kind: SkinTreatmentKind; note?: string; depth?: number; needle?: string; product?: string; spots?: string[]; setting?: NeedleSetting; /** her own gap to the next session */ weeks?: number; /** by days since the session */ redness?: Partial<Record<string, Redness>> }

/** Needle depths (mm) offered for microneedling. */
export const NEEDLE_DEPTHS: readonly number[] = [0.25, 0.5, 1, 1.5];
/** Common needle / cartridge types for microneedling. */
export const NEEDLE_TYPES = ['12-pin', '36-pin', 'nano', 'roller', 'stamp'] as const;
/** Face / skin spots for microneedling. */
export const NEEDLE_SPOTS = ['forehead', 'cheeks', 'underEye', 'nose', 'chin', 'jawline', 'neck', 'scalp'] as const;

/**
 * Smart defaults for microneedling from the depth (and where it was done): shallower = shorter pause and a shorter gap, deeper = longer. A cautious default, not from a trial:
 * her clinician's advice always comes first, and the gap is editable.
 */
export function needleDefaults(depth?: number, setting?: NeedleSetting): { downtimeDays: number; nextWeeks: number } {
  if (depth === undefined) return setting === 'home' ? { downtimeDays: 2, nextWeeks: 2 } : { downtimeDays: 3, nextWeeks: 6 };
  if (depth <= 0.25) return { downtimeDays: 2, nextWeeks: 2 };
  if (depth <= 0.5) return { downtimeDays: 3, nextWeeks: 4 };
  if (depth <= 1) return { downtimeDays: 5, nextWeeks: 6 };
  return { downtimeDays: 7, nextWeeks: 8 };
}
type Treat = Pick<TreatmentEntry, 'date' | 'kind'> & Partial<Pick<TreatmentEntry, 'depth' | 'setting' | 'weeks'>>;
const downtimeOf = (t: Treat): number => (t.kind === 'microneedling' ? needleDefaults(t.depth, t.setting).downtimeDays : TREATMENT_INFO[t.kind].downtimeDays);
/** The gap to the next session in weeks: hers, else the default for the kind (and depth). */
export const weeksOf = (t: Treat): number => t.weeks ?? (t.kind === 'microneedling' ? needleDefaults(t.depth, t.setting).nextWeeks : TREATMENT_INFO[t.kind].nextWeeks);

/** The treatments in a skin log, newest first. */
export function treatmentsOf(items: readonly SkinLogEntry[]): TreatmentEntry[] {
  return items.filter((e) => e.kind === 'treatment' && e.date && e.treatment && !e.deletedAt)
    .map((e) => ({ id: e.id, date: e.date!, kind: e.treatment!, note: e.note, ...(e.depth ? { depth: e.depth } : {}), ...(e.needle ? { needle: e.needle } : {}), ...(e.product ? { product: e.product } : {}), ...(e.spots?.length ? { spots: e.spots } : {}), ...(e.setting ? { setting: e.setting } : {}), ...(e.weeks ? { weeks: e.weeks } : {}), ...(e.redness ? { redness: e.redness } : {}) }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

/** The last day of the pause after a treatment (null = no pause). The treatment day counts as day 1. */
export const pausedThrough = (t: Treat): DateKey | null => { const n = downtimeOf(t); return n > 0 ? addDays(t.date, n - 1) : null; };

/** Is this day inside a treatment's pause? */
export const inDowntime = (list: readonly TreatmentEntry[], day: DateKey): boolean => list.some((t) => { const end = pausedThrough(t); return !!end && day >= t.date && day <= end; }) || dayBeforeSession(list, day);

/** The day the next treatment of the same kind is usually due (null for "other"). */
export const nextDue = (t: Treat): DateKey | null => { const w = weeksOf(t); return w > 0 ? addDays(t.date, w * 7) : null; };

/** The newest microneedling session, and when the next one is due. */
export function nextNeedle(list: readonly TreatmentEntry[]): { last: TreatmentEntry; due: DateKey } | null {
  const last = list.find((t) => t.kind === 'microneedling');
  const due = last ? nextDue(last) : null;
  return last && due ? { last, due } : null;
}
/** The day before the next microneedling session is due: strong actives wait that day too. */
export const dayBeforeSession = (list: readonly TreatmentEntry[], day: DateKey): boolean => { const n = nextNeedle(list); return !!n && addDays(n.due, -1) === day; };

const daysBetween = (a: DateKey, b: DateKey): number => Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000);
/** The newest microneedling session whose redness check is open today (0 to 2 days after it), and which day that is. */
export function rednessDue(list: readonly TreatmentEntry[], today: DateKey): { session: TreatmentEntry; offset: number } | null {
  const session = list.find((t) => t.kind === 'microneedling' && daysBetween(t.date, today) >= 0 && daysBetween(t.date, today) <= REDNESS_DAYS);
  return session ? { session, offset: daysBetween(session.date, today) } : null;
}
/** "Very red" two days on: a calm note to hold the next session until the skin has settled. */
export const holdNext = (t: Pick<TreatmentEntry, 'redness'>): boolean => t.redness?.['2'] === 'veryRed';
