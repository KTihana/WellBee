/**
 * Card order per page. `defaults` = the cards the page shows now, in the page's own (automatic) order; `saved` = what she arranged.
 * Cards she never placed (new, or shown only sometimes) keep their default position: each goes right after the card that precedes it in `defaults`.
 * Saved cards the page no longer shows are skipped (hidden sections); they come back in their old place when the page shows them again.
 */
export function mergeOrder(saved: readonly string[], defaults: readonly string[]): string[] {
  if (!saved.length) return [...defaults];
  const have = new Set(defaults);
  const out = saved.filter((id, i) => have.has(id) && saved.indexOf(id) === i);
  const placed = new Set(out);
  defaults.forEach((id, i) => {
    if (placed.has(id)) return;
    let at = 0;
    for (let j = i - 1; j >= 0; j--) { const k = out.indexOf(defaults[j]); if (k >= 0) { at = k + 1; break; } }
    out.splice(at, 0, id); placed.add(id);
  });
  return out;
}

/** Move one id to a new index (clamped). Returns the same array when nothing changes. */
export function moveId(order: readonly string[], id: string, to: number): string[] {
  const from = order.indexOf(id);
  if (from < 0) return [...order];
  const t = Math.max(0, Math.min(order.length - 1, to));
  if (t === from) return [...order];
  const next = [...order]; next.splice(from, 1); next.splice(t, 0, id);
  return next;
}
