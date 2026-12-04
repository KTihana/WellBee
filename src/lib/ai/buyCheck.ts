import type { InventoryItem, PregnancyMode, SkinProduct, SupplementStackItem } from '../db/entities.ts';
import type { HairProduct } from '../db/hair-entities.ts';
import type { TeethProduct } from '../db/teeth-entities.ts';
import type { ScannedProduct } from './productScanner.ts';

export interface BuyCheckResult {
  verdict: 'good' | 'caution' | 'skip';
  reasons: string[];
}

export interface BuyCheckContext {
  skin: readonly SkinProduct[];
  hair: readonly HairProduct[];
  supplements: readonly SupplementStackItem[];
  teeth: readonly TeethProduct[];
  inventory: readonly InventoryItem[];
  pregnancy: PregnancyMode;
}

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

function matchesName(existingName: string, existingBrand: string | undefined, candName: string, candBrand: string): boolean {
  const a = norm(`${existingBrand ?? ''} ${existingName}`);
  const b = norm(`${candBrand} ${candName}`);
  const bn = norm(candName);
  if (!bn || bn.length < 3) return false;
  return a === b || a.includes(bn) || bn.includes(norm(existingName));
}

/** Deterministic store-aisle "Should I buy this?" check against live WellBee shelves, routine actives & safety flags. */
export function evaluateBuyCheck(p: ScannedProduct, ctx: BuyCheckContext, lang: 'en' | 'hr' = 'en'): BuyCheckResult {
  const reasons: string[] = [];
  let severity: 0 | 1 | 2 = 0; // 0 = good, 1 = caution, 2 = skip
  const hr = lang === 'hr';

  const inciJoined = p.ingredients.join(' ').toLowerCase();

  // 1. Gelatin / animal-derived check (supplements & food)
  if (p.hasGelatin || /gelatin|želatin|zelatin|rindergelatine/i.test(inciJoined)) {
    severity = Math.max(severity, 1) as 0 | 1 | 2;
    reasons.push(
      p.gelatinNote ||
        (hr ? 'Sadrži želatinu — provjeri za vegetarijance.' : 'Contains gelatin — check if vegetarian.'),
    );
  }

  // 2. Pregnancy / trying safety
  if (ctx.pregnancy === 'pregnant' || ctx.pregnancy === 'trying') {
    const isRetinoid = p.domain === 'skin' && (p.skinType === 'retinoid' || /retinol|retinal|retinoate|adapalene|tretinoin/i.test(inciJoined));
    const isStrongAcid = p.domain === 'skin' && (p.skinType === 'aha' || /glycolic acid|salicylic acid/i.test(inciJoined));
    if (isRetinoid) {
      severity = 2;
      reasons.push(hr ? 'Sadrži retinoid — izbjegavati u trudnoći / planiranju trudnoće.' : 'Contains retinoid — avoid during pregnancy / trying to conceive.');
    } else if (isStrongAcid) {
      severity = Math.max(severity, 1) as 0 | 1 | 2;
      reasons.push(hr ? 'Sadrži kiseline (AHA/BHA) — provjeri s liječnikom u trudnoći.' : 'Contains exfoliating acids (AHA/BHA) — check with your doctor during pregnancy.');
    }
  }

  // 3. Duplicate / already on shelf
  if (p.domain === 'skin') {
    const active = ctx.skin.filter((x) => !x.ranOutAt);
    const dup = active.find((x) => matchesName(x.name, x.info?.brand, p.name, p.brand));
    if (dup) {
      severity = 2;
      reasons.push(hr ? `Već imaš na polici: ${dup.name}.` : `Already on your skincare shelf: ${dup.name}.`);
    } else if (['retinoid', 'aha', 'azelaic', 'vitc', 'spf'].includes(p.skinType)) {
      const sameType = active.filter((x) => x.type === p.skinType);
      if (sameType.length > 0) {
        severity = Math.max(severity, 1) as 0 | 1 | 2;
        reasons.push(
          hr
            ? `Već imaš ${sameType.length} proizvod(a) iste vrste (${sameType.map((x) => x.name).slice(0, 2).join(', ')}).`
            : `You already have ${sameType.length} active of this type (${sameType.map((x) => x.name).slice(0, 2).join(', ')}).`,
        );
      }
    }
    if (/parfum|fragrance|linalool|limonene/i.test(inciJoined)) {
      reasons.push(hr ? 'Sadrži mirise (Parfum) — pripazi ako je koža osjetljiva.' : 'Contains fragrance (Parfum) — heads up if skin is feeling sensitive.');
    }
  } else if (p.domain === 'hair') {
    const active = ctx.hair.filter((x) => !x.ranOutAt);
    const dup = active.find((x) => matchesName(x.name, x.info?.brand, p.name, p.brand));
    if (dup) {
      severity = 2;
      reasons.push(hr ? `Već imaš na polici za kosu: ${dup.name}.` : `Already on your hair shelf: ${dup.name}.`);
    }
  } else if (p.domain === 'supplement') {
    const active = ctx.supplements.filter((x) => !x.stoppedOn && !x.ranOutAt);
    const dup = active.find((x) => matchesName(x.name, undefined, p.name, p.brand));
    if (dup) {
      severity = 2;
      reasons.push(hr ? `Već uzimaš sličan suplement: ${dup.name}.` : `You already take a similar supplement: ${dup.name}.`);
    }
  } else if (p.domain === 'teeth') {
    const active = ctx.teeth.filter((x) => !x.ranOutAt);
    const dup = active.find((x) => matchesName(x.name, x.info?.brand, p.name, p.brand));
    if (dup) {
      severity = 2;
      reasons.push(hr ? `Već imaš na polici za zube: ${dup.name}.` : `Already on your teeth shelf: ${dup.name}.`);
    }
  } else if (p.domain === 'food') {
    const foods = ctx.inventory.filter((x) => x.kind === 'food');
    const dup = foods.find((x) => matchesName(x.name, x.brand, p.name, p.brand));
    if (dup) {
      severity = Math.max(severity, 1) as 0 | 1 | 2;
      reasons.push(hr ? `Već imaš u smočnici: ${dup.name} (${dup.quantity} ${dup.unit}).` : `Already in your pantry: ${dup.name} (${dup.quantity} ${dup.unit}).`);
    }
  }

  if (!reasons.length) {
    reasons.push(
      hr
        ? 'Nema duplikata ni sukoba s tvojom trenutnom rutinom.'
        : 'No duplicates or routine clashes found with your current shelves.',
    );
  }

  return {
    verdict: severity === 2 ? 'skip' : severity === 1 ? 'caution' : 'good',
    reasons,
  };
}

/** Load live WellBee context from IndexedDB and run evaluateBuyCheck. */
export async function runLiveBuyCheck(p: ScannedProduct, lang: 'en' | 'hr' = 'en'): Promise<BuyCheckResult> {
  const [{ logService }, { repos }] = await Promise.all([import('../log'), import('../db/repos.ts')]);
  const [skin, hair, supplements, teeth, inventory, profile] = await Promise.all([
    logService('skinShelf').list().catch(() => []),
    logService('hairShelf').list().catch(() => []),
    logService('supplements').list().catch(() => []),
    logService('teethShelf').list().catch(() => []),
    logService('inventory').list().catch(() => []),
    repos.profile.get('me').catch(() => undefined),
  ]);
  const pregnancy: PregnancyMode = profile?.pregnancyMode ?? 'off';
  return evaluateBuyCheck(p, { skin, hair, supplements, teeth, inventory, pregnancy }, lang);
}
