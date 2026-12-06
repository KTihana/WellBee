import type { SkinNight, SkinProduct, SkinProductType, SkinArea } from '../db/entities.ts';
import { basicGone, effective, forNight, type SavedRoutine, type When } from './suggest.ts';
export type { When };
export type StepKey = 'cleanse' | 'toner' | 'buffer' | 'active' | 'vitc' | 'niacinamide' | 'other' | 'oil' | 'moisturise' | 'spf' | 'makeup' | SkinArea;
export interface RoutineStep {
  key: StepKey;
  /** the product behind the step (none = a plain step, e.g. "Cleanse" without a cleanser on the shelf) */
  product?: SkinProduct;
  type: SkinProductType;
  /** let skin dry (seconds) */
  waitSec?: number;
  /** body / lips / hands: after the face steps, never in the Lazy version */
  addon?: boolean;
}
export const DRY_WAIT_SEC = 300;
const STEP_MIN: Record<StepKey, number> = { cleanse: 2, toner: 1, buffer: 1, active: 1, vitc: 1, niacinamide: 1, other: 1, oil: 1, moisturise: 1, spf: 1, makeup: 2, body: 1, lips: 1, hands: 1 };
const KEY: Record<SkinProductType, StepKey> = { cleanser: 'cleanse', toner: 'toner', retinoid: 'active', aha: 'active', scrub: 'active', azelaic: 'active', vitc: 'vitc', niacinamide: 'niacinamide', other: 'other', oil: 'oil', moisturiser: 'moisturise', spf: 'spf', makeup: 'makeup', mask: 'other' };

/** The routine step a shelf product makes (used when a product is added to just one day). */
export const stepFor = (p: SkinProduct): RoutineStep => ({ key: KEY[p.type], type: p.type, product: p });

export interface RoutineOpts {
  when: When; night: SkinNight; products: readonly SkinProduct[]; /** DNA: a buffer step before actives */ buffer?: boolean; lazy?: boolean;
  /** her edited routine (absent = the suggestion, with plain steps for a missing cleanser / moisturiser / SPF) */
  saved?: SavedRoutine | null;
  /** product ids skipped for this day */
  skipped?: ReadonlySet<string>;
  /** body / lips / hands products she added: they follow the face steps (the evening has the body lotion, both have lips and hands) */
  addOns?: readonly SkinProduct[];
  /** products that ran out: a step whose product ran out takes another of its role, else stays as a "Ran out" step */
  ranOut?: readonly SkinProduct[];
  /** ids kept beside the night's one active (azelaic she put on this evening, Experienced) */
  also?: ReadonlySet<string>;
  /** true during post-treatment downtime (microneedling / peel / laser): strip ALL irritating actives (retinoid, azelaic, AHA/BHA, scrub, vitamin C) in both AM & PM */
  downtime?: boolean;
}

const DOWNTIME_BLOCKED_TYPES = new Set<SkinProductType>(['retinoid', 'aha', 'scrub', 'azelaic', 'vitc']);
const DOWNTIME_BLOCKED_RE = /retinol|retinoid|retinal|tretinoin|adapalene|azelaic|azelainsk|glycolic|glikoln|salicylic|saliciln|bha\b|\baha\b|lactic|mliječn|mandelic|vitamin\s*c|ascorb|benzoyl|scrub|piling|peel|exfoliat/i;
export const isDowntimeBlocked = (p?: Pick<SkinProduct, 'type' | 'name'>): boolean =>
  !!p && (DOWNTIME_BLOCKED_TYPES.has(p.type) || DOWNTIME_BLOCKED_RE.test(p.name));

/**
 * The steps of one routine, in layering order: her routine (or the suggestion from the shelf) for the morning / evening, with only the night's own
 * retinoid or acid. A missing cleanser, moisturiser or SPF shows as a plain step, unless she took that basic out (it stays out).
 * Retinol and glycolic nights wait for dry skin and get the DNA buffer step before the active. The Lazy version is two steps:
 * cleanse + moisturise (evening), moisturise + SPF (morning). Skipped products are left out.
 */
export function buildRoutine({ when, night, products, buffer, lazy, saved, skipped, addOns, ranOut, also, downtime }: RoutineOpts): RoutineStep[] {
  const safeProducts = downtime ? products.filter((p) => !isDowntimeBlocked(p)) : products;
  const safeNight: SkinNight = downtime ? 'C' : night;
  const list = forNight(effective(safeProducts, when, saved, ranOut), safeNight, when, downtime ? undefined : also);
  const steps: RoutineStep[] = list.map((p) => ({ key: KEY[p.type], type: p.type, product: p }));
  const gone = (type: SkinProductType) => basicGone(type, saved, safeProducts);
  if (!steps.some((s) => s.key === 'cleanse') && !gone('cleanser')) steps.unshift({ key: 'cleanse', type: 'cleanser' });
  if (!steps.some((s) => s.key === 'moisturise') && !gone('moisturiser')) { const i = steps.findIndex((s) => s.key === 'oil' || s.key === 'spf'); steps.splice(i < 0 ? steps.length : i, 0, { key: 'moisturise', type: 'moisturiser' }); }
  if (when === 'am' && !steps.some((s) => s.key === 'spf') && !gone('spf')) { const i = steps.findIndex((s) => s.key === 'makeup'); steps.splice(i < 0 ? steps.length : i, 0, { key: 'spf', type: 'spf' }); } // makeup goes on after the SPF
  const active = steps.find((s) => s.key === 'active');
  if (when === 'pm' && active && !lazy) {
    if (active.type !== 'azelaic') { const c = steps.find((s) => s.key === 'cleanse'); if (c) c.waitSec = DRY_WAIT_SEC; }
    if (buffer) steps.splice(steps.indexOf(active), 0, { key: 'buffer', type: 'moisturiser', product: products.find((p) => p.type === 'moisturiser' && !p.area) });
  }
  if (!lazy) {
    for (const area of ['hands', 'lips', 'body'] as const) {
      for (const p of addOns ?? []) if (p.area === area && (p.use ?? (area === 'body' ? 'pm' : 'both')) !== (when === 'am' ? 'pm' : 'am')) steps.push({ key: area, type: p.type, product: p, addon: true });
    }
  }
  const shown = steps.filter((s) => !(s.product && skipped?.has(s.product.id)));
  if (lazy) {
    const first = (k: StepKey) => shown.find((s) => s.key === k);
    return (when === 'am' ? [first('moisturise'), first('spf')] : [first('cleanse'), first('moisturise')]).filter((s): s is RoutineStep => !!s);
  }
  return shown;
}

/** About how long the routine takes, in whole minutes (the dry wait counts). */
export function routineMinutes(steps: readonly RoutineStep[]): number {
  return steps.reduce((n, s) => n + STEP_MIN[s.key] + Math.round((s.waitSec ?? 0) / 60), 0);
}

/** The products used together in a routine (for the same-routine clash check). */
export const stepProducts = (steps: readonly RoutineStep[]): SkinProduct[] => steps.flatMap((s) => (s.product && !s.product.ranOutAt && s.key !== 'buffer' ? [s.product] : []));
