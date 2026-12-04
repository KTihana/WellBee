/** Segmented step bar: segment k is filled once step k (0-based) is the current or a finished step, so step 1 of 2 fills 1 of 2 segments. */
export const segOn = (k: number, current: number): boolean => k <= current;
/** Share of the bar that is filled when step `current` (0-based) of `total` is shown. */
export const stepFill = (current: number, total: number): number => (total > 0 ? Math.min(current + 1, total) / total : 0);
