import { useMemo } from 'react';
import type { DateKey } from '../../lib/db/entities.ts';
import type { GumChip, TeethLogEntry, TeethProduct, TeethSlot, TeethStep } from '../../lib/db/teeth-entities.ts';
import { useLog } from '../../lib/log';
import { onShelf } from '../../lib/products/ranOut.ts';
import { stepsOf, type GumCheck, type Replacement, type SkipRow, type Tick } from '../../lib/teeth.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow';

/** A tick record as the screens need it: the stored row plus its parsed fields. */
export interface TickRow extends Tick { id: string }

export interface Teeth {
  loading: boolean;
  today: DateKey;
  products: TeethProduct[];
  /** products that ran out: a step with nothing else to use shows them as "Ran out" */
  ranOut: TeethProduct[];
  /** every tick (newest data last in no particular order); an untick removes the record */
  ticks: TickRow[];
  /** steps she left out on purpose ("Skip today"), one row each */
  skips: SkipRow[];
  /** the step lists as she edited them (absent = the default) */
  saved: Partial<Record<TeethSlot, TeethStep[]>>;
  /** the product she chose for a step, per slot */
  chosen: Partial<Record<TeethSlot, Partial<Record<TeethStep, string>>>>;
  checks: GumCheck[];
  /** every "New one today", newest data kept as history */
  replacements: Replacement[];
  /** the day's optional gum chips */
  chipsOf: (date: DateKey) => GumChip[];
  /** the step list of a slot */
  steps: (slot: TeethSlot) => TeethStep[];
}

/** Everything Teeth & gums knows, live. */
export function useTeeth(): Teeth {
  const today = dayKeyOf(useNow());
  const shelf = useLog('teethShelf');
  const log = useLog('teethLog');
  const items = log.items;
  const products = useMemo(() => onShelf(shelf.items), [shelf.items]);
  const ranOut = useMemo(() => shelf.items.filter((p) => p.ranOutAt), [shelf.items]); // what ran out is off the shelf and the routine
  const ticks = useMemo<TickRow[]>(() => items.filter((e: TeethLogEntry) => e.kind === 'tick' && e.date && e.step && e.slot && e.at).map((e) => ({ id: e.id, date: e.date!, at: e.at!, step: e.step!, slot: e.slot!, seconds: e.seconds, bleeding: e.bleeding })), [items]);
  const skips = useMemo<SkipRow[]>(() => items.filter((e: TeethLogEntry) => e.kind === 'skipstep' && e.date && e.step && e.slot).map((e) => ({ date: e.date!, slot: e.slot!, step: e.step! })), [items]);
  const saved = useMemo(() => Object.fromEntries(items.filter((e) => e.kind === 'routine' && e.slot && e.steps).map((e) => [e.slot!, e.steps!])) as Partial<Record<TeethSlot, TeethStep[]>>, [items]);
  const chosen = useMemo(() => Object.fromEntries(items.filter((e) => e.kind === 'routine' && e.slot && e.products).map((e) => [e.slot!, e.products!])) as Teeth['chosen'], [items]);
  const checks = useMemo<GumCheck[]>(() => items.filter((e) => e.kind === 'gum' && e.date).map((e) => ({ date: e.date!, chips: e.chips ?? [] })), [items]);
  const replacements = useMemo<Replacement[]>(() => items.filter((e: TeethLogEntry) => e.kind === 'replace' && e.date && e.at && e.productId).map((e) => ({ date: e.date!, at: e.at!, productId: e.productId!, type: e.productType })), [items]);
  const chipsOf = (date: DateKey): GumChip[] => items.find((e) => e.kind === 'gum' && e.date === date)?.chips ?? [];
  const steps = (slot: TeethSlot) => stepsOf(slot, saved[slot]);
  return { loading: shelf.loading || log.loading, today, products, ranOut, ticks, skips, saved, chosen, checks, replacements, chipsOf, steps };
}
