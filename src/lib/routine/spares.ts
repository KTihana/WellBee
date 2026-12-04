/**
 * Spares: shelf products that are not in the routine ("Also on your shelf"): a second product of a type the routine uses, or one she took out. One tap swaps it in (or adds it back).
 * Pure and shared by Skin care and Hair care.
 */
export interface Spare<P> { product: P; /** the routine product it takes the place of; absent = the type has no step (she took it out): the product is added back */ replaces?: P }

export function sparesOf<P extends { id: string; type: string }>(shelf: readonly P[], list: readonly P[], fits: (p: P) => boolean = () => true): Spare<P>[] {
  const out: Spare<P>[] = [];
  for (const p of shelf) {
    if (list.some((x) => x.id === p.id) || !fits(p)) continue;
    const replaces = list.find((x) => x.type === p.type);
    out.push({ product: p, ...(replaces ? { replaces } : {}) });
  }
  return out;
}

/** The routine list with the spare in the place of the product it replaces (same position), or put in its place by `insert` when it replaces nothing. */
export const swapIn = <P extends { id: string }>(list: readonly P[], s: Spare<P>, insert: (list: readonly P[], p: P) => P[] = (l, p) => [...l, p]): P[] => (s.replaces ? list.map((x) => (x.id === s.replaces!.id ? s.product : x)) : insert(list, s.product));
