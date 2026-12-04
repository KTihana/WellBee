/**
 * Caffeine heads-up (pure). A logged food or drink counts as caffeinated when its nutrient snapshot has caffeine > 0; when the
 * snapshot says nothing (unknown, e.g. a custom or "ate out" entry) a small curated name list decides. An explicit 0 or "decaf" never counts.
 * It is "after the cutoff" when the time is 0-12 h past the recommended "Last caffeine" time of that day.
 */
import { toMin } from './sleep.ts';

const CAFFEINATED = /\b(coffee|espresso|cappuccino|latte|americano|macchiato|black tea|green tea|matcha|energy drink|cola|coke|kava|kafa|crni [cč]aj|zeleni [cč]aj|energetsk\w*)\b/i;
const DECAF = /\b(decaf|decaffeinated|bez kofeina|herbal)\b/i;

export function isCaffeinated(e: { name: string; nutrients?: Record<string, number | null> }): boolean {
  const c = e.nutrients?.caffeine;
  if (typeof c === 'number') return c > 0;
  return !DECAF.test(e.name) && CAFFEINATED.test(e.name);
}

/** Minutes a time is past the cutoff (both 'HH:mm'), wrapped to 0..1439. */
const past = (time: string, cutoff: string) => (((toMin(time) - toMin(cutoff)) % 1440) + 1440) % 1440;

export function afterCutoff(time: string | undefined, cutoff: string | undefined): boolean {
  if (!time || !cutoff) return false;
  const p = past(time, cutoff);
  return p > 0 && p < 12 * 60;
}

/** True when any of the just-logged entries is caffeinated and was logged for today after the cutoff. */
export function needsHeadsUp(entries: { date: string; time?: string; name: string; nutrients?: Record<string, number | null> }[], today: string, cutoff: string | undefined): boolean {
  return entries.some((e) => e.date === today && afterCutoff(e.time, cutoff) && isCaffeinated(e));
}
