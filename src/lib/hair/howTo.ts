/**
 * How each wash-day step is done: the hair state (dry / wet / damp), where it goes, how long it stays and whether it is rinsed. Pure data and text builders, no React.
 * Precedence: a product's own `directions` (typed from its label, editable under More) win over these generic defaults; when the label is not specific the sheet says so.
 * Method defaults follow the AAD pages in SOURCES (scalp shampoo, conditioner on the lengths, towel-dry gently, heat protectant); the minutes are the usual label ranges, not an AAD claim.
 */
import type { TFunction } from 'i18next';
import type { HairProduct } from '../db/hair-entities.ts';
import type { StepKey } from './routine.ts';

/** The hair a step goes on. 'dampDry' = a leave-on scalp serum: towel-dried (damp) or dry scalp, never dripping wet. */
export type HairState = 'dry' | 'wet' | 'damp' | 'dampDry';
export type HairWhere = 'scalp' | 'lengths' | 'all';
export interface HowTo {
  state: HairState;
  where: HairWhere;
  /** a wait or a massage, in minutes (min only = exactly that long) */
  time?: { kind: 'massage' | 'leave'; min: number; max?: number };
  /** rinsed out afterwards (with lukewarm water) */
  rinse: boolean;
  /** the exact time is on the label, so the sheet says "Check the label for exact time" */
  label?: boolean;
  /** the one-tap timer the guided routine offers (seconds); only for steps that stay on */
  timer?: number;
}

export const SOURCES = {
  tips: { label: 'AAD: Healthy hair tips', url: 'https://www.aad.org/public/everyday-care/hair-scalp-care/hair/healthy-hair-tips' },
  styling: { label: 'AAD: Styling without damage', url: 'https://www.aad.org/styling-without-damage' },
} as const;
export type SourceId = keyof typeof SOURCES;
/** Which pages back each step's method (the sheet cites them). */
export const SOURCE_OF: Record<StepKey, SourceId[]> = {
  oil: ['tips'], shampoo: ['tips'], conditioner: ['tips'], mask: ['tips'], scalp: ['tips'], massage: ['tips'], leaveIn: ['tips'], heat: ['styling', 'tips'], heatTool: ['styling'], styling: ['styling'], protect: ['styling'], dry: ['tips'],
};

export const HOW: Record<StepKey, HowTo> = {
  oil: { state: 'dry', where: 'all', time: { kind: 'leave', min: 10 }, rinse: true, label: true, timer: 600 },
  shampoo: { state: 'wet', where: 'scalp', time: { kind: 'massage', min: 1, max: 2 }, rinse: true },
  conditioner: { state: 'wet', where: 'lengths', time: { kind: 'leave', min: 1, max: 3 }, rinse: true, label: true, timer: 120 },
  mask: { state: 'wet', where: 'lengths', time: { kind: 'leave', min: 5, max: 10 }, rinse: true, label: true, timer: 300 },
  scalp: { state: 'dampDry', where: 'scalp', time: { kind: 'massage', min: 1 }, rinse: false, label: true },
  massage: { state: 'dry', where: 'scalp', time: { kind: 'massage', min: 2 }, rinse: false },
  leaveIn: { state: 'damp', where: 'lengths', rinse: false },
  heat: { state: 'damp', where: 'all', rinse: false },
  heatTool: { state: 'dry', where: 'all', rinse: false },
  styling: { state: 'dry', where: 'lengths', rinse: false },
  protect: { state: 'dry', where: 'all', rinse: false },
  dry: { state: 'dry', where: 'scalp', rinse: false },
};

/** The text a product's directions field holds ('' = none). */
export const directionsOf = (p?: Pick<HairProduct, 'info'> | null): string => (p?.info?.directions ?? '').replace(/\s+/g, ' ').trim();

/** A scalp serum meant for BEFORE washing (its name or directions say so): it goes on dry hair first and is washed out. Otherwise it is a leave-on serum. */
export const PREWASH_RE = /pre-?\s?wash|before (?:you )?(?:wash|shampoo)|prije pranja|prije šampon/i;
export const isPrewashScalp = (p?: Pick<HairProduct, 'type' | 'name' | 'info'> | null): boolean => !!p && p.type === 'scalp' && PREWASH_RE.test(`${p.name} ${directionsOf(p)}`);

/** The defaults for a step (a scalp serum meant for before the wash is applied to dry hair and washed out). */
export function howOf(key: StepKey, product?: Pick<HairProduct, 'type' | 'name' | 'info'> | null): HowTo {
  if (key === 'scalp' && isPrewashScalp(product)) return { state: 'dry', where: 'scalp', rinse: true, label: true };
  return HOW[key];
}

/* ---------- hair state groups ---------- */

/** The subheading a step sits under on a wash day: dry hair before the shower, wet hair in the shower, damp hair after the towel, dry hair for styling and finishing. */
export type HairPhase = 'preDry' | 'wet' | 'damp' | 'dry';
export function phaseOf(key: StepKey, product?: Pick<HairProduct, 'type' | 'name' | 'info'> | null): HairPhase {
  const h = howOf(key, product);
  if (h.state === 'dry') return h.rinse ? 'preDry' : 'dry'; // dry hair that is washed out afterwards = before the shower
  return h.state === 'wet' ? 'wet' : 'damp';
}
/** Group headings only when the steps really span two hair states (a one-state routine needs none). */
export function phaseHeadings<T extends { key: StepKey; product?: Pick<HairProduct, 'type' | 'name' | 'info'> | null }>(steps: readonly T[]): (HairPhase | undefined)[] {
  const ph = steps.map((s) => phaseOf(s.key, s.product));
  if (new Set(ph).size < 2) return ph.map(() => undefined);
  return ph.map((p, i) => (i === 0 || ph[i - 1] !== p ? p : undefined));
}
/** The state of a shelf product by its type, for the short tag on Products (Wet / Damp / Dry / Damp or dry). */
export function stateOfType(type: string, product?: Pick<HairProduct, 'type' | 'name' | 'info'> | null): HairState | undefined {
  const key = type === 'oil' || type === 'shampoo' || type === 'conditioner' || type === 'mask' || type === 'scalp' || type === 'leaveIn' || type === 'heat' || type === 'styling' || type === 'dry' ? (type as StepKey) : undefined;
  return key ? howOf(key, product).state : undefined;
}

/* ---------- order ---------- */

/** Order of use on a wash day. Pre-wash oil and a pre-wash scalp serum first, then shampoo, conditioner or mask, leave-in, a leave-on scalp serum (damp or dry scalp), heat protectant, styling, dry shampoo. The order keeps the hair states together: dry before the shower, wet, damp, dry. */
export const SLOT: Record<'oil' | 'scalpPre' | 'shampoo' | 'conditioner' | 'mask' | 'leaveIn' | 'heat' | 'heatTool' | 'styling' | 'scalp' | 'dry', number> = { oil: 5, scalpPre: 8, shampoo: 10, conditioner: 20, mask: 20, leaveIn: 30, scalp: 35, heat: 40, heatTool: 45, styling: 50, dry: 60 };
export function slotOf(key: StepKey, product?: Pick<HairProduct, 'type' | 'name' | 'info'> | null): number {
  if (key === 'scalp') return isPrewashScalp(product) ? SLOT.scalpPre : SLOT.scalp;
  if (key === 'massage' || key === 'protect') return 0; // light-day steps, no wash order
  return SLOT[key];
}

/** The order rules that apply to these steps (for "Why this order?"). */
export type HairRuleId = 'order' | 'prewash' | 'scalpShampoo' | 'condition' | 'maskSqueeze' | 'leaveIn' | 'heat' | 'scalpSerum';
export function hairRulesFor(steps: readonly { key: StepKey; product?: Pick<HairProduct, 'type' | 'name' | 'info'> }[]): HairRuleId[] {
  const has = (k: StepKey) => steps.some((s) => s.key === k);
  const out: HairRuleId[] = ['order'];
  if (has('oil') || steps.some((s) => s.key === 'scalp' && isPrewashScalp(s.product))) out.push('prewash');
  if (has('shampoo')) out.push('scalpShampoo');
  if (has('conditioner')) out.push('condition');
  if (has('mask')) out.push('maskSqueeze');
  if (has('leaveIn')) out.push('leaveIn');
  if (has('heat') || has('heatTool')) out.push('heat');
  if (steps.some((s) => s.key === 'scalp' && !isPrewashScalp(s.product))) out.push('scalpSerum');
  return out;
}
export const RULE_SOURCES: Record<HairRuleId, SourceId> = { order: 'tips', prewash: 'tips', scalpShampoo: 'tips', condition: 'tips', maskSqueeze: 'tips', leaveIn: 'tips', heat: 'styling', scalpSerum: 'tips' };

/* ---------- text ---------- */

type T = TFunction;
export const rangeText = (a: number, b?: number): string => (b && b !== a ? `${a}–${b}` : String(a));

/** The minutes of a step as a short phrase: "3 min", "1–2 min" (empty without a time). */
export const minutesText = (h: HowTo, t: T): string => (h.time ? t('hair.how.min', { n: rangeText(h.time.min, h.time.max) }) : '');

/** The wait in seconds the guided timer offers (only steps that stay on). */
export const waitOf = (key: StepKey, product?: Pick<HairProduct, 'type' | 'name' | 'info'> | null): number | undefined => howOf(key, product).timer;

/**
 * The one short line of a step row: "scalp · 1–2 min, then rinse" (the hair state is the subheading above it). A product's own directions replace it as written.
 */
export function stepLine(key: StepKey, product: Pick<HairProduct, 'type' | 'name' | 'info'> | null | undefined, t: T): string {
  const own = directionsOf(product);
  if (own) return own;
  const h = howOf(key, product);
  const end = h.time ? t(h.rinse ? 'hair.how.thenRinse' : 'hair.how.noRinseAfter', { time: minutesText(h, t) }) : t(h.rinse ? 'hair.how.rinse' : 'hair.how.noRinse');
  return [t(`hair.how.where.${h.where}`), end].join(' · ');
}

/** Shelf order = wash-day order (oil, shampoo, conditioner, ... dry shampoo), then by name. */
export function byWashOrder<T extends { type: string; name: string; info?: HairProduct['info'] }>(list: readonly T[]): T[] {
  const rank = (p: T) => (p.type === 'oil' || p.type === 'shampoo' || p.type === 'conditioner' || p.type === 'mask' || p.type === 'scalp' || p.type === 'leaveIn' || p.type === 'heat' || p.type === 'styling' || p.type === 'dry' ? slotOf(p.type as StepKey, p as never) : 99);
  return [...list].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
