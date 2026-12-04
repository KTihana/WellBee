import type { Entity, Iso } from './entities.ts';

/**
 * One dated change to a "current state" record (store `changes`, append-only, never pruned). The record itself keeps only its latest
 * value; this log keeps every earlier one: a weight, a dose, a stopped medicine, a routine step, a goal target.
 * `field` is the property name; `'$deleted'` marks removal (to: true) and restore (to: false). `from` is absent for a first value.
 */
export interface ChangeRec extends Entity {
  /** store the changed record lives in, e.g. 'treatments' */
  store: string;
  /** id of the changed record */
  entityId: string;
  field: string;
  from?: unknown;
  to?: unknown;
  /** when it changed */
  at: Iso;
  /** what to call the record later (medicine name, goal title, the day of a weight): so a reader never needs the record itself */
  label?: string;
  /** local day of the change (YYYY-MM-DD), for period filters */
  day: string;
}
