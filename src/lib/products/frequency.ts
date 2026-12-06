import type { DateKey, ProductInfo } from '../db/entities.ts';

/**
 * Parse a product's recommended weekly frequency (times per week) from either
 * the explicit scanned number or natural EN/HR label directions.
 * Returns null if daily (>= 6.5x/wk) or no frequency restriction is specified.
 */
export function parseTimesPerWeek(directions?: string, explicit?: number | null): number | null {
  if (typeof explicit === 'number' && Number.isFinite(explicit) && explicit > 0 && explicit < 6.5) {
    return explicit;
  }
  const s = (directions ?? '').toLowerCase();
  if (!s.trim()) return null;

  // Daily / every day -> no cooldown
  if (/\b(daily|every day|svaki dan|svakodnevno|1-2x daily|twice daily)\b/.test(s)) return null;

  // "every N days" / "svaka N dana" / "svaki drugi dan"
  if (/every other day|svaki drugi dan/.test(s)) return 3.5;
  const everyN = s.match(/(?:every|svak[aeiou]?h?)\s+(\d+)\s*(?:days?|dan[ae]?)/);
  if (everyN) {
    const n = Number(everyN[1]);
    if (n >= 2 && n <= 30) return Math.round((7 / n) * 10) / 10;
  }

  // "once a week" / "jednom tjedno" / "1x week"
  if (/\b(once a week|once weekly|1\s*[x×]\s*(?:a\s*)?week|jednom tjedno|1\s*[x×]\s*tjedno)\b/.test(s)) return 1;
  // "twice a week" / "dvaput tjedno" / "2 times a week" / "2-3 times a week" / "2 puta tjedno"
  if (/\b(twice a week|twice weekly|dvaput tjedno|dva puta tjedno)\b/.test(s)) return 2;

  const perWeek = s.match(/(\d+)(?:\s*[-–to]+\s*\d+)?\s*(?:times?|x|×|puta?)\s*(?:a\s*|per\s*)?(?:week|weekly|tjedno|sedmično)/);
  if (perWeek) {
    const n = Number(perWeek[1]);
    if (n >= 1 && n <= 6) return n;
  }
  return null;
}

/** Minimum days between uses for a given weekly frequency (e.g. 2x/week -> every 3 days, 1x/week -> every 7 days). */
export function cooldownDaysFor(timesPerWeek: number): number {
  if (timesPerWeek <= 1) return 7;
  if (timesPerWeek <= 1.5) return 5;
  if (timesPerWeek <= 2.2) return 3;
  if (timesPerWeek <= 3.5) return 2;
  return 2;
}

function daysBetween(from: DateKey, to: DateKey): number {
  const a = new Date(`${from}T12:00:00`).getTime();
  const b = new Date(`${to}T12:00:00`).getTime();
  return Math.round((b - a) / 86400000);
}

/**
 * Given a map of `date -> ticked productIds`, find the most recent date strictly BEFORE `targetDate`
 * on which `productId` was used.
 */
export function lastUsedBefore(
  ticksByDate: Readonly<Record<string, readonly string[]>>,
  productId: string,
  targetDate: DateKey,
): DateKey | null {
  let latest: DateKey | null = null;
  for (const [k, ids] of Object.entries(ticksByDate)) {
    const date = k.slice(0, 10);
    if (date >= targetDate) continue;
    if (ids.includes(productId) && (!latest || date > latest)) {
      latest = date;
    }
  }
  return latest;
}

/**
 * True when a product with a non-daily frequency (e.g. "2 times a week") was already used recently
 * and should stay hidden until its next due day.
 * On the day it was used, returns false so the ticked step remains visible & undoable today.
 */
export function isCoolingDown(
  product: { id: string; info?: ProductInfo },
  ticksByDate: Readonly<Record<string, readonly string[]>>,
  targetDate: DateKey,
): boolean {
  const freq = parseTimesPerWeek(product.info?.directions, product.info?.timesPerWeek);
  if (freq == null) return false;
  const last = lastUsedBefore(ticksByDate, product.id, targetDate);
  if (!last) return false;
  const diff = daysBetween(last, targetDate);
  return diff > 0 && diff < cooldownDaysFor(freq);
}
