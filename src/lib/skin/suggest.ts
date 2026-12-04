import type { SkinNight, SkinProduct, SkinProductType } from '../db/entities.ts';
import { NIGHT_TYPE, nightOfType, useOf } from './catalog.ts';
import { fillRanOut } from '../products/ranOut.ts';
import { isTreatMask } from './masks.ts';
import { facetsOf, keptOffNight, rankOf } from './layering.ts';

export type When = 'am' | 'pm';
/** Her edited routine: the product ids in her order, and the ids she took out (they are never put back automatically). */
export interface SavedRoutine { ids: string[]; removed: string[]; /** product id -> ISO weekdays (1 = Monday) it happens on; absent = automatic / every day */ days?: Record<string, number[]> }

const ACTIVES = new Set<SkinProductType>([...Object.values(NIGHT_TYPE), 'scrub']);

/** Does the product belong in this routine by default? What she set (`use`) wins; else SPF only in the morning, oil / retinoid / acids only at night, the rest by the type's default. */
export function eligible(p: Pick<SkinProduct, 'type' | 'use' | 'info'> & { name?: string }, when: When): boolean {
  if (isTreatMask({ type: p.type, name: p.name ?? '' })) return false; // a mask is a treat, never a step
  if (p.type === 'makeup' || p.type === 'mask') return false; // never suggested: she puts it in her routine herself (the step sheet's Add), and it never takes part in the plan
  if (p.use) return p.use === 'both' || p.use === when; // her own Morning / Evening choice (the product sheet, or dragging a step to the other list) always wins
  if (p.type === 'spf') return when === 'am';
  if (p.type === 'retinoid' || p.type === 'aha' || p.type === 'scrub' || p.type === 'oil') return when === 'pm';
  const u = useOf(p);
  return u === 'both' || u === when;
}

/**
 * The role a product plays in a routine. One product per role is suggested; a second of the same role is a spare. Most roles are the product type; the plain
 * "other" type is split into a hydrating serum (hyaluronic acid), an eye cream (by name) and the rest, so those can sit side by side.
 */
export function roleOf(p: Pick<SkinProduct, 'type' | 'info' | 'name'>): string {
  if (p.type !== 'other') return p.type;
  if (EYE.test(p.name ?? '')) return 'other:eye';
  return facetsOf(p).has('ha') ? 'other:ha' : 'other';
}
const EYE = /\b(eye|eyes|oko|oci|oči|očiju|ociju)\b/i;
/** Layers that support the routine between the cleanser and the moisturiser: at most two per routine (the sourced order lists them, no source asks for more). */
export const MAX_SUPPORT = 2;
const SUPPORT_ORDER: Record<When, readonly string[]> = {
  am: ['vitc', 'niacinamide', 'other:ha', 'toner', 'other'],
  pm: ['other:ha', 'niacinamide', 'toner', 'other', 'vitc'],
};
const supportRank = (p: SkinProduct, when: When): number => { const i = SUPPORT_ORDER[when].indexOf(roleOf(p)); return i; };
const isSupport = (p: SkinProduct, when: When): boolean => supportRank(p, when) >= 0;

/** How well a product fits this routine: marked for exactly this time of day (3), marked for both (2), left to the type's default (1). */
const fit = (p: SkinProduct, when: When): number => (p.use === when ? 3 : p.use === 'both' ? 2 : 1);

/**
 * The suggested routine: ONE product per type, in layering order. Among eligible products of a type the one marked for this time of day wins,
 * then the one marked for both, then the most recently added. The others stay on the shelf and can be added in Edit (Add from your shelf).
 */
export function suggest(products: readonly SkinProduct[], when: When): SkinProduct[] {
  const best = new Map<string, SkinProduct>();
  for (const p of products) {
    if (!eligible(p, when)) continue;
    const role = roleOf(p), cur = best.get(role);
    if (!cur) { best.set(role, p); continue; }
    const a = fit(p, when), b = fit(cur, when);
    if (a > b || (a === b && (p.createdAt ?? '') > (cur.createdAt ?? ''))) best.set(role, p);
  }
  // at most two supporting layers: the ones marked for this time of day first, then the order above; the rest stay on the shelf as spares
  const support = [...best.values()].filter((p) => isSupport(p, when)).sort((a, b) => fit(b, when) - fit(a, when) || supportRank(a, when) - supportRank(b, when));
  const drop = new Set(support.slice(MAX_SUPPORT).map((p) => p.id));
  return [...best.values()].filter((p) => !drop.has(p.id)).sort((a, b) => rankOf(a) - rankOf(b));
}

/** Put a product where its type belongs: before the first product that layers after it, else last. */
export function insertByRank(list: readonly SkinProduct[], p: SkinProduct): SkinProduct[] {
  const i = list.findIndex((x) => rankOf(x) > rankOf(p));
  const out = list.slice(); out.splice(i < 0 ? out.length : i, 0, p); return out;
}

/**
 * The routine she sees: nothing edited = the suggestion. Edited = her order, minus products that left the shelf, with every NEW shelf product
 * slotted in at its suggested position, except one she removed from this routine before (that stays out).
 */
export function effective(products: readonly SkinProduct[], when: When, saved?: SavedRoutine | null, ranOut?: readonly SkinProduct[]): SkinProduct[] {
  const list = effectiveOf(products, when, saved);
  return ranOut?.length ? fillRanOut(list, saved?.ids, products, ranOut, insertByRank, (a, b) => roleOf(a) === roleOf(b)) : list; // a used-up step takes a spare of its role, else stays as "Ran out"
}
function effectiveOf(products: readonly SkinProduct[], when: When, saved?: SavedRoutine | null): SkinProduct[] {
  if (!saved) return suggest(products, when);
  const byId = new Map(products.map((p) => [p.id, p]));
  const seen = new Set<string>();
  let list = saved.ids.filter((id) => (seen.has(id) ? false : (seen.add(id), true))).map((id) => byId.get(id)).filter((p): p is SkinProduct => !!p && !isTreatMask(p)); // a mask that was once in her routine is dropped from it (never deleted)
  const known = new Set([...saved.ids, ...saved.removed]);
  for (const p of suggest(products, when)) {
    if (known.has(p.id) || list.some((x) => roleOf(x) === roleOf(p))) continue; // one per role: a second moisturiser is only added by hand
    if (isSupport(p, when) && list.filter((x) => isSupport(x, when)).length >= MAX_SUPPORT) continue; // her routine already has its two supporting layers
    list = insertByRank(list, p);
  }
  return list;
}

/** `also` = azelaic she put on this evening herself (Experienced): it stays beside the night's active. */
/** Retinoid and acid products keep their automatic spacing: only the night's own active stays in the evening list; benzoyl peroxide stays off retinoid nights. */
export function forNight(list: readonly SkinProduct[], night: SkinNight, when: When, also?: ReadonlySet<string>): SkinProduct[] {
  const hasAha = list.some((x) => x.type === 'aha'); // a facial scrub takes the exfoliating night only while no AHA/BHA is in the routine (never two exfoliants in one evening)
  return list.filter((p) => (!ACTIVES.has(p.type) || (when === 'pm' && !!also?.has(p.id)) || (when === 'pm' ? (nightOfType(p.type) === night && !(p.type === 'scrub' && hasAha)) : true /* in morning, any active in the list was placed by the user */)) && !keptOffNight(p, when === 'pm' && night === 'R'));
}

/** Her edit as a record: the ids now in the list, and the removed ids (kept from before, plus anything that left, minus anything added back). */
export function savedFrom(list: readonly SkinProduct[], prev: SavedRoutine | null | undefined, products: readonly SkinProduct[], when: When): SavedRoutine {
  const ids = [...new Set(list.map((p) => p.id))];
  const gone = suggest(products, when).filter((p) => !ids.includes(p.id)).map((p) => p.id);
  return { ids, removed: [...new Set([...(prev?.removed ?? []), ...gone])].filter((id) => !ids.includes(id)), ...(prev?.days ? { days: prev.days } : {}) };
}

/**
 * A basic step (cleanser, moisturiser, SPF) she took out of this routine stays out: the plain "Missing" step is not shown again and the builder does not re-add it.
 * It is recorded as `basic:<type>` in her routine's removed list (same record as removed products, nothing to migrate); taking out a product of that type counts too.
 */
export const basicGone = (type: SkinProductType, saved: SavedRoutine | null | undefined, products: readonly Pick<SkinProduct, 'id' | 'type'>[]): boolean =>
  !!saved && (saved.removed.includes(`basic:${type}`) || products.some((p) => p.type === type && saved.removed.includes(p.id)));
