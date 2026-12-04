import type { DateKey } from '../../lib/db/entities.ts';
import { NEEDLE_DEPTHS, nextNeedle, pausedThrough, weeksOf, type NeedleSetting, type Redness, type TreatmentEntry } from '../../lib/skin/treatments.ts';
import { calId, logSession, removeTreatment, setNeedleWeeks, setRedness, syncNextSession, updateSession } from './moreActions.ts';

export interface NeedleExtra {
  needle?: string;
  product?: string;
  spots?: string[];
  addToCal?: boolean;
}

/** What the shared microneedling cards (session card, history, session sheet, redness check) need to know about a store of sessions: face (skinLog) or scalp (hairLog). */
export interface NeedleApi {
  depths: readonly number[];
  log: (date: DateKey, depth?: number, setting?: NeedleSetting, extra?: NeedleExtra) => Promise<unknown>;
  update: (id: string, patch: { date?: DateKey; depth?: number | null; setting?: NeedleSetting | null; needle?: string | null; product?: string | null; spots?: string[] | null }) => Promise<void>;
  remove: (id: string) => Promise<unknown>;
  setWeeks: (id: string, weeks: number) => Promise<void>;
  setRedness: (id: string, offset: number, level: Redness | null) => Promise<void>;
  sync: () => Promise<void>;
  calId: (sessionId: string) => string;
  calTitleKey: string;
  /** the next session and the gap it uses */
  next: (list: readonly TreatmentEntry[]) => { last: TreatmentEntry; due: DateKey } | null;
  weeksOf: (t: TreatmentEntry) => number;
  /** the last day of the pause after a session (null = none) */
  pausedThrough: (t: TreatmentEntry) => DateKey | null;
  /** the calm recovery line while the pause lasts */
  settlingKey: string;
  calmKey: string;
}
export const skinNeedleApi: NeedleApi = {
  depths: NEEDLE_DEPTHS, log: logSession, update: updateSession, remove: removeTreatment, setWeeks: setNeedleWeeks, setRedness, sync: syncNextSession, calId,
  calTitleKey: 'skin.treat.calTitle', next: nextNeedle, weeksOf, pausedThrough, settlingKey: 'skin.treat.settling', calmKey: 'skin.treat.calm',
};
