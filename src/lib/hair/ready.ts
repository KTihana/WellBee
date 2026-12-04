import type { HairProduct } from '../db/hair-entities.ts';

/** The heat step ("Also today: Heat", the heat protectant) is only offered when she uses heat: her own switch, else a heat protectant on the shelf. */
export const showHeat = (heat: boolean): boolean => heat;

/** Shampoo or conditioner (a mask counts as the conditioner) she has no product for: the plain steps the preview marks "Missing". */
export function missingWash(products: readonly Pick<HairProduct, 'type'>[]): ('shampoo' | 'conditioner')[] {
  const has = (t: string) => products.some((p) => p.type === t);
  return [...(has('shampoo') ? [] : ['shampoo' as const]), ...(has('conditioner') || has('mask') ? [] : ['conditioner' as const])];
}
