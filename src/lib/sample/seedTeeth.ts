import type { DateKey } from '../db/entities.ts';
import type { Bleeding, GumChip, TeethSlot, TeethStep } from '../db/teeth-entities.ts';
import type { repos } from '../db/repos.ts';
import { addDays } from '../recurrence.ts';

/** The RNG of `rng()` in seed.ts (only what is used here). */
interface Rng { next: () => number; int: (lo: number, hi: number) => number; chance: (p: number) => boolean }
type Db = Pick<typeof repos, 'teethShelf' | 'teethLog'>;
const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Sample data for Teeth & gums: a shelf, then `days` days (default 180) of ticks with their times, bleeding answered on the brushing and interdental steps
 * (the interdental bleeding settles over the months, brushing bleeds less), now and then a gum chip. Deterministic for a given RNG.
 */
export async function seedTeeth(r: Rng, db: Db, opts: { today: DateKey; days?: number; /** free-text values in the app language (names of the sample products) */ L?: (en: string, hr: string) => string }): Promise<void> {
  const days = opts.days ?? 180, L = opts.L ?? ((en: string) => en);
  for (const [name, type, brand] of [[L('Total', 'Total'), 'toothpaste', 'Colgate'], [L('Soft-Picks Advanced', 'Soft-Picks Advanced'), 'interdental', 'GUM (Sunstar)'], [L('Interdental brush', 'Interdentalna četkica'), 'interdental', 'TePe'], [L('Satin Floss', 'Satin Floss'), 'floss', 'Oral-B'], [L('Pro 1 electric brush', 'Pro 1 električna četkica'), 'brush', 'Oral-B'], [L('Cool Mint', 'Cool Mint'), 'mouthwash', 'Listerine']] as const) {
    const p = await db.teethShelf.put({ name, type, info: { brand, ...(type === 'interdental' ? { size: '0.6' } : {}) }, ...(type === 'brush' ? { openedOn: addDays(opts.today, -28) } : {}) } as never);
    // the brush was replaced three times in six months ("New one today"): the last one 28 days ago
    if (type === 'brush') for (const off of [-170, -86, -28]) { const date = addDays(opts.today, off); await db.teethLog.put({ kind: 'replace', date, at: new Date(`${date}T08:15:00`).toISOString(), productId: p.id, productType: 'brush', name } as never); }
  }
  const put = (date: DateKey, slot: TeethSlot, step: TeethStep, h: number, bleeding?: Bleeding) =>
    db.teethLog.put({ kind: 'tick', date, slot, step, at: new Date(`${date}T${pad(h)}:${pad(r.int(0, 59))}:00`).toISOString(), ...(bleeding ? { bleeding } : {}), ...(step === 'brush' && r.chance(0.3) ? { seconds: 120 } : {}) } as never);
  for (let i = 0; i < days; i++) {
    const date = addDays(opts.today, i - days + 1);
    const progress = i / days; // 0 = six months ago, 1 = today
    const answer = (p: number): Bleeding | undefined => (r.chance(0.85) ? (r.chance(p) ? (r.chance(0.2) ? 'lot' : 'little') : 'none') : undefined); // about 1 in 7 answers skipped = unknown
    if (r.chance(0.9)) { await put(date, 'am', 'brush', 7, answer(0.22 - 0.12 * progress)); if (r.chance(0.7)) await put(date, 'am', 'tongue', 7); }
    const evening = r.chance(0.88);
    if (evening) {
      if (r.chance(0.6 + 0.35 * progress)) await put(date, 'pm', 'interdental', 21, answer(0.7 - 0.55 * progress));
      await put(date, 'pm', 'brush', 21, answer(0.25 - 0.13 * progress));
      if (r.chance(0.6)) await put(date, 'pm', 'tongue', 21);
    }
    if (r.chance(0.35)) await put(date, 'mid', r.chance(0.6) ? 'mouthwash' : 'salt', 14);
    if (evening && r.chance(0.2)) await db.teethLog.put({ id: `gum:${date}`, kind: 'gum', date, chips: [r.chance(0.5) ? 'tender' : 'taste'] as GumChip[] } as never);
  }
}
