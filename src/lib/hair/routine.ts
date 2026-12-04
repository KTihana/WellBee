import type { HairKind, HairProduct, HairProductType } from '../db/hair-entities.ts';
import type { DayKind } from './schedule.ts';
import { waitOf, slotOf } from './howTo.ts';
import { basicGone, effective, type SavedRoutine } from './suggest.ts';

export type StepKey = 'oil' | 'shampoo' | 'conditioner' | 'mask' | 'scalp' | 'massage' | 'leaveIn' | 'heat' | 'heatTool' | 'styling' | 'protect' | 'dry';
export interface RoutineStep {
  key: StepKey;
  /** the product behind the step (none = a plain step, e.g. "Shampoo" without a shampoo on the shelf, or the scalp massage) */
  product?: HairProduct;
  /** leave it on (seconds) */
  waitSec?: number;
}
const KEY: Record<HairProductType, StepKey> = { oil: 'oil', shampoo: 'shampoo', conditioner: 'conditioner', mask: 'mask', scalp: 'scalp', leaveIn: 'leaveIn', heat: 'heat', styling: 'styling', dry: 'dry' };
const STEP_MIN: Record<StepKey, number> = { oil: 1, shampoo: 3, conditioner: 2, mask: 1, scalp: 1, massage: 2, leaveIn: 1, heat: 1, heatTool: 10, styling: 1, protect: 3, dry: 1 };

export interface RoutineOpts {
  kind: DayKind; mask: boolean; oil: boolean; products: readonly HairProduct[];
  /** she uses heat tools: the heat protectant and a styling step with the tool are in the wash routine */
  heat: boolean;
  lazy?: boolean;
  /** her edited routines (absent = the suggestion, with plain steps for a missing shampoo / conditioner) */
  saved?: { wash?: SavedRoutine; light?: SavedRoutine };
  /** product ids skipped for this day */
  skipped?: ReadonlySet<string>;
  /** products that ran out: a step whose product ran out takes another of its type, else stays as a "Ran out" step */
  ranOut?: readonly HairProduct[];
}

/** Wash steps by day: mask only on mask days (in place of the conditioner), pre-wash oil only on oil days, heat protectant only when she uses heat. */
/**
 * A hair mask that IS her conditioner: she has a mask and no conditioner on the shelf, or she put the mask in her own wash list. Then the mask is the conditioning step of
 * every wash (no separate weekly mask suggestion; the plan does not make "mask days" for it).
 */
export function maskIsConditioner(products: readonly Pick<HairProduct, 'type' | 'id'>[], saved?: SavedRoutine | null): boolean {
  const hasMask = products.some((p) => p.type === 'mask');
  if (!hasMask) return false;
  if (saved) return saved.ids.some((id) => products.find((p) => p.id === id)?.type === 'mask') && !saved.ids.some((id) => products.find((p) => p.id === id)?.type === 'conditioner');
  return !products.some((p) => p.type === 'conditioner');
}
function washList(o: RoutineOpts): HairProduct[] {
  let list = effective(o.products, 'wash', o.saved?.wash, o.ranOut);
  const mask = o.mask || maskIsConditioner(o.products, o.saved?.wash);
  const explicitlySaved = new Set(o.saved?.wash?.ids ?? []);
  list = list.filter((p) => explicitlySaved.has(p.id) || ((p.type !== 'mask' || mask) && (p.type !== 'oil' || o.oil) && (p.type !== 'heat' || o.heat)));
  if (mask && list.some((p) => p.type === 'mask')) list = list.filter((p) => p.type !== 'conditioner' || explicitlySaved.has(p.id));
  return list;
}

/**
 * The steps of one day, in order of use. Wash day: [pre-wash oil], shampoo, conditioner (mask in its place on a mask day), scalp serum, leave-in, heat protectant,
 * heat styling, styling. The suggestion adds a plain Shampoo / Conditioner step when the shelf has none; an edited routine shows exactly her list.
 * Light day: scalp massage, her light products, protective style. Rest day: just the optional scalp massage. The Lazy version is two steps.
 */
export function buildRoutine(o: RoutineOpts): RoutineStep[] {
  const steps: RoutineStep[] = [];
  if (o.kind === 'wash') {
    const list = washList(o);
    for (const p of list) steps.push({ key: KEY[p.type], product: p, ...(waitOf(KEY[p.type], p) ? { waitSec: waitOf(KEY[p.type], p) } : {}) });
    {
      if (!steps.some((s) => s.key === 'shampoo') && !basicGone('shampoo', o.saved?.wash, o.products)) { const i = steps.findIndex((s) => slotOf(s.key, s.product) > slotOf('shampoo')); steps.splice(i < 0 ? steps.length : i, 0, { key: 'shampoo' }); }
      if (!steps.some((s) => s.key === 'conditioner' || s.key === 'mask') && !basicGone('conditioner', o.saved?.wash, o.products)) { const i = steps.findIndex((s) => slotOf(s.key, s.product) > slotOf('conditioner')); steps.splice(i < 0 ? steps.length : i, 0, { key: 'conditioner' }); }
    }
    if (o.heat && !stepGone('heatTool', o.saved?.wash)) { const i = steps.findIndex((s) => s.key === 'styling'); steps.splice(i < 0 ? steps.length : i, 0, { key: 'heatTool' }); }
  } else {
    const list = effective(o.products, 'light', o.saved?.light, o.ranOut);
    if (!stepGone('massage', o.saved?.light)) steps.push({ key: 'massage' });
    for (const p of list) steps.push({ key: KEY[p.type], product: p });
    if (o.kind === 'light' && !stepGone('protect', o.saved?.light)) steps.push({ key: 'protect' });
    else steps.splice(1);
  }
  const shown = steps.filter((s) => !(s.product && o.skipped?.has(s.product.id)));
  if (o.lazy) {
    if (o.kind === 'wash') {
      const a = shown.find((s) => s.key === 'shampoo'); const b = shown.find((s) => s.key === 'mask' || s.key === 'conditioner');
      return [a, b].filter((s): s is RoutineStep => !!s);
    }
    return shown.filter((s) => s.key !== 'protect').slice(0, 2);
  }
  return shown;
}

/** A built-in plain step (scalp massage, protective style, the heat styling step) she took out of this routine stays out (`basic:<key>` in its removed list, same as the basics). */
const stepGone = (key: StepKey, saved?: SavedRoutine | null): boolean => !!saved?.removed.includes(`basic:${key}`);

/** About how long the routine takes, in whole minutes (the leave-on waits count). */
export const routineMinutes = (steps: readonly RoutineStep[]): number => steps.reduce((n, s) => n + STEP_MIN[s.key] + Math.round((s.waitSec ?? 0) / 60), 0);

/** The quiet heat note: she uses heat tools and has no heat protectant on the shelf. */
export const heatWarning = (heat: boolean, products: readonly Pick<HairProduct, 'type'>[]): boolean => heat && !products.some((p) => p.type === 'heat');
export const usesHeat = (s: { heat?: boolean } | undefined, products: readonly Pick<HairProduct, 'type'>[]): boolean => s?.heat ?? products.some((p) => p.type === 'heat');
export type { HairKind };
