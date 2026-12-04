import { fitsDiet, type Diet } from '../../lib/diet.ts';
import { getFood, type Food } from '../../lib/foods';
import { nutrientsFor } from '../../lib/foods/totals.ts';
import type { DateKey, MealSlot } from '../../lib/db/entities.ts';
import { defaultGrams, displayFood, entryFromFood, foodName, type Lang } from './foodEntry.ts';
import type { NewFoodEntry } from './diary.ts';
import { DISH_LABELS } from './photoLabels.ts';
import { pieceInfo, piecesToGrams } from './pieces.ts';

/** One model guess: the Food-101 label and its probability (0..1). */
export interface Guess { label: string; p: number }
/** One food of a suggestion with the amount that would be logged (`pieces` when a counted food opens as one piece). */
export interface Part { food: Food; grams: number; pieces?: number }
/** What the sheet shows for one dish: one row, one tap logs all `parts` as one meal (one Undo). */
export interface Suggestion { label: string; /** probability among the vegetarian guesses (renormalised) */ p: number; name: string; query: string; parts: Part[]; kcal: number }
export interface Suggested { picks: Suggestion[]; /** the photo looks like meat or fish: show plain search, no rows */ meat: boolean }

const SHOWN = 3;
/** Meat or fish is "confident" when the best guess is such a dish at this probability, or they hold this much of the top guesses. */
export const MEAT_TOP = 0.5;
export const MEAT_MASS = 0.6;

/** Softmax of raw model scores -> probabilities. */
export function softmax(logits: ArrayLike<number>): number[] {
  let max = -Infinity;
  for (let i = 0; i < logits.length; i++) if (logits[i] > max) max = logits[i];
  const e = Array.from({ length: logits.length }, (_, i) => Math.exp(logits[i] - max));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / sum);
}

/** Best guesses first (ties keep the lower index), at most `n`. */
export function topGuesses(probs: ArrayLike<number>, labels: ArrayLike<string>, n = 10): Guess[] {
  return Array.from({ length: probs.length }, (_, i) => ({ label: labels[i], p: probs[i], i }))
    .sort((a, b) => b.p - a.p || a.i - b.i).slice(0, n).map(({ label, p }) => ({ label, p }));
}

/** Meat and fish dishes out, the rest renormalised to sum 1 (ranking order kept). `meat` = confident meat or fish. */
export function vegetarianGuesses(guesses: Guess[]): { guesses: Guess[]; meat: boolean } {
  const known = guesses.filter((g) => DISH_LABELS[g.label]);
  const veg = known.filter((g) => DISH_LABELS[g.label].veg);
  const total = known.reduce((a, g) => a + g.p, 0);
  const vegSum = veg.reduce((a, g) => a + g.p, 0);
  const top = known[0];
  const meat = known.length > 0 && ((!DISH_LABELS[top.label].veg && top.p >= MEAT_TOP) || (total > 0 && (total - vegSum) / total >= MEAT_MASS));
  return { guesses: veg.map((g) => ({ label: g.label, p: vegSum > 0 ? g.p / vegSum : 0 })), meat };
}

/** Piece weight when the food is naturally counted (1 piece), else the usual portion in grams. */
export function defaultAmount(food: Food, last?: number): { grams: number; pieces?: number } {
  const info = pieceInfo(food);
  if (info?.counted) return { grams: piecesToGrams(1, info.grams), pieces: 1 };
  return { grams: defaultGrams(food, last) };
}

const kcalOf = (parts: Part[]): number => Math.round(parts.reduce((a, p) => a + (nutrientsFor(p.food, p.grams).kcal ?? 0), 0));

/**
 * Top 3 distinct vegetarian suggestions. Meat and fish dishes are dropped first and the rest renormalised; when the photo is confidently
 * meat or fish there are no rows (the sheet just shows search). A dish that logs exactly the same foods as one already shown is skipped
 * (risotto and fried rice are different; two dishes mapped to one ready-made food are not). Never filtered by confidence: low scores
 * still show their best three, a dish with a missing database id is skipped.
 */
export async function suggest(guesses: Guess[], lang: Lang, last: Map<string, number> = new Map(), lookup: (id: string) => Promise<Food | null> = getFood, diet: Diet = 'vegetarian'): Promise<Suggested> {
  const v = vegetarianGuesses(guesses);
  if (v.meat) return { picks: [], meat: true };
  const picks: Suggestion[] = [];
  const seen = new Set<string>();
  for (const g of v.guesses) {
    if (picks.length >= SHOWN) break;
    const d = DISH_LABELS[g.label];
    const parts: Part[] = [];
    for (const [id, grams] of d.parts) {
      const food = await lookup(id);
      if (!food) continue;
      parts.push(grams ? { food, grams } : { food, ...defaultAmount(food, last.get(food.id)) });
    }
    if (!parts.length) continue;
    if (!fitsDiet(diet, parts.map((p) => ({ name: p.food.en, category: p.food.category, vegan: p.food.vegan })))) continue; // lacto/ovo/vegan: a dish with eggs or dairy is not shown
    const key = d.parts.map((p) => p[0]).join('+');
    if (seen.has(key)) continue;
    seen.add(key);
    picks.push({ label: g.label, p: g.p, name: parts.length === 1 ? displayFood(parts[0].food, lang) : lang === 'hr' ? d.hr : d.en, query: lang === 'hr' ? d.hr : d.en, parts, kcal: kcalOf(parts) });
  }
  return { picks, meat: false };
}

/** Prefill for "None of these": the best guess's name. */
export const fallbackQuery = (s: Suggestion[]): string => s[0]?.query ?? '';

/** The log entries for one tapped suggestion: one per ingredient, source 'photo', all in the same meal (logged together, one Undo). */
export const photoEntries = (s: Suggestion, meal: MealSlot, date: DateKey, time: string, lang: Lang): NewFoodEntry[] =>
  s.parts.map((p) => entryFromFood(p.food, p.grams, meal, date, time, foodName(p.food, lang), undefined, 'photo', p.pieces));
