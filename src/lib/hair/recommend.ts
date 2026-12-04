/**
 * Hair care "Suggestions": gaps in the shelf, on this device. Sourced roles only: a shampoo and a conditioner after it (AAD: tips for healthy hair),
 * and a heat protectant when she uses heat tools and has none (AAD: hair styling without damage). Never a role that is covered, at most three.
 */
export type HairGapId = 'noShampoo' | 'noConditioner' | 'noHeat';
export interface HairGap { id: HairGapId; type: string }

export function hairGaps({ products, heat, dismissed }: { products: readonly { type: string }[]; heat: boolean; dismissed?: ReadonlySet<string> }): HairGap[] {
  const has = (t: string) => products.some((p) => p.type === t);
  const out: HairGap[] = [];
  if (!has('shampoo')) out.push({ id: 'noShampoo', type: 'shampoo' });
  if (!has('conditioner')) out.push({ id: 'noConditioner', type: 'conditioner' });
  if (heat && !has('heat')) out.push({ id: 'noHeat', type: 'heat' });
  return out.filter((g) => !dismissed?.has(g.id)).slice(0, 3);
}
