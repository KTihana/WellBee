import { useCallback, useEffect, useMemo, useState } from 'react';
import { isCoolingDown } from '../../lib/products/frequency.ts';
import { onShelf } from '../../lib/products/ranOut.ts';
import type { CalendarItem, DateKey } from '../../lib/db/entities.ts';
import type { HairFeel, HairLogEntry, HairProduct, HairType } from '../../lib/db/hair-entities.ts';
import { logService, onLogChange, useLog } from '../../lib/log';
import { planDays, everyOf, type PlannedDay } from '../../lib/hair/schedule.ts';
import { buildRoutine, heatWarning, maskIsConditioner, usesHeat, type RoutineStep } from '../../lib/hair/routine.ts';
import type { SavedRoutine } from '../../lib/hair/suggest.ts';
import { learnEvery, type Scalp, type Shed } from '../../lib/hair/learn.ts';
import { offToday } from '../../lib/careDays.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow';
import { ensureAnchor, ITEM_ID, SETTINGS_ID } from './actions.ts';

/** Days with the routine ticked in a range (completions of the item `hair-care`). Live. */
export function useTicks(from: DateKey, to: DateKey): Set<DateKey> {
  const [ticks, setTicks] = useState<Set<DateKey>>(new Set());
  const load = useCallback(async () => {
    try {
      const rows = await logService('calendarCompletions').repo.byDateRange(from, to);
      setTicks(new Set(rows.filter((r) => !r.deletedAt && r.itemId === ITEM_ID && r.status === 'done').map((r) => r.date)));
    } catch { /* locked: nothing ticked */ }
  }, [from, to]);
  useEffect(() => { void load(); return onLogChange((s) => { if (s === 'calendarCompletions') void load(); }); }, [load]);
  return ticks;
}

/** The routine's calendar item (absent until the routine is first ticked or put on the calendar). */
export function useRoutineItem(): CalendarItem | undefined {
  const items = useLog('calendarItems').items;
  return useMemo(() => items.find((i) => i.id === ITEM_ID), [items]);
}

/** An extra routine: name, the ISO weekdays it happens on, the shelf products it uses. */
export interface HairExtra { id: string; name: string; weekdays: number[]; ids: string[] }

export interface Hair {
  loading: boolean;
  today: DateKey;
  products: HairProduct[];
  /** all haircare products across shelf and inventory */
  allProducts: HairProduct[];
  /** products that ran out: their step stays (as "Ran out") until she removes it or buys a new one */
  ranOut: HairProduct[];
  every: number;
  /** "When I wash": no plan, washes are logged as they happen */
  free: boolean;
  /** dates with a logged wash (newest first) */
  washes: DateKey[];
  /** the rhythm her scalp answers point to, when it differs from hers (shown as a quiet "Use this"; never applied by itself) */
  suggestEvery: number | null;
  hairType?: HairType;
  /** she uses heat tools (her switch, else whether a heat protectant is on the shelf) */
  heat: boolean;
  /** heat tools on and no protectant on the shelf */
  heatWarn: boolean;
  feels: Record<DateKey, HairFeel>;
  saved: { wash?: SavedRoutine; light?: SavedRoutine };
  skips: Record<DateKey, string[]>;
  /** extra routines she added (a scalp treatment, a weekly mask) */
  extras: HairExtra[];
  /** steps ticked, by date */
  stepTicks: Record<DateKey, string[]>;
  /** ids of the steps she skipped by day (finishing the routine never ticks them) */
  stepSkips: Record<DateKey, string[]>;
  /** what each ticked day was (wash, mask, oil), as it was that day */
  /** how the scalp felt, by date, and the monthly shedding checks by yyyy-mm */
  scalps: Record<DateKey, Scalp>;
  massages: Record<DateKey, boolean>;
  sheds: Record<string, Shed>;
  daySnaps: Record<DateKey, { kind: 'wash' | 'light' | 'rest'; mask: boolean; oil: boolean }>;
  /** the plan for any run of days */
  days: (start: DateKey, n: number) => PlannedDay[];
  /** the steps of one day (that day's skips applied, unless `keepSkipped`: the day sheet shows them struck) */
  steps: (day: PlannedDay, lazy?: boolean, keepSkipped?: boolean) => RoutineStep[];
  /** today's planned day */
  now: PlannedDay;
}

/** Everything Hair care knows: the shelf, her settings, the computed plan and the steps of any day. */
export function useHair(): Hair {
  const today = dayKeyOf(useNow());
  const shelf = useLog('hairShelf');
  const log = useLog('hairLog');
  const inv = useLog('inventory');
  const products = useMemo(() => onShelf(shelf.items), [shelf.items]);
  const allProducts = useMemo(() => {
    const list: HairProduct[] = [...products];
    const names = new Set(list.map((p) => p.name.toLowerCase()));
    for (const item of inv.items) {
      if (((item.kind as string) === 'haircare' || (item.kind as string) === 'hair') && !names.has(item.name.toLowerCase())) {
        list.push({
          id: item.id,
          name: item.name,
          type: 'scalp',
          info: item.brand ? { brand: item.brand } : undefined,
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        } as HairProduct);
      }
    }
    return list;
  }, [products, inv.items]);
  const used = useMemo(() => shelf.items.filter((p) => p.ranOutAt), [shelf.items]); // what ran out is off the shelf and the routine
  const settings = useMemo(() => log.items.find((e) => e.id === SETTINGS_ID), [log.items]);
  const every = everyOf(settings);
  const free = settings?.washMode !== 'plan';
  const calItems = useLog('calendarItems').items;
  const washes = useMemo(() => calItems.filter((i) => i.id.startsWith('hairwash:') && !i.deletedAt && i.recurrence.kind === 'once').map((i) => (i.recurrence as { startDate: DateKey }).startDate).sort().reverse(), [calItems]);
  const anchor = settings?.anchor ?? today;
  useEffect(() => { if (!log.loading && !settings?.anchor) void ensureAnchor(today); }, [log.loading, settings?.anchor, today]);
  const heat = usesHeat(settings, products);
  const feels = useMemo(() => Object.fromEntries(log.items.filter((e: HairLogEntry) => e.kind === 'check' && e.feel).map((e) => [e.date!, e.feel!])) as Record<DateKey, HairFeel>, [log.items]);
  const saved = useMemo(() => {
    const pick = (k: 'wash' | 'light') => { const r = log.items.find((e) => e.kind === 'routine' && e.when === k); return r ? { ids: r.ids ?? [], removed: r.removed ?? [], ...(r.days ? { days: r.days } : {}) } : undefined; };
    return { wash: pick('wash'), light: pick('light') };
  }, [log.items]);
  const skips = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'skip' && e.skipped?.length).map((e) => [e.date!, e.skipped!])) as Record<DateKey, string[]>, [log.items]);
  const extras = useMemo<HairExtra[]>(() => log.items.filter((e) => e.kind === 'extra' && !!e.name).map((e) => ({ id: e.id, name: e.name!, weekdays: e.weekdays ?? [], ids: e.ids ?? [] })).sort((a, b) => a.name.localeCompare(b.name)), [log.items]);
  const stepSkips = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'steps' && e.date && e.stepsSkipped?.length).map((e) => [e.date!, e.stepsSkipped!])) as Record<DateKey, string[]>, [log.items]);
  const stepTicks = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'steps' && e.date).map((e) => [e.date!, e.stepsDone ?? []])) as Record<DateKey, string[]>, [log.items]);
  const daySnaps = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'steps' && e.date && e.dayKind).map((e) => [e.date!, { kind: e.dayKind!, mask: !!e.mask, oil: !!e.oil }])) as Record<DateKey, { kind: 'wash' | 'light' | 'rest'; mask: boolean; oil: boolean }>, [log.items]);
  const scalps = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'scalp' && e.date && e.scalp).map((e) => [e.date!, e.scalp!])) as Record<DateKey, Scalp>, [log.items]);
  const massages = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'massage' && e.date).map((e) => [e.date!, true])) as Record<DateKey, boolean>, [log.items]);
  const sheds = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'shedding' && e.date && e.shed).map((e) => [e.date!.slice(0, 7), e.shed!])) as Record<string, Shed>, [log.items]);
  const have = useMemo(() => ({ mask: products.some((p) => p.type === 'mask') && !maskIsConditioner(products, saved.wash) /* a mask that is the conditioner is not a second weekly mask */, oil: products.some((p) => p.type === 'oil'), light: products.some((p) => p.type === 'leaveIn' || p.type === 'scalp' || p.type === 'dry') }), [products]);
  const days = useCallback((start: DateKey, n: number) => planDays({ start, days: n, anchor, every, free, have }), [anchor, every, free, have]);
  const suggestEvery = useMemo(() => {
    if (free) return null;
    const since = settings?.learnedOn ?? '';
    const feelsNew = log.items.filter((e) => e.kind === 'scalp' && e.date && e.scalp && e.date > since).sort((a, b) => (a.date! < b.date! ? 1 : -1)).map((e) => e.scalp!);
    const next = learnEvery(every, feelsNew);
    return next === every ? null : next;
  }, [log.items, settings?.learnedOn, every, free]);
  const steps = useCallback((d: PlannedDay, lazy = false, keepSkipped = false) => {
    // left out by the step's own days, and (unless the day sheet shows them struck) skipped that day
    const off = offToday(d.kind === 'wash' ? saved.wash?.days : saved.light?.days, d.date);
    if (!keepSkipped) {
      for (const id of skips[d.date] ?? []) off.add(id);
      for (const p of products) {
        if (isCoolingDown(p, stepTicks, d.date)) off.add(p.id);
      }
    }
    return buildRoutine({ kind: d.kind, mask: d.mask, oil: d.oil, products, ranOut: used, heat, lazy, saved, skipped: off.size ? off : undefined });
  }, [products, used, heat, saved, skips, stepTicks]);
  const now = useMemo(() => days(today, 1)[0], [days, today]);
  return { loading: shelf.loading || log.loading, today, products, allProducts, ranOut: used, every, free, washes, suggestEvery, hairType: settings?.hairType, heat, heatWarn: heatWarning(heat, products), feels, saved, skips, extras, stepTicks, stepSkips, scalps, massages, sheds, daySnaps, days, steps, now };
}
