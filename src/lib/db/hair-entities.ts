import type { StartWhen } from '../approxDate.ts';
import type { DateKey, Entity, ProductInfo } from './entities.ts';

/* ---------- hair care ---------- */
export type HairProductType = 'shampoo' | 'conditioner' | 'mask' | 'leaveIn' | 'oil' | 'scalp' | 'heat' | 'styling' | 'dry';
/** One product on the Hair care shelf (store `hairShelf`). `paoMonths` defaults from the type; `openedOn` + `paoMonths` give the expiry. */
export interface HairProduct extends Entity {
  name: string;
  type: HairProductType;
  barcode?: string;
  /** brand, ingredient list and its source (from the catalog, a barcode lookup or a photo) */
  info?: ProductInfo;
  openedOn?: DateKey;
  startWhen?: StartWhen;
  /** period after opening, in months (absent = the type's default) */
  paoMonths?: number;
  /** the day it ran out (Potrošeno): it leaves the shelf, routine and Today from then on; kept for history and the report. Cleared when bought again. */
  ranOutAt?: DateKey;
}
export type HairKind = 'wash' | 'light';
export type HairFeel = 'great' | 'good' | 'okay' | 'low' | 'rough';
export type HairType = 'straight' | 'wavy' | 'curly' | 'coily';
/**
 * Small facts of Hair care (store `hairLog`), one record per fact so two devices never overwrite each other:
 * `settings` = wash interval, the anchor wash day, hair type, heat tools; `routine:wash` / `routine:light` = her edited routine (ids in order + removed ids);
 * `skip:<date>` = products skipped that day; `check:<date>` = the hair check-in; `steps:<date>` = steps ticked that day; `extra:<id>` = an extra routine she added.
 * Routine ticks are not here: they are calendar completions of the item `hair-care` (one source of truth with the Calendar and Today).
 */
export interface HairLogEntry extends Entity {
  kind: 'settings' | 'routine' | 'skip' | 'check' | 'steps' | 'extra' | 'scalp' | 'shedding' | 'needling' | 'massage';
  /** settings */
  every?: number;
  /** settings: 'log' = "When I wash": no planned wash days, washes are logged as they happen (default: a plan every N days) */
  washMode?: 'plan' | 'log';
  anchor?: DateKey;
  hairType?: HairType;
  heat?: boolean;
  /** settings: the last scalp answer the wash interval learned from (older answers are not counted again) */
  learnedOn?: DateKey;
  /** scalp:<date>: how the scalp felt on a day between washes */
  scalp?: 'fresh' | 'bit' | 'oily';
  /** shedding:<yyyy-mm>: the monthly shedding check */
  shed?: 'none' | 'little' | 'usual' | 'more' | 'lot';
  /** skip / check */
  date?: DateKey;
  feel?: HairFeel;
  /** routine:<wash|light> */
  when?: HairKind;
  ids?: string[];
  removed?: string[];
  skipped?: string[];
  /** routine:<wash|light>: product id -> ISO weekdays (1 = Monday) it happens on; absent = every time */
  days?: Record<string, number[]>;
  /** steps:<date>: ids of the steps ticked that day (product id, step key, or `x:<extra id>`) */
  stepsDone?: string[];
  /** steps:<date>: ids of the steps she skipped that day (finishing never ticks them) */
  stepsSkipped?: string[];
  /** steps:<date>: the names of the steps as they were that day, and what kind of day it was (wash, mask, oil) */
  labels?: Record<string, string>;
  dayKind?: 'wash' | 'light' | 'rest';
  mask?: boolean;
  oil?: boolean;
  /** extra:<id>: an extra routine she added (a scalp treatment, a weekly mask): name, ISO weekdays, shelf products */
  name?: string;
  weekdays?: number[];
  /** needling:<id>: a scalp microneedling session on `date` (kept apart from the face sessions in skinLog): needle depth in mm, home or clinic, her own gap to the next session in weeks, and the redness check by days since it */
  depth?: number;
  setting?: 'home' | 'clinic';
  weeks?: number;
  redness?: Record<string, 'none' | 'mild' | 'red' | 'veryRed'>;
}
