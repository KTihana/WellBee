/** Macro bar logic: the bar fills up to the LOW end of the healthy range (full = reached it). */
export type MacroState = 'below' | 'in' | 'above';

export interface MacroBarInfo { state: MacroState; fillPct: number }

/** `max` may be Infinity (a single target such as protein has no upper end). Returns null when there is no target. */
export function macroBar(value: number | null, min: number, max: number): MacroBarInfo | null {
  if (!(min > 0)) return null;
  const v = value ?? 0;
  const state: MacroState = v < min ? 'below' : v > max ? 'above' : 'in';
  return { state, fillPct: Math.max(0, Math.min(100, (v / min) * 100)) };
}
