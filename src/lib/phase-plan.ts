import { hasData, nextPeriodStart, phaseOn, type CycleModel } from './cycle.ts';
import type { DateKey } from './db/entities.ts';
import { parseDate } from './recurrence.ts';

/**
 * Phase adjustments for Today's plan: small, quiet suggestions layered over the generated plan. Pure (no clock, no storage).
 * The user's own items are never changed: an adjustment only describes what to SHOW (and why); "Keep original" hides it for the day.
 * Nothing is suggested without cycle data, while pregnancy mode pauses tracking, or for items that are already ticked.
 *
 *  - lighter:  a scheduled workout on a heavy-flow day (logged flow 3-4) or in the last days before the expected period -> easy walk
 *  - ironMeal: a period day -> an iron-rich meal idea with vitamin C
 *  - windDown: after a short night (under 6.5 h) -> the wind-down routine shows 15 min earlier
 * Evidence labels are entries of docs/evidence (phase-plan.test.ts checks the ids and grades against the files).
 */
export type AdjustKind = 'lighter' | 'ironMeal' | 'windDown';
export type AdjustReason = 'heavyFlow' | 'lateLuteal' | 'menstrual' | 'shortSleep';
export type EvidenceLevel = 'strong' | 'moderate' | 'emerging';
export interface EvidenceRef { id: string; level: EvidenceLevel }
export interface Adjustment {
  /** stable per kind and item, used to remember "Keep original" for the day */
  key: string;
  kind: AdjustKind;
  reason: AdjustReason;
  /** the plan item it changes (absent for the standalone meal idea) */
  itemId?: string;
  /** windDown: the earlier time to show */
  time?: string;
  evidence: EvidenceRef;
}

export const EVIDENCE: Record<AdjustKind, EvidenceRef> = {
  lighter: { id: 'res.cycle.strength', level: 'emerging' },
  ironMeal: { id: 'res.nutr.iron-veg', level: 'moderate' },
  windDown: { id: 'bl.sleep.duration', level: 'strong' },
};

/** Days before the expected period that count as "late luteal". */
export const LATE_LUTEAL_DAYS = 4;
/** A night shorter than this (minutes) is a short night. */
export const SHORT_NIGHT_MIN = 390;
export const WIND_DOWN_SHIFT_MIN = 15;

export interface PlanLike { id: string; type?: string; time?: string; done: boolean; /** this item is the wind-down routine */ windDown?: boolean }
export interface AdjustInput {
  model: CycleModel;
  today: DateKey;
  paused: boolean;
  items: PlanLike[];
  /** logged flow today (1-4) */
  flowToday?: number;
  /** last night's sleep in minutes, when logged */
  sleepMin?: number;
}

/** 'HH:mm' minus `min` minutes (clamped at 00:00). */
export function shiftTime(time: string, min: number): string {
  const [h, m] = time.split(':').map(Number);
  const t = Math.max(0, h * 60 + m - min);
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

export function phaseAdjustments(a: AdjustInput): Adjustment[] {
  if (a.paused || !hasData(a.model)) return [];
  const info = phaseOn(a.model, a.today);
  if (!info) return [];
  const out: Adjustment[] = [];
  const next = nextPeriodStart(a.model);
  const lateLuteal = info.phase === 'luteal' && !!next && parseDate(next) - parseDate(a.today) <= LATE_LUTEAL_DAYS;
  const reason: AdjustReason | null = (a.flowToday ?? 0) >= 3 ? 'heavyFlow' : lateLuteal ? 'lateLuteal' : null;
  for (const it of a.items) {
    if (it.done) continue;
    if (reason && it.type === 'workout') out.push({ key: `lighter:${it.id}`, kind: 'lighter', reason, itemId: it.id, evidence: EVIDENCE.lighter });
    if (it.windDown && it.time && a.sleepMin !== undefined && a.sleepMin < SHORT_NIGHT_MIN) {
      out.push({ key: `windDown:${it.id}`, kind: 'windDown', reason: 'shortSleep', itemId: it.id, time: shiftTime(it.time, WIND_DOWN_SHIFT_MIN), evidence: EVIDENCE.windDown });
    }
  }
  if (info.phase === 'menstrual') out.push({ key: 'ironMeal', kind: 'ironMeal', reason: 'menstrual', evidence: EVIDENCE.ironMeal });
  return out;
}
