import type { InventoryItem, SupplementStackItem } from '../db/entities.ts';
import { perDay, unitsPerTick } from './stock.ts';

/** Powders are counted in grams: the dose is "5 g" and the tub is "300 g". An optional scoop ("1 scoop = 5 g") is a way to say and step the dose, never a second unit. */
type Doseish = Pick<SupplementStackItem, 'dose' | 'doseUnit'> & { scoopG?: number };
export const isGrams = (s: Pick<SupplementStackItem, 'doseUnit'>): boolean => s.doseUnit.trim().toLowerCase() === 'g';

const hrPlural = (n: number): 0 | 1 | 2 => { const m10 = n % 10, m100 = n % 100; return m10 === 1 && m100 !== 11 ? 0 : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 1 : 2; };

/** "1 scoop (5 g)" / HR "1 mjerica (5 g)"; null when it is not a gram dose, there is no scoop size, or the dose is not a whole or half scoop. */
export function scoopLabel(s: Doseish, lang: string): string | null {
  if (!isGrams(s) || !(s.dose > 0) || !(s.scoopG && s.scoopG > 0)) return null;
  const n = s.dose / s.scoopG;
  if (!Number.isInteger(n * 2)) return null;
  const word = lang.startsWith('hr') ? ['mjerica', 'mjerice', 'mjerica'][Number.isInteger(n) ? hrPlural(n) : 1] : n === 1 ? 'scoop' : 'scoops';
  return `${n} ${word} (${s.dose} g)`;
}

/** What one tap of + or - changes: a scoop for a powder with a scoop size, else 1 g (other units: 1). */
export const doseStep = (s: Pick<Doseish, 'doseUnit' | 'scoopG'>): number => (isGrams(s) && s.scoopG && s.scoopG > 0 ? s.scoopG : 1);

/** The stock is counted in grams (a powder tub): a tick takes the dose in grams; otherwise it takes what a tick uses (one pill, or "2 capsules" = 2). */
export const gramStock = (it: Pick<InventoryItem, 'unit'> | undefined): boolean => it?.unit === 'g';
export const takeOf = (s: Pick<Doseish, 'dose' | 'doseUnit'>, it: Pick<InventoryItem, 'unit'> | undefined): number => (gramStock(it) && isGrams(s) && s.dose > 0 ? s.dose : unitsPerTick(s));

/** What the stock goes down by in a day: the grams of the records when the tub is in grams, else the pack units of their ticks. */
export function stockPerDay(records: readonly (Doseish & { timesOfDay: readonly unknown[] })[], it: Pick<InventoryItem, 'unit'> | undefined): number {
  const pills = records.reduce((n, r) => n + perDay(r), 0);
  if (!gramStock(it)) return pills;
  const g = records.reduce((n, r) => n + (isGrams(r) && r.dose > 0 ? r.dose : 0), 0);
  return g > 0 ? g : pills;
}
