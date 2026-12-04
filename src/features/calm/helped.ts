import type { CalmEntry, CalmKind } from '../../lib/db/entities.ts';
import { PATTERN_IDS, type PatternId } from './engine.ts';

/** What the Breathe nudge offers: one exercise (and for breathing, one pattern). */
export interface Suggestion { kind: CalmKind; pattern: PatternId; /** true = picked because it helped her before, false = the calm 5/5 fallback */ personal: boolean }
export const FALLBACK: Suggestion = { kind: 'breathing', pattern: 'calm', personal: false };
/** An exercise needs this many answered "Feel better?" taps before it can be recommended. */
export const MIN_ANSWERS = 2;

const keyOf = (e: Pick<CalmEntry, 'kind' | 'pattern'>) => (e.kind === 'breathing' ? `breathing:${PATTERN_IDS.find((p) => p === e.pattern) ?? 'calm'}` : e.kind);

/**
 * The exercise that has helped most: highest share of "Yes" among answered tries (at least MIN_ANSWERS answers, more than half Yes),
 * ties go to more answers, then to the most recently used. No answers yet (or nothing helped) = calm 5/5.
 */
export function bestExercise(entries: CalmEntry[]): Suggestion {
  const stats = new Map<string, { s: Suggestion; yes: number; n: number; last: string }>();
  for (const e of entries) {
    if (e.deletedAt || e.helped == null) continue;
    const k = keyOf(e);
    const cur = stats.get(k) ?? { s: { kind: e.kind, pattern: e.kind === 'breathing' ? PATTERN_IDS.find((p) => p === e.pattern) ?? 'calm' : 'calm', personal: true }, yes: 0, n: 0, last: '' };
    cur.n++; if (e.helped) cur.yes++;
    const at = `${e.date} ${e.time ?? ''}`;
    if (at > cur.last) cur.last = at;
    stats.set(k, cur);
  }
  const ranked = [...stats.values()].filter((x) => x.n >= MIN_ANSWERS && x.yes / x.n > 0.5)
    .sort((a, b) => b.yes / b.n - a.yes / a.n || b.n - a.n || b.last.localeCompare(a.last));
  return ranked[0]?.s ?? FALLBACK;
}
