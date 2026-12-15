/** "Ran out" (Potrošeno): a shelf product, mask or supplement that is used up. The record stays (`ranOutAt`, a day) for history and the doctor report, but it is off the shelf, the routine and Today. */
export interface MaybeRanOut { ranOutAt?: string }

export const isRanOut = (p: MaybeRanOut): boolean => !!p.ranOutAt;
/** What is still on the shelf. */
export const onShelf = <T extends MaybeRanOut>(list: readonly T[]): T[] => list.filter((p) => !p.ranOutAt);
/** Only the used-up ones, newest first. */
export const ranOutOnes = <T extends MaybeRanOut>(list: readonly T[]): T[] => list.filter((p) => !!p.ranOutAt).sort((a, b) => b.ranOutAt!.localeCompare(a.ranOutAt!));

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
interface Named { name: string; barcode?: string; info?: { brand?: string; barcode?: string } }
const key = (p: Named) => norm(p.info?.brand && !p.name.toLowerCase().includes(p.info.brand.toLowerCase()) ? `${p.info.brand} ${p.name}` : p.name);
const code = (p: Named) => (p.barcode ?? p.info?.barcode ?? '').replace(/\D/g, '');

/** The same product: the same barcode, or the same brand + name (accents, case, spacing ignored). */
export function sameProduct(a: Named, b: Named): boolean {
  const ca = code(a), cb = code(b);
  return (!!ca && ca === cb) || key(a) === key(b);
}

/** The used-up record of a product that is being bought or added again (newest first), if there is one. */
export function findRanOut<T extends Named & MaybeRanOut>(list: readonly T[], p: Named): T | undefined {
  return ranOutOnes(list).find((x) => sameProduct(x, p));
}

/** Does a product count on a day? Not after it ran out. Used by the doctor report and adherence. */
export const countsOn = (p: MaybeRanOut, day: string): boolean => !p.ranOutAt || day < p.ranOutAt;

/**
 * A routine step whose product ran out: another active product of the same role takes the step (the routine already has one, or the first one on the shelf);
 * with none, the ran-out product is NOT shown in today's routine (you cannot use what you no longer have). Buying it again clears `ranOutAt` and restores it.
 * `ids` = the ids of her edited routine (absent = the suggestion: every used-up product, newest first). `insert` puts a product at its place (the section's own rank).
 */
export function fillRanOut<T extends { id: string; type: string; ranOutAt?: string }>(
  list: readonly T[], ids: readonly string[] | undefined, active: readonly T[], used: readonly T[],
  insert: (l: readonly T[], p: T) => T[], sameRole: (a: T, b: T) => boolean = (a, b) => a.type === b.type,
): T[] {
  const want = ids ? ids.flatMap((id) => used.filter((u) => u.id === id && u.ranOutAt)) : ranOutOnes(used);
  let out = [...list];
  for (const u of want) {
    if (out.some((x) => sameRole(x, u))) continue; // the routine already has one of that role
    const sub = active.find((a) => !a.ranOutAt && sameRole(a, u) && !out.some((x) => x.id === a.id));
    if (sub) out = insert(out, sub);
  }
  return out;
}
