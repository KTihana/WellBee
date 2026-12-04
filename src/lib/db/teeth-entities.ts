import type { StartWhen } from '../approxDate.ts';
import type { DateKey, Entity, ProductInfo } from './entities.ts';

/* ---------- teeth & gums ---------- */
export type TeethProductType = 'toothpaste' | 'brush' | 'interdental' | 'floss' | 'mouthwash' | 'scraper';
/** One product on the Teeth shelf (store `teethShelf`). For a brush, `openedOn` is the day the brush or head was new (a replacement is due after 3 months). */
export interface TeethProduct extends Entity {
  name: string;
  type: TeethProductType;
  barcode?: string;
  info?: ProductInfo;
  openedOn?: DateKey;
  /** when she started with it, if not an exact day (month, year, for years); only an exact `openedOn` drives the replacement reminder */
  startWhen?: StartWhen;
  /** the day it ran out (Potrošeno): it leaves the shelf, routine and Today from then on; kept for history and the report. Cleared when bought again. */
  ranOutAt?: DateKey;
}
export type TeethStep = 'brush' | 'interdental' | 'tongue' | 'mouthwash' | 'salt';
export type TeethSlot = 'am' | 'mid' | 'pm';
export type Bleeding = 'none' | 'little' | 'lot';
export type GumChip = 'swollen' | 'tender' | 'taste' | 'sensitive';
/**
 * Small facts of Teeth & gums (store `teethLog`), one record per fact so two devices never overwrite each other and history is never lost:
 * `tick:<id>` = ONE tick of one step with its time (an untick removes that record softly), `routine:<slot>` = her edited step list,
 * `skipstep:<date>:<slot>:<step>` = she left that step out today on purpose (not a miss: it leaves the day and the report's days), `replace:<time>` = a product was replaced ("New one today"), `gum:<date>` = the optional evening gum chips (swollen, tender, bad taste or breath, sensitive). Dentist visits are not stored here: Health > Check-ups (the dentist entry) is the one source.
 */
export interface TeethLogEntry extends Entity {
  kind: 'tick' | 'routine' | 'gum' | 'replace' | 'skipstep';
  /** tick, gum */
  date?: DateKey;
  /** tick: ISO time of the tap */
  at?: string;
  step?: TeethStep;
  slot?: TeethSlot;
  /** tick (brush): seconds brushed when the timer ran to the end */
  seconds?: number;
  /** routine:<slot>: the step ids in order, and the product chosen for a step */
  steps?: TeethStep[];
  products?: Partial<Record<TeethStep, string>>;
  /** gum:<date> */
  /** replace: "New one today" for a shelf product (brush, head, interdental brushes, floss, mouthwash, toothpaste, scraper); one row per time, kept as history */
  productId?: string;
  productType?: TeethProductType;
  /** replace: the product's name as it was then */
  name?: string;
  /** tick (brush, interdental): how much the gums bled at that step. Absent = unknown, never "none". */
  bleeding?: Bleeding;
  chips?: GumChip[];
}
