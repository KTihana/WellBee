import { useCallback, useEffect, useMemo, useState } from 'react';
import { applyDay, hasDayEdits, type DayOverride } from '../../lib/skin/dayEdit.ts';
import type { CalendarItem, DateKey, SkinFeel, SkinNight, SkinProduct } from '../../lib/db/entities.ts';
import { logService, onLogChange, useLog } from '../../lib/log';
import { phaseOn } from '../../lib/cycle.ts';
import { addDays } from '../../lib/recurrence.ts';
import { findClashes, type Clash } from '../../lib/skin/clash.ts';
import { skinDna, type SkinDna } from '../../lib/skin/dna.ts';
import { offToday } from '../../lib/careDays.ts';
import { inDowntime, treatmentsOf, type TreatmentEntry } from '../../lib/skin/treatments.ts';
import { onShelf } from '../../lib/products/ranOut.ts';
import { isTreatMask, maskUsesOf, type MaskUse } from '../../lib/skin/masks.ts';
import { NIGHT_TYPE, TYPE_INFO, nightOfType } from '../../lib/skin/catalog.ts';
import { isTesting, patchState } from '../../lib/skin/patch.ts';
import { azelaicTonight, forLevel, levelFrom, type SkinLevel } from '../../lib/skin/level.ts';
import { weekdayOf } from '../../lib/careDays.ts';
import { haveFrom, planNights, type ActiveNight, type PlannedNight } from '../../lib/skin/plan.ts';
import { isCoolingDown } from '../../lib/products/frequency.ts';
import { buildRoutine, isDowntimeBlocked, type RoutineStep, type When } from '../../lib/skin/routine.ts';
import type { SavedRoutine } from '../../lib/skin/suggest.ts';
import { useSettings } from '../../store/settings';
import { useCycle } from '../cycle/store.ts';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { useProfile } from '../setup/profileStore.ts';
import { slowStartFor } from '../../lib/skin/ready.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useNow } from '../today/useNow';
import { ITEM_ID } from './actions.ts';

/** Days of done ticks for both routines in a range (completions of the items `skin-am` / `skin-pm`). Live. */
export function useTicks(from: DateKey, to: DateKey): { am: Set<DateKey>; pm: Set<DateKey> } {
  const [ticks, setTicks] = useState<{ am: Set<DateKey>; pm: Set<DateKey> }>({ am: new Set(), pm: new Set() });
  const load = useCallback(async () => {
    try {
      const rows = await logService('calendarCompletions').repo.byDateRange(from, to);
      const pick = (id: string) => new Set(rows.filter((r) => !r.deletedAt && r.itemId === id && r.status === 'done').map((r) => r.date));
      setTicks({ am: pick(ITEM_ID.am), pm: pick(ITEM_ID.pm) });
    } catch { /* locked: nothing ticked */ }
  }, [from, to]);
  useEffect(() => { void load(); return onLogChange((s) => { if (s === 'calendarCompletions') void load(); }); }, [load]);
  return ticks;
}

/** The two routine calendar items (absent until the routine is first ticked or put on the calendar). */
export function useRoutineItems(): { am?: CalendarItem; pm?: CalendarItem } {
  const items = useLog('calendarItems').items;
  return useMemo(() => ({ am: items.find((i) => i.id === ITEM_ID.am), pm: items.find((i) => i.id === ITEM_ID.pm) }), [items]);
}

/** An extra routine: name, the ISO weekdays it happens on, the part of the day, the shelf products it uses. */
export interface SkinExtra { id: string; name: string; weekdays: number[]; when: When; ids: string[] }

export interface Skin {
  loading: boolean;
  today: DateKey;
  /** the routine shelf: every skin product except the face masks (masks are treats and live in `masks`) */
  products: SkinProduct[];
  /** face masks (type mask, or an older product named mask): never part of the routine */
  masks: SkinProduct[];
  /** all products currently on the shelf (including masks and add-ons) and any skincare items in inventory */
  allProducts: SkinProduct[];
  /** every use of a mask, newest first */
  maskUses: MaskUse[];
  /** the shelf without products still in their 3-day patch test, and without the body / lips / hands add-ons (they stay out of the face routine) */
  routineProducts: SkinProduct[];
  /** routine products that ran out: their step stays (as "Ran out") until she removes it or buys a new one */
  ranOut: SkinProduct[];
  /** body lotion, lip balm, hand cream: they follow the face steps */
  addOns: SkinProduct[];
  treatments: TreatmentEntry[];
  /** today is inside a treatment's pause (actives wait) */
  settling: boolean;
  dna: SkinDna;
  pregnancy: 'off' | 'trying' | 'pregnant';
  /** skin tolerance level (standard unless she chose another) */
  level: SkinLevel;
  /** azelaic she put on that evening herself (Experienced): it stays beside the night's active */
  alsoPm: (date: DateKey) => Set<string>;
  /** the next 7 nights, starting today (swaps applied) */
  plan: PlannedNight[];
  tonight: PlannedNight;
  clashes: Clash[];
  swaps: Record<DateKey, SkinNight>;
  feels: Record<DateKey, SkinFeel>;
  /** extra routines she added (a weekly mask, body care) */
  extras: SkinExtra[];
  /** steps ticked, by `<date>:<am|pm>` */
  stepTicks: Record<string, string[]>;
  /** `<date>:<when>` -> ids of the steps she skipped (finishing the routine never ticks them) */
  stepSkips: Record<string, string[]>;
  /** body / lips / hands ticked, by date (product ids) */
  addonTicks: Record<DateKey, string[]>;
  /** minutes of guided massage finished, by date */
  massages: Record<DateKey, number>;
  /** her edited routines (absent = the suggestion) */
  saved: { am?: SavedRoutine; pm?: SavedRoutine };
  /** product ids skipped by day */
  skips: Record<DateKey, string[]>;
  /** the steps of a routine; `date` applies that day's skips */
  /** her edits for single days (added products and order); skipped steps and swapped nights are `skips` and `swaps` */
  dayOv: Record<DateKey, DayOverride>;
  /** every date that has an edit of its own */
  edited: ReadonlySet<DateKey>;
  steps: (when: When, lazy?: boolean, night?: SkinNight, date?: DateKey, keepSkipped?: boolean) => RoutineStep[];
  /** the plan for any run of days (swaps, period, pregnancy and DNA applied) */
  nights: (start: DateKey, days: number) => PlannedNight[];
}

/** Everything Skincare knows: the shelf, the computed 7-night plan (cycle, pregnancy, DNA and swaps applied), clashes. */
export function useSkin(): Skin {
  const today = dayKeyOf(useNow());
  const shelf = useLog('skinShelf');
  const log = useLog('skinLog');
  const level = levelFrom(log.items);
  const pregnancy = useSettings((s) => s.pregnancy);
  const cycle = useCycle();
  const profile = useDnaTargetProfile();
  const dna = useMemo(() => skinDna(profile), [profile]);
  const skinType = useProfile((s) => s.profile?.skinType);
  const slowStart = slowStartFor(dna.slowStart, skinType) || level === 'gentle'; // sensitive skin starts slowly, like the DNA slow start
  const swaps = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'swap' && e.night).map((e) => [e.date!, e.night!])) as Record<DateKey, SkinNight>, [log.items]);
  const feels = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'check' && e.feel).map((e) => [e.date!, e.feel!])) as Record<DateKey, SkinFeel>, [log.items]);
  const saved = useMemo(() => {
    const pick = (w: When) => { const r = log.items.find((e) => e.kind === 'routine' && e.when === w); return r ? { ids: r.ids ?? [], removed: r.removed ?? [], ...(r.days ? { days: r.days } : {}) } : undefined; };
    return { am: pick('am'), pm: pick('pm') };
  }, [log.items]);
  const dayOv = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'day' && e.date).map((e) => [e.date!, { added: { am: e.dayAdd?.am ?? [], pm: e.dayAdd?.pm ?? [] }, order: { ...(e.dayOrder?.am ? { am: e.dayOrder.am } : {}), ...(e.dayOrder?.pm ? { pm: e.dayOrder.pm } : {}) } } as DayOverride])) as Record<DateKey, DayOverride>, [log.items]);
  const skips = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'skip' && e.skipped?.length).map((e) => [e.date!, e.skipped!])) as Record<DateKey, string[]>, [log.items]);
  const inv = useLog('inventory');
  const have = useMemo(() => onShelf(shelf.items), [shelf.items]); // what ran out is off the shelf, the routine and Today
  const products = useMemo(() => have.filter((p) => !isTreatMask(p)), [have]);
  const masks = useMemo(() => have.filter(isTreatMask), [have]);
  const allProducts = useMemo(() => {
    const list: SkinProduct[] = [...have];
    const names = new Set(list.map((p) => p.name.toLowerCase()));
    for (const item of inv.items) {
      if (item.kind === 'skincare' && !names.has(item.name.toLowerCase())) {
        list.push({
          id: item.id,
          name: item.name,
          brand: item.brand,
          type: 'other',
          createdAt: item.createdAt,
          updatedAt: item.updatedAt,
        } as SkinProduct);
      }
    }
    return list;
  }, [have, inv.items]);
  const used = useMemo(() => shelf.items.filter((p) => p.ranOutAt && !p.area && !isTreatMask(p)), [shelf.items]); // routine products that ran out: their step stays as "Ran out"
  const maskUses = useMemo(() => maskUsesOf(log.items), [log.items]);
  const routineProducts = useMemo(() => {
    const base = forLevel(products.filter((p) => !p.area && !isTesting(p, today)), level);
    const savedIds = new Set([...(saved.am?.ids ?? []), ...(saved.pm?.ids ?? [])]);
    const extra = allProducts.filter((p) => savedIds.has(p.id) && !base.some((b) => b.id === p.id));
    return [...base, ...extra];
  }, [products, allProducts, today, level, saved.am?.ids, saved.pm?.ids]); // Experienced reads azelaic as a morning step
  const addOns = useMemo(() => products.filter((p) => !!p.area), [products]);
  const treatments = useMemo(() => treatmentsOf(log.items), [log.items]);
  const settling = useMemo(() => inDowntime(treatments, today), [treatments, today]);
  const extras = useMemo<SkinExtra[]>(() => log.items.filter((e) => e.kind === 'extra' && !!e.name).map((e) => ({ id: e.id, name: e.name!, weekdays: e.weekdays ?? [], when: e.when ?? 'pm', ids: e.ids ?? [] })).sort((a, b) => a.name.localeCompare(b.name)), [log.items]);
  const stepTicks = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'steps' && e.date && e.when).map((e) => [`${e.date}:${e.when}`, e.stepsDone ?? []])) as Record<string, string[]>, [log.items]);
  const stepSkips = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'steps' && e.date && e.when && e.stepsSkipped?.length).map((e) => [`${e.date}:${e.when}`, e.stepsSkipped!])) as Record<string, string[]>, [log.items]);
  const addonTicks = useMemo(() => Object.fromEntries(log.items.filter((e) => e.kind === 'steps' && e.date && !e.when).map((e) => [e.date!, e.stepsDone ?? []])) as Record<DateKey, string[]>, [log.items]);
  const massages = useMemo(() => { const m: Record<DateKey, number> = {}; for (const e of log.items) if (e.kind === 'massage' && e.date) m[e.date] = (m[e.date] ?? 0) + (e.minutes ?? 0); return m; }, [log.items]);
  /** actives she gave her own days: they replace the automatic spacing for that active */
  const custom = useMemo(() => {
    const out: Partial<Record<ActiveNight, number[]>> = {};
    const mine = saved.pm?.days;
    if (mine) for (const p of routineProducts) { const k = nightOfType(p.type); if (k && mine[p.id]?.length && !out[k]) out[k] = mine[p.id]; }
    return out;
  }, [saved.pm, routineProducts]);
  const slowKinds = useMemo(() => {
    const k: Partial<Record<'R' | 'A' | 'G', boolean>> = {};
    for (const p of products) if (patchState(p, today).state === 'buildup') { const n = TYPE_INFO[p.type].night; if (n) k[n] = true; }
    return k;
  }, [products, today]);
  const nights = useCallback((start: DateKey, days: number) => planNights({
    start, days, have: haveFrom(routineProducts), pregnancy, level, slowStart, slowKinds, swaps, custom, pause: (d) => inDowntime(treatments, d),
    gentle: (d) => cycle.loaded && !cycle.paused && phaseOn(cycle.model, d)?.phase === 'menstrual',
  }), [routineProducts, pregnancy, level, slowStart, treatments, slowKinds, swaps, custom, cycle.loaded, cycle.paused, cycle.model]);
  const plan = useMemo(() => nights(today, 7), [nights, today]);
  const tonight = plan[0];
  const clashes = useMemo(() => findClashes(routineProducts, pregnancy), [routineProducts, pregnancy]);
  const alsoPm = useCallback((date: DateKey) => azelaicTonight(level, saved.pm?.days, routineProducts, weekdayOf(date)), [level, saved.pm, routineProducts]);
  const steps = useCallback((when: When, lazy = false, night: SkinNight = tonight.night, date?: DateKey, keepSkipped = false) => {
    const targetDate = date ?? today;
    const downtime = inDowntime(treatments, targetDate);
    // skipped that day, or left out by the step's own days (actives follow the plan instead)
    const off = date ? offToday(saved[when]?.days, date, (id) => { const p = routineProducts.find((x) => x.id === id); return !!p && !!nightOfType(p.type) && !(level === 'experienced' && p.type === 'azelaic'); }) : new Set<string>(); // Experienced azelaic follows its own days (morning every day, an evening she set)
    if (!keepSkipped) {
      for (const id of date ? skips[date] ?? [] : []) off.add(id);
      for (const p of routineProducts) {
        if (isCoolingDown(p, stepTicks, targetDate)) off.add(p.id);
      }
    }
    const built = buildRoutine({ when, night, products: routineProducts, ranOut: used, addOns, buffer: dna.buffer, lazy, saved: saved[when], skipped: off.size ? off : undefined, also: when === 'pm' && date && !downtime ? alsoPm(date) : undefined, downtime });
    const applied = date && !lazy ? applyDay(built, dayOv[date], routineProducts, when).filter((s) => keepSkipped || !s.product || !(skips[date] ?? []).includes(s.product.id)) : built; // her edits for just that day
    return downtime ? applied.filter((s) => !isDowntimeBlocked(s.product)) : applied;
  }, [routineProducts, used, addOns, dna.buffer, tonight.night, saved, skips, dayOv, level, alsoPm, treatments, today, stepTicks]);
  /** days with an edit of their own (a day record, a skipped step or a swapped night): marked in the month */
  const edited = useMemo(() => new Set<DateKey>([...Object.keys(dayOv).filter((d) => hasDayEdits(dayOv[d])), ...Object.keys(skips), ...Object.keys(swaps)]), [dayOv, skips, swaps]);
  return { loading: shelf.loading, today, products, allProducts, masks, maskUses, routineProducts, ranOut: used, addOns, treatments, settling, dna, pregnancy, level, alsoPm, plan, tonight, clashes, swaps, feels, extras, stepTicks, stepSkips, addonTicks, massages, saved, skips, dayOv, edited, steps, nights };
}

export { addDays };
