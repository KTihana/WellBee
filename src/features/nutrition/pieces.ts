import type { Food } from '../../lib/foods/types.ts';

/** One natural piece of a food (an egg, a chocolate, a biscuit, a slice). Grams stay the source of truth everywhere. */
export interface PieceInfo { grams: number; /** naturally counted: opens in pieces mode */ counted: boolean }

/**
 * Curated piece weights where the database has none or a wrong one. Every entry is cited in docs/food-sources.md ("Piece weights").
 * Never add a weight without a source.
 */
export const CURATED_PIECES: Record<string, { grams: number; counted: boolean }> = {
  // Ferrero Rocher (Open Food Facts product 8000500032237): label 200 g box = 16 pieces, so 12.5 g per piece (Ferrero).
  'off-8000500032237': { grams: 12.5, counted: true },
  // Bananas, raw (USDA SR Legacy 173944): 1 medium (7" to 7-7/8" long) = 118 g; the build keeps only the first 4 portions and drops it.
  'u-173944': { grams: 118, counted: true },
  /*
   * Foods without household portions (USDA Foundation Foods, FDC 2.7M/2.3M ids) get the weight USDA publishes for the same food in SR Legacy
   * (the sibling's "1 medium" / "1 fruit" portion, which is in this DB: id in brackets). Listed in docs/food-sources.md.
   */
  ...Object.fromEntries(([
    // apples, with skin, 1 medium (3" dia): 182 g (u-171688); gala 172 g (u-168204); fuji 192 g (u-167793)
    ['u-1750340', 192], ['u-1750341', 172], ['u-1750343', 182], ['u-1750342', 182], ['u-1750339', 182],
    // tomato red ripe raw, 1 medium 123 g (u-170456, same USDA medium tomato)
    ['u-170457', 123],
    // kiwifruit, 1 fruit without skin (2" dia) 69 g (SR Legacy 168153)
    ['u-327046', 69], ['u-2710831', 69],
    // carrots, raw, 1 medium 72 g (u-170393)
    ['u-2258586', 72],
    // onions raw: yellow 1 onion edible 143 g and red 197 g (both in this DB), white = SR onions raw 1 medium 150 g (u-170000)
    ['u-790646', 143], ['u-790577', 197], ['u-1104962', 150],
    // peppers, sweet, raw, 1 medium 164 g (u-170108, u-170427)
    ['u-2258590', 164], ['u-2258588', 164], ['u-2258591', 164],
    // strawberries raw 1 medium (1-1/4" dia) 12 g (SR Legacy 167762); sweet cherries 1 cherry 8 g (u-171719)
    ['u-2346409', 12], ['u-171719', 8], ['u-2346399', 8],
    // zucchini, 1 medium 196 g (u-169291); garlic 1 clove 3 g (SR Legacy 169230); white mushrooms 1 medium 18 g (u-169251)
    ['u-2685568', 196], ['u-1104647', 3], ['u-1999629', 18], ['u-2003601', 18],
    // pears, 1 medium 178 g (u-169118); plums 1 fruit (2-1/8" dia) 66 g (u-169949); apricots 1 fruit 35 g (u-171697); avocado, California 1 fruit 136 g (u-171706)
    ['u-2710836', 178], ['u-2710837', 66], ['u-2710815', 35], ['u-2710824', 136],
    // dates (1 date, pitted): medjool 24 g (u-168191), deglet noor 7 g (u-171726); olives 1 olive 3 g (u-169096, u-332791); brown-rice cakes 1 cake 9 g (u-168855, u-169679, u-167967)
    ['u-168191', 24], ['u-171726', 7], ['u-169096', 3], ['u-332791', 3], ['u-168855', 9], ['u-169679', 9], ['u-167967', 9],
    // wheat bagel 1 bagel 98 g (u-167533); french roll 1 roll 38 g (u-172795); egg dinner roll 1 roll (2-1/2" dia) 35 g (u-175027)
    ['u-167533', 98], ['u-172795', 38], ['u-175027', 35],
  ] as [string, number][]).map(([id, grams]) => [id, { grams, counted: true }])),
};

const MAX_PIECE_G = 250;
/** Portion labels that are not a single countable thing. */
const NOT_A_PIECE = /serving|nlea|package|\boz\b|loaf|crust|whole item|recipe|cubic|bar\s*\(\s*\d+(\.\d+)?\s*oz/i;
/** Kept small on purpose: USDA portions the build file classified as "other" that are really one countable item (qty 1). */
const OTHER_PIECE = /^1\s+(banana|egg|avocado|kiwi|plum|apricot|fig|muffin|pancake|waffle|tortilla|doughnut)\b/i;
/** Open Food Facts serving labels: "5 pieces (33 g)", "1 cookie (10 g)", "12.2 g (1 biscuit)". */
const OFF_COUNT_FIRST = /^\s*(\d+(?:[.,]\d+)?)\s*(?:pieces?|cookies?|biscuits?|bars?|chocolates?|pralines?)\b.*?\((\d+(?:[.,]\d+)?)\s*g\)/i;
const OFF_GRAMS_FIRST = /^\s*(\d+(?:[.,]\d+)?)\s*g\s*\(\s*(\d+(?:[.,]\d+)?)\s*(?:pieces?|cookies?|biscuits?|bars?|chocolates?|pralines?)\s*\)/i;
const num = (s: string) => Number(s.replace(',', '.'));
const round1 = (n: number) => Math.round(n * 10) / 10;

/** Grams of one piece taken from a label string, or null. */
export function pieceGramsFromLabel(label: string): number | null {
  const a = OFF_COUNT_FIRST.exec(label);
  if (a) { const n = num(a[1]), g = num(a[2]); return n > 0 && g > 0 ? round1(g / n) : null; }
  const b = OFF_GRAMS_FIRST.exec(label);
  if (b) { const g = num(b[1]), n = num(b[2]); return n > 0 && g > 0 ? round1(g / n) : null; }
  return null;
}

const sane = (g: number | null): g is number => g != null && g >= 1 && g <= MAX_PIECE_G;
const COUNTED_CATS: Food['category'][] = ['sweets', 'snacks', 'baked'];

/**
 * Piece weight for a food, or null (then grams only, no toggle): (1) curated; (2) USDA household portions
 * (piece/slice, "medium" preferred, else the first single item); (3) Open Food Facts serving labels naming pieces.
 * "Counted" (opens in pieces mode): curated flag, eggs, fruit, slices, and small sweets/snacks/baked items.
 */
export function pieceInfo(food: Food): PieceInfo | null {
  const cur = CURATED_PIECES[food.id];
  if (cur) return cur;
    const singles: { g: number; slice: boolean; medium: boolean }[] = [];
  for (const p of food.portions) {
    if (!(p.grams > 0) || NOT_A_PIECE.test(p.label)) continue;
    const slice = p.unit === 'slice';
    if (p.unit === 'piece' || slice) {
      const g = round1(p.grams / (p.qty > 0 ? p.qty : 1));
      if (sane(g)) singles.push({ g, slice, medium: /medium|regular/i.test(p.label) });
    } else if (p.unit === 'other' && p.qty === 1 && OTHER_PIECE.test(p.label)) {
      if (sane(p.grams)) singles.push({ g: round1(p.grams), slice: false, medium: false });
    } else if (p.unit === 'serving') {
      const g = pieceGramsFromLabel(p.label);
      if (sane(g)) singles.push({ g, slice: false, medium: false });
    }
  }
  const best = singles.find((s) => s.medium) ?? singles[0] ?? null;
  if (!best) return null;
  const counted = food.category === 'egg' || food.category === 'fruit' || best.slice
    || (COUNTED_CATS.includes(food.category) && best.g <= 100) || food.source === 'off';
  return { grams: best.g, counted };
}

export type Unit = 'g' | 'piece';

/** Grams for a number of pieces (0.1 g precision). */
export const piecesToGrams = (pieces: number, perPiece: number): number => round1(pieces * perPiece);
/** Pieces for a gram amount, to the nearest half piece (never below 0.5). */
export const gramsToPieces = (grams: number, perPiece: number): number => Math.max(0.5, Math.round((grams / perPiece) * 2) / 2);

/**
 * Unit to open with. Her last choice for this food wins (one-tap repeats); otherwise pieces for naturally counted
 * foods, else grams. Foods without a piece weight are always grams.
 */
export function defaultUnit(info: PieceInfo | null, last?: Unit): Unit {
  if (!info) return 'g';
  return last ?? (info.counted ? 'piece' : 'g');
}

/** Grams per piece of a logged entry (from its own snapshot, so it survives DB rebuilds), or null for gram entries. */
export const entryPieceGrams = (e: { grams: number; unit?: string; pieces?: number }): number | null => (e.unit === 'piece' && e.pieces && e.pieces > 0 && e.grams > 0 ? e.grams / e.pieces : null);

/** Short amount text for lists: "2 pieces" (HR "2 kom") when logged by count, else "25 g". */
export function amountText(e: { grams: number; unit?: string; pieces?: number }, t: (k: 'food.pieces', o: { count: number }) => string): string {
  return entryPieceGrams(e) ? t('food.pieces', { count: e.pieces ?? 0 }) : `${Math.round(e.grams)}\u00a0g`;
}
