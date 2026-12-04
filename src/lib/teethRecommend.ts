/**
 * Teeth "Suggestions": gaps in the shelf, on this device. Sourced roles only (docs/teeth-sources.md): a fluoride toothpaste and a toothbrush (NHS, DBOH), cleaning between the teeth
 * every day with interdental brushes or floss (NHS: gum disease; Cochrane 2019), a tongue scraper for bad breath (NHS; Cochrane, very low certainty).
 * Brushes can replace floss, so either one covers "between the teeth". Never a covered role, at most three.
 */
export type TeethGapId = 'noPaste' | 'noBetween' | 'noScraper';
export interface TeethGap { id: TeethGapId; type: string }

export function teethGaps({ products, dismissed }: { products: readonly { type: string }[]; dismissed?: ReadonlySet<string> }): TeethGap[] {
  const has = (...t: string[]) => products.some((p) => t.includes(p.type));
  const out: TeethGap[] = [];
  if (!has('toothpaste')) out.push({ id: 'noPaste', type: 'toothpaste' });
  if (!has('interdental', 'floss')) out.push({ id: 'noBetween', type: 'interdental' });
  if (!has('scraper')) out.push({ id: 'noScraper', type: 'scraper' });
  return out.filter((g) => !dismissed?.has(g.id)).slice(0, 3);
}

/** "Suggested for you" extras on top of the shelf gaps. */
export type TeethCareId = TeethGapId | 'newBrush';
export interface TeethCareGap { id: TeethCareId; type: string; /** bleeding gums make it a health need */ health: boolean; bleeding: boolean }

/** Bleeding when brushing or cleaning between the teeth: any "a little" or "a lot" answer in the last 14 days. */
export function bleedingRecently(ticks: readonly { date: string; bleeding?: string }[], today: string): boolean {
  const from = new Date(`${today}T12:00:00Z`); from.setUTCDate(from.getUTCDate() - 13);
  const f = from.toISOString().slice(0, 10);
  return ticks.some((k) => k.date >= f && k.date <= today && (k.bleeding === 'little' || k.bleeding === 'lot'));
}

/**
 * The shelf gaps (above), plus: with bleeding gums, something to clean between the teeth comes first (NHS: gum disease); and a toothbrush older than 3 months
 * (the same `brushDue` rule as the Products tab) is replaced by a new soft or electric one. A brush that is not on the shelf at all is already a gap.
 */
export function teethCareGaps({ products, dismissed, bleeding, brushOld }: { products: readonly { type: string }[]; dismissed?: ReadonlySet<string>; bleeding: boolean; brushOld: boolean }): TeethCareGap[] {
  const base = teethGaps({ products, dismissed });
  const out: TeethCareGap[] = base.map((g) => ({ ...g, health: bleeding && g.id === 'noBetween', bleeding }));
  if (brushOld && !dismissed?.has('newBrush')) out.push({ id: 'newBrush', type: 'brush', health: bleeding, bleeding });
  return out;
}
