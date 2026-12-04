import type { SkinProduct } from '../db/entities.ts';
import type { When } from './suggest.ts';

/** Move a step within its list: the list with `id` at position `index` (the index counts in the list WITHOUT the moved step). */
export function placeAt<P extends { id: string }>(list: readonly P[], p: P, index: number): P[] {
  const out = list.filter((x) => x.id !== p.id);
  out.splice(Math.max(0, Math.min(index, out.length)), 0, p);
  return out;
}

/**
 * Drag a step from Morning to Evening (or back): the product moves to that time of day (its `use` becomes `am` / `pm`, the same setting the product sheet
 * writes), leaves the other list and lands at the drop position. Within one list it only reorders and `use` stays. Nothing is blocked.
 */
export function moveStep(lists: Record<When, readonly SkinProduct[]>, id: string, from: When, to: When, index: number): { use?: When; lists: Record<When, SkinProduct[]> } | null {
  const p = lists[from].find((x) => x.id === id);
  if (!p) return null;
  if (from === to) return { lists: { ...lists, [to]: placeAt(lists[to], p, index) } as Record<When, SkinProduct[]> };
  const moved = { ...p, use: to };
  return { use: to, lists: { [from]: lists[from].filter((x) => x.id !== id), [to]: placeAt(lists[to], moved, index) } as Record<When, SkinProduct[]> };
}

/** She sees only some of a routine's steps (an active only on its night): reorder those inside the whole list, the hidden ones keep their places. */
export function reorderVisible<P extends { id: string }>(full: readonly P[], visibleIds: readonly string[], newVisibleIds: readonly string[]): P[] {
  const byId = new Map(full.map((p) => [p.id, p]));
  const queue = newVisibleIds.map((id) => byId.get(id)).filter((p): p is P => !!p);
  const shown = new Set(visibleIds);
  return full.map((p) => (shown.has(p.id) ? queue.shift() ?? p : p));
}

/** Where a drop lands in the PRODUCT list when the rows also hold plain "Missing" steps: the products above the drop row (not counting the moved one). */
export function productIndex(rows: readonly { id?: string }[], toI: number, movedId?: string): number {
  return rows.slice(0, toI).filter((r) => r.id && r.id !== movedId).length;
}
