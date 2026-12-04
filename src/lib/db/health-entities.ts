import type { StartWhen } from '../approxDate.ts';
import type { DateKey, Entity } from './entities.ts';

/** Store `healthLog`: the symptom diary, sick days and digestion. One row per tap or episode; history is never overwritten. */
export type SymptomDuration = 'lt1h' | 'hours' | 'day' | 'ongoing';
export interface SymptomEntry extends Entity {
  kind: 'symptom'; date: DateKey; time: string;
  /** key from SYMPTOMS, or 'other' with `other` */
  symptom: string; other?: string;
  /** 0-10 */
  severity: number;
  areas?: string[]; duration?: SymptomDuration;
  /** set when an ongoing symptom was ended ("Still there?" > End) */
  endedAt?: { date: DateKey; time: string };
  triggers?: string[]; note?: string;
}
/** A sick episode. The temperature is a home reading (kind 'temp'): `readingId` points at it, nothing is stored twice. */
export interface IllnessEntry extends Entity { kind: 'illness'; date: DateKey; time: string; type: string; readingId?: string; end?: DateKey; note?: string }
/**
 * One bowel movement (its own row, with the time it happened, so it can later be compared with cycle phase, fibre, water and habits).
 * Everything but the time is optional: a bare tap is a valid entry.
 */
export type StoolShape = 'hard' | 'normal' | 'loose';
export type StoolSize = 'small' | 'medium' | 'large';
export interface StoolEntry extends Entity {
  kind: 'stool'; date: DateKey; time: string;
  /** the simple group (hard / normal / loose). Older entries only have `bristol`: the group is then derived (`shapeOf`) */
  shape?: StoolShape;
  /** exact Bristol type 1-7, only when she chose it */
  bristol?: number;
  /** optional size: small / medium / large */
  size?: StoolSize;
  urgency?: boolean; pain?: boolean; straining?: boolean;
  /** blood seen, with its colour when she said (bright red | dark or black) */
  blood?: boolean; bloodColour?: 'red' | 'dark';
}
/** "Bloated" for a day (one row per tap). */
export interface BloatingEntry extends Entity { kind: 'bloating'; date: DateKey; time: string }
/** "None today": the day is known and has no bowel movement (a day without any entry is unknown, not zero). Id `stoolNone:<date>`. */
export interface StoolNoneEntry extends Entity { kind: 'stoolNone'; date: DateKey; time: string }
export type HealthEntry = SymptomEntry | IllnessEntry | StoolEntry | BloatingEntry | StoolNoneEntry;

/** Store `medicalHistory`: records filled once and kept up to date (dated change history comes from the `changes` store). */
export type HistoryKind = 'diagnosis' | 'surgery' | 'allergy' | 'vaccine' | 'family';
export interface HistoryRecord extends Entity {
  kind: HistoryKind;
  /** diagnosis, procedure, allergen, vaccine or condition */
  name: string;
  /** diagnosis: since; surgery: when; vaccine: date given (YYYY-MM-DD or YYYY-MM or YYYY) */
  when?: string;
  /** diagnosis: "since" when she only knows roughly (years ago, for years); a day, month or year also stays in `when` */
  startWhen?: StartWhen;
  /** allergy: reaction and severity */
  reaction?: string; severity?: 'mild' | 'moderate' | 'severe';
  /** family: mother, father, sibling, grandparent, other */
  relative?: string;
  note?: string;
}

/** Store `visitPrep`: questions for the doctor and notes after a visit. */
export interface QuestionRec extends Entity { kind: 'question'; text: string; date: DateKey; /** ticked once answered */ answered?: boolean; answer?: string }
export interface VisitRec extends Entity { kind: 'visit'; date: DateKey; doctor?: string; notes: string }
export type VisitItem = QuestionRec | VisitRec;
