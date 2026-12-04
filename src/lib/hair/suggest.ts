import { fillRanOut } from '../products/ranOut.ts';
import type { HairKind, HairProduct, HairProductType } from '../db/hair-entities.ts';
import { slotOf } from './howTo.ts';

/** Her edited routine: the product ids in her order, and the ids she took out (they are never put back automatically). */
export interface SavedRoutine { ids: string[]; removed: string[]; /** product id -> ISO weekdays (1 = Monday) it happens on; absent = every time */ days?: Record<string, number[]> }

/**
 * Order of use on a wash day: pre-wash oil, a scalp serum meant for before the wash, shampoo, conditioner or mask, leave-in, heat protectant, styling, a leave-on scalp serum, dry shampoo
 * (see SLOT in howTo.ts). On a light day the scalp serum comes first.
 */
export const rankOf = (p: Pick<HairProduct, 'type' | 'name' | 'info'>, kind: HairKind = 'wash'): number => (p.type === 'scalp' && kind === 'light' ? 25 : slotOf(p.type === 'oil' ? 'oil' : p.type, p));

const WASH = new Set<HairProductType>(['oil', 'shampoo', 'conditioner', 'mask', 'scalp', 'leaveIn', 'heat', 'styling']);
const LIGHT = new Set<HairProductType>(['scalp', 'leaveIn', 'dry']);
/** Does the product belong in this routine by default? */
export const eligible = (type: HairProductType, kind: HairKind): boolean => (kind === 'wash' ? WASH : LIGHT).has(type);

/** The suggested routine: eligible shelf products in order of use (stable for equal ranks). */
export const suggest = (products: readonly HairProduct[], kind: HairKind): HairProduct[] => products.filter((p) => eligible(p.type, kind)).sort((a, b) => rankOf(a, kind) - rankOf(b, kind));

/** Put a product where its type belongs: before the first product that comes after it, else last. */
export function insertByRank(list: readonly HairProduct[], p: HairProduct, kind: HairKind = 'wash'): HairProduct[] {
  const i = list.findIndex((x) => rankOf(x, kind) > rankOf(p, kind));
  const out = list.slice(); out.splice(i < 0 ? out.length : i, 0, p); return out;
}

/** The routine she sees: nothing edited = the suggestion. Edited = her order, minus products that left the shelf, with every NEW shelf product slotted in at its place, except one she removed before. */
export function effective(products: readonly HairProduct[], kind: HairKind, saved?: SavedRoutine | null, ranOut?: readonly HairProduct[]): HairProduct[] {
  const list = effectiveOf(products, kind, saved);
  return ranOut?.length ? fillRanOut(list, saved?.ids, products, ranOut, insertByRank) : list; // a used-up step takes a spare of its type, else stays as "Ran out"
}
function effectiveOf(products: readonly HairProduct[], kind: HairKind, saved?: SavedRoutine | null): HairProduct[] {
  if (!saved) return suggest(products, kind);
  const byId = new Map(products.map((p) => [p.id, p]));
  const seen = new Set<string>();
  let list = saved.ids.filter((id) => (seen.has(id) ? false : (seen.add(id), true))).map((id) => byId.get(id)).filter((p): p is HairProduct => !!p);
  const known = new Set([...saved.ids, ...saved.removed]);
  for (const p of suggest(products, kind)) if (!known.has(p.id)) list = insertByRank(list, p);
  return list;
}

/** Her edit as a record: the ids now in the list, and the removed ids (kept from before, plus anything that left, minus anything added back). */
export function savedFrom(list: readonly HairProduct[], prev: SavedRoutine | null | undefined, products: readonly HairProduct[], kind: HairKind): SavedRoutine {
  const ids = [...new Set(list.map((p) => p.id))];
  const gone = suggest(products, kind).filter((p) => !ids.includes(p.id)).map((p) => p.id);
  return { ids, removed: [...new Set([...(prev?.removed ?? []), ...gone])].filter((id) => !ids.includes(id)), ...(prev?.days ? { days: prev.days } : {}) };
}

/** A basic step (shampoo, conditioner) she took out of the wash routine stays out: no plain "Missing" step, not re-added. Recorded as `basic:<type>` in the routine's removed list; taking out a product of that type counts too. */
export const basicGone = (type: HairProductType, saved: SavedRoutine | null | undefined, products: readonly Pick<HairProduct, 'id' | 'type'>[]): boolean =>
  !!saved && (saved.removed.includes(`basic:${type}`) || products.some((p) => p.type === type && saved.removed.includes(p.id)));
