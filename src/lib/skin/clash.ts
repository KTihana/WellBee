import type { SkinProduct } from '../db/entities.ts';
import type { Pregnancy } from './plan.ts';
import { clashPairs, facetsOf } from './layering.ts';

export type ClashId = 'retinoidAcid' | 'retinoidBpo' | 'pregRetinoid' | 'pregAcid';
/** note = a heads-up that the plan already handles; warn = needs her attention. */
export interface Clash { id: ClashId; level: 'note' | 'warn' }

const PAIR_ID = { clashRetinoidAcid: 'retinoidAcid', clashRetinoidBpo: 'retinoidBpo' } as const;

/**
 * Clashes among products. `together` = used in the same routine (a night's steps); otherwise the whole shelf, where a pair that the plan
 * keeps on different nights is only a note (retinoid and acid by the night plan, retinoid and benzoyl peroxide by `forNight`).
 * Pregnancy: retinoids are unsafe, strong acids need a doctor's word (sources: layering.ts RULE_SOURCES).
 * Only pairs with a source are flagged (vitamin C with a retinoid or acid is not: no reliable source).
 */
export function findClashes(products: readonly SkinProduct[], pregnancy: Pregnancy = 'off', together = false): Clash[] {
  const out: Clash[] = clashPairs(products).map((p) => ({ id: PAIR_ID[p], level: together ? 'warn' as const : 'note' as const }));
  const f = products.map(facetsOf);
  if (pregnancy !== 'off' && f.some((s) => s.has('retinoid'))) out.push({ id: 'pregRetinoid', level: 'warn' });
  if (pregnancy !== 'off' && f.some((s) => s.has('acid'))) out.push({ id: 'pregAcid', level: 'warn' });
  return out;
}
