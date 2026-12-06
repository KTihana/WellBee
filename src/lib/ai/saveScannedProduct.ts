import i18n from '../../i18n';
import { logService, useToast } from '../log';
import { cacheProduct } from '../barcode/cache.ts';
import { ownProduct, ownValid } from '../../features/nutrition/ownFood.ts';
import { createOnShelfRecord, type AddedProduct } from '../../features/products/actions.ts';
import { fullName, type ProductDraft } from '../../features/products/draft.ts';
import { saveItem as saveSupplementItem } from '../../features/supplements/actions.ts';
import { addStock, stockFor } from '../../features/inventory/actions.ts';
import { itemLabel } from '../inventory/names.ts';
import { dayKeyOf } from '../../features/nutrition/diary.ts';
import type { ScannedProduct } from './productScanner.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;

/**
 * Save a reviewed ScannedProduct straight into the right WellBee domain store
 * (Skincare shelf, Hair care shelf, Supplements stack + stock, Teeth shelf, or Pantry + custom food).
 */
export async function saveScannedProduct(p: ScannedProduct): Promise<{ ok: boolean; added?: AddedProduct }> {
  const name = p.name.trim();
  if (!name) return { ok: false };

  if (p.domain === 'skin' || p.domain === 'hair' || p.domain === 'teeth') {
    const type = p.domain === 'skin'
      ? (p.skinType || 'other')
      : p.domain === 'hair'
        ? (p.hairType || 'shampoo')
        : (p.teethType || 'toothpaste');
    const draft: ProductDraft = {
      name,
      type,
      info: {
        brand: p.brand.trim() || undefined,
        type,
        ingredients: p.ingredients.length ? p.ingredients : undefined,
        ingredientsUrl: p.ingredients.length ? '' : undefined,
        storage: p.domain !== 'teeth' && p.storage === 'fridge' ? 'fridge' : undefined,
        ...(p.domain === 'skin' && p.spf ? { spf: p.spf, spfPlus: p.spfPlus || undefined, uva: p.uva.trim() || undefined } : {}),
        ...(p.directions.trim() ? { directions: p.directions.trim() } : {}),
        ...(p.timesPerWeek && p.timesPerWeek > 0 && p.timesPerWeek < 6.5 ? { timesPerWeek: p.timesPerWeek } : {}),
        ...(p.domain === 'teeth' && p.teethType === 'interdental' && p.size.trim() ? { size: p.size.trim() } : {}),
      },
    };
    const r = await createOnShelfRecord(p.domain, draft, {
      paoMonths: p.domain !== 'teeth' && p.paoMonths ? Math.round(p.paoMonths) : undefined,
    });
    useToast.getState().show(t('prod.onShelf', { name: fullName(name, draft.info.brand) }), r.undo);
    return { ok: true, added: r.product };
  }

  if (p.domain === 'supplement') {
    const label = p.brand.trim() && !name.toLowerCase().includes(p.brand.trim().toLowerCase())
      ? `${p.brand.trim()} ${name}`
      : name;
    await saveSupplementItem(
      null,
      {
        name: label,
        dose: p.dose && p.dose > 0 ? p.dose : 1,
        doseUnit: p.doseUnit.trim() || 'mg',
        slot: p.slot,
        count: p.packSize && p.packSize > 0 ? Math.round(p.packSize) : null,
        pack: p.packSize && p.packSize > 0 ? Math.round(p.packSize) : null,
      },
      {
        form: p.form.trim() || undefined,
        reason: p.hasGelatin ? (p.gelatinNote.trim() || 'Contains gelatin') : (p.notes.trim() || undefined),
      },
    );
    return { ok: true };
  }

  // Pantry / Food
  const displayName = p.brand.trim() && !name.toLowerCase().includes(p.brand.trim().toLowerCase())
    ? `${p.brand.trim()} ${name}`
    : name;
  const base = stockFor({
    name: displayName,
    brand: p.brand.trim() || undefined,
    quantity: p.quantity && p.quantity > 0 ? p.quantity : 1,
    unit: p.unit || 'pcs',
  }, dayKeyOf());
  const r = await logService('inventory').create({
    ...base,
    location: p.location || base.location,
    note: p.notes.trim() || undefined,
  });

  // Also cache nutrition facts as a custom food so it's immediately searchable in Nutrition Diary!
  if (p.kcalPer100 != null && p.kcalPer100 > 0) {
    const ownInput = {
      name: displayName,
      kcal: p.kcalPer100,
      protein: p.proteinPer100,
      carbs: p.carbsPer100,
      fat: p.fatPer100,
      basis: 'per100' as const,
    };
    if (ownValid(ownInput)) {
      try {
        await cacheProduct(ownProduct(ownInput).draft);
      } catch {
        /* Pantry item still saved */
      }
    }
  }

  const placeLabel = t(`inv.${r.record.location ?? 'pantry'}`).toLowerCase();
  useToast.getState().show(t('inv.added', { name: itemLabel(r.record.name), place: placeLabel }), r.undo);
  return { ok: true };
}

export { addStock };
