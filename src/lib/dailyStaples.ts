import type { Entity, FoodLogEntry, MealSlot, SupplementStackItem } from './db/entities.ts';

/**
 * Daily food staples: a food she wants one tap a day ("1 Brazil nut a day"). The definition is a tiny synced record in the `settings` store
 * (`staple:<key>`, like favourites), the tick is the ordinary food-log entry of that food, so Today and Nutrition always show the same thing.
 * To add another staple later, add a line to DAILY_STAPLES (a food id from the bundled database, grams per piece, the meal it is logged in).
 */
export interface StapleDef {
  key: string; foodId?: string; meal: MealSlot;
  /** weight of one piece, in grams (used when foodId is set) */
  pieceGrams: number; defaultPieces: number;
  /** on for everyone until she removes it (the first staple was asked for) */
  defaultOn: boolean;
  en: string; hr: string;
  custom?: boolean;
  /** a nutrient the Why? and the "a lot" line are about */
  nutrient?: { key: 'se'; label: { en: string; hr: string }; /** more than this many pieces a day gets the quiet line */ lotFrom: number };
}

export const DAILY_STAPLES: readonly StapleDef[] = [
  // USDA SR Legacy "Nuts, brazilnuts, dried, unblanched" (u-170569): 1 kernel = 5 g, selenium 1920 ug / 100 g (about 96 ug a nut; it varies a lot)
  { key: 'brazil-nut', foodId: 'u-170569', meal: 'snack', pieceGrams: 5, defaultPieces: 1, defaultOn: true, en: 'Brazil nut', hr: 'Brazilski orah', nutrient: { key: 'se', label: { en: 'selenium', hr: 'selen' }, lotFrom: 3 } },
  // Cold-pressed pumpkin seed oil (1 tbsp = 14 g)
  { key: 'pumpkin-seed-oil', foodId: 'hr-pumpkin-seed-oil', meal: 'snack', pieceGrams: 14, defaultPieces: 1, defaultOn: true, en: 'Spoon of pumpkin seed oil', hr: 'Žlica bučinog ulja' },
];

export const stapleDef = (key: string): StapleDef | undefined => DAILY_STAPLES.find((s) => s.key === key);

/** The saved choice for one staple. No record = the default. `on: false` is a removal that merges across devices. */
export interface StapleRecord extends Entity {
  staple: string; on: boolean; pieces: number; at: string;
  custom?: boolean; label?: string; foodId?: string; meal?: MealSlot; pieceGrams?: number;
}
export const stapleRecordId = (key: string) => `staple:${key}`;

export interface StapleState { def: StapleDef; on: boolean; pieces: number }
export function stapleStates(records: readonly StapleRecord[]): StapleState[] {
  const builtIn = DAILY_STAPLES.map((def) => {
    const r = records.find((x) => x.id === stapleRecordId(def.key) && !x.deletedAt);
    const pieces = r && r.pieces >= 1 && r.pieces <= 10 ? Math.round(r.pieces) : def.defaultPieces;
    const label = r?.label?.trim();
    const resolved = label ? { ...def, en: label, hr: label } : def;
    return { def: resolved, on: r ? r.on : def.defaultOn, pieces };
  });
  const builtInKeys = new Set(DAILY_STAPLES.map((d) => d.key));
  const custom = records
    .filter((r) => !r.deletedAt && r.custom && r.on && !builtInKeys.has(r.staple) && (r.label ?? '').trim())
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((r) => {
      const label = r.label!.trim();
      const pieces = r.pieces >= 1 && r.pieces <= 10 ? Math.round(r.pieces) : 1;
      const def: StapleDef = {
        key: r.staple,
        foodId: r.foodId,
        meal: r.meal ?? 'snack',
        pieceGrams: r.pieceGrams && r.pieceGrams > 0 ? r.pieceGrams : 10,
        defaultPieces: 1,
        defaultOn: true,
        en: label,
        hr: label,
        custom: true,
      };
      return { def, on: true, pieces };
    });
  return [...builtIn, ...custom];
}

/** Today's live entries of the staple's food: the tick is "at least one". */
export function entriesOfStaple(entries: readonly FoodLogEntry[], def: StapleDef): FoodLogEntry[] {
  if (!def.foodId) return [];
  return entries.filter((e) => !e.deletedAt && e.foodRef?.kind === 'food' && e.foodRef.id === def.foodId);
}

/** How many pieces were logged that day (an entry without a count counts by weight). */
export function piecesLogged(entries: readonly FoodLogEntry[], def: StapleDef): number {
  return Math.round(entriesOfStaple(entries, def).reduce((n, e) => n + (e.pieces && e.pieces > 0 ? e.pieces : e.grams / def.pieceGrams), 0) * 10) / 10;
}

/** The quiet "that's a lot" line: only when the staple has a nutrient to be careful about and she logged that many or more. */
export const isALot = (def: StapleDef, pieces: number): boolean => !!def.nutrient && pieces >= def.nutrient.lotFrom;

/** Supplements she currently takes whose label lists selenium (name or an active). */
export function supplementsWith(nutrientWord: RegExp, stack: readonly SupplementStackItem[]): SupplementStackItem[] {
  return stack.filter((s) => !s.deletedAt && !s.stoppedOn && !s.ranOutAt && (nutrientWord.test(s.name) || (s.actives ?? []).some((a) => nutrientWord.test(a.name))));
}
export const SELENIUM = /selen/i;
