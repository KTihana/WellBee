import type { Food } from '../../lib/foods';
import { displayFood, foodName, type Lang } from './foodEntry.ts';

const fold = (s: string) => s.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
/** Singular-ish form so "oat" meets "oats" and "egg" meets "eggs". */
const stem = (s: string) => fold(s).split(' ').map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)).join(' ');
const PLAIN = /^(whole|plain|raw|fresh|cooked|boiled|unsweetened|regular|dry|low fat|lowfat)$/;
const UNPREPARED = /\b(unprepared|as purchased|dry mix|incomplete|powder)\b/i;

/** Own foods she added herself (id `bc-own-...`). */
export const isOwnFood = (f: Pick<Food, 'id'>) => f.id.startsWith('bc-own-');

/** The line under a food's name, or null when it only repeats the name: "Oat milk, unsweetened" over "Oat milk, unsweetened, plain, refrigerated" shows "plain, refrigerated". */
export function subtitleFor(title: string, full: string): string | null {
  const a = fold(title), b = fold(full);
  if (!b || a === b) return null;
  if (b.startsWith(a)) {
    const rest = full.slice(title.length).replace(/^[\s,;:-]+/, '').trim();
    return rest && fold(rest) ? rest : null;
  }
  return full;
}

/**
 * Order of the search results. Her own foods first, then favourites, then the plain everyday item (a name that is just the query: "Oats", "Milk, whole"),
 * then other basic foods by how simple their name is, and branded products last. Near-identical names (same short name) appear once, best first.
 * Recent entries are shown above the catalogue by the sheet itself.
 */
export function rankFoods(foods: readonly Food[], query: string, lang: Lang, favIds: readonly string[] = [], limit = 30): Food[] {
  const q = stem(query);
  const rank = (f: Food): [number, number, number, number, number] => {
    const title = displayFood(f, lang);
    const parts = fold(foodName(f, lang)).split(' ');
    const head = stem(title.split(',')[0]);
    const second = fold(title.split(',')[1] ?? '');
    const hasWord = q ? stem(title).split(' ').some((w) => w === q || (w.length > 3 && q.length > 3 && (w.startsWith(q) || q.startsWith(w) || w.replace(/(.)\1+/g, '$1') === q.replace(/(.)\1+/g, '$1')))) : false;
    const exact = stem(title) === q || (head === q && (title.split(',').length === 1 || PLAIN.test(second)));
    const headHit = head === q || head.startsWith(`${q} `) || hasWord;
    const tier = isOwnFood(f) ? 0 : favIds.includes(f.id) ? 1 : f.source === 'off' ? 5 : exact ? 2 : headHit ? 3 : 4;
    const unprep = UNPREPARED.test(f.en) ? 1 : 0;
    return [tier, unprep, title.split(',').length, title.length, parts.length];
  };
  const sorted = foods.map((f, i) => ({ f, i, r: rank(f) })).sort((a, b) => a.r[0] - b.r[0] || a.r[1] - b.r[1] || a.r[2] - b.r[2] || a.r[3] - b.r[3] || a.r[4] - b.r[4] || a.i - b.i);
  const seen = new Set<string>();
  const out: Food[] = [];
  for (const { f } of sorted) {
    const key = stem(displayFood(f, lang));
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(f);
    if (out.length >= limit) break;
  }
  return out;
}
