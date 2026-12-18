import i18n from '../../i18n';
import { logService, useToast } from '../log';
import { cacheProduct } from '../barcode/cache.ts';
import type { ProductDraft as BarcodeProductDraft } from '../barcode/product.ts';
import { normalizeBarcode } from '../barcode/validate.ts';
import { ownProduct, ownValid } from '../../features/nutrition/ownFood.ts';
import { createOnShelfRecord, type AddedProduct } from '../../features/products/actions.ts';
import { fullName, type ProductDraft } from '../../features/products/draft.ts';
import { saveItem as saveSupplementItem } from '../../features/supplements/actions.ts';
import { addStock, stockFor } from '../../features/inventory/actions.ts';
import { addTea } from '../../features/teas/actions.ts';
import { inferTeaMeta } from '../teas/catalog.ts';
import { itemLabel } from '../inventory/names.ts';
import { dayKeyOf } from '../../features/nutrition/diary.ts';
import type { ScannedProduct } from './productScanner.ts';

const t = (k: string, o: Record<string, unknown> = {}) => i18n.t(k, o) as string;

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Build a local barcode database entry (`ProductDraft`) when an AI-scanned food product has a valid retail barcode.
 * Next time the user scans that barcode, `lookupBarcode` resolves it immediately from this device's database.
 */
export function buildFoodBarcodeDraft(p: ScannedProduct): BarcodeProductDraft | null {
  const name = p.name.trim();
  const norm = normalizeBarcode(p.barcode ?? '');
  if (!name || !norm) return null;

  const nutrients: BarcodeProductDraft['nutrients'] = {};
  if (p.kcalPer100 != null && Number.isFinite(p.kcalPer100) && p.kcalPer100 >= 0) nutrients.kcal = r1(p.kcalPer100);
  if (p.proteinPer100 != null && Number.isFinite(p.proteinPer100) && p.proteinPer100 >= 0) nutrients.protein = r1(p.proteinPer100);
  if (p.carbsPer100 != null && Number.isFinite(p.carbsPer100) && p.carbsPer100 >= 0) nutrients.carbs = r1(p.carbsPer100);
  if (p.fatPer100 != null && Number.isFinite(p.fatPer100) && p.fatPer100 >= 0) nutrients.fat = r1(p.fatPer100);

  const packG = (p.unit === 'g' || p.unit === 'ml') && p.quantity != null && p.quantity > 0
    ? Math.round(p.quantity * 10) / 10
    : undefined;

  return {
    code: norm.code,
    name,
    ...(p.brand.trim() ? { brand: p.brand.trim() } : {}),
    nutrients,
    ...(packG ? { packG } : {}),
    ...(p.hasGelatin ? { vegDoubt: 'gelatin' as const } : {}),
    source: 'manual',
  };
}

async function cacheFoodNutrition(p: ScannedProduct, displayName: string): Promise<void> {
  const barcodeDraft = buildFoodBarcodeDraft(p);
  if (barcodeDraft) {
    try { await cacheProduct(barcodeDraft); } catch { /* non-blocking */ }
    return;
  }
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
      try { await cacheProduct(ownProduct(ownInput).draft); } catch { /* non-blocking */ }
    }
  }
}

/**
 * Save a reviewed ScannedProduct straight into the right WellBee domain store
 * (Skincare shelf, Hair care shelf, Supplements stack + stock, Teeth shelf, or Pantry + barcode/custom food).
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
        actives: p.actives.length ? p.actives : undefined,
        reason: p.hasGelatin ? (p.gelatinNote.trim() || 'Contains gelatin') : (p.notes.trim() || undefined),
        ...(p.kcalPer100 != null && p.kcalPer100 > 0 ? { kcalPer100: p.kcalPer100 } : {}),
        ...(p.proteinPer100 != null && p.proteinPer100 >= 0 ? { proteinPer100: p.proteinPer100 } : {}),
        ...(p.carbsPer100 != null && p.carbsPer100 >= 0 ? { carbsPer100: p.carbsPer100 } : {}),
        ...(p.fatPer100 != null && p.fatPer100 >= 0 ? { fatPer100: p.fatPer100 } : {}),
      },
    );
    await cacheFoodNutrition(p, label);
    return { ok: true };
  }

  if (p.domain === 'tea') {
    const inferred = inferTeaMeta(name, p.teaType);
    const form = p.teaForm ?? (p.unit === 'bags' ? 'bags' : inferred.form);
    const unit = p.unit === 'bags' || p.unit === 'g' || p.unit === 'pcs'
      ? p.unit
      : form === 'bags' ? 'bags' : undefined;
    await addTea({
      name,
      brand: p.brand.trim() || undefined,
      barcode: p.barcode.trim() || undefined,
      quantity: p.quantity && p.quantity > 0 ? p.quantity : undefined,
      unit,
      tea: {
        ...inferred,
        teaType: p.teaType ?? inferred.teaType,
        form,
        caffeine: p.teaCaffeine ?? inferred.caffeine,
        tempC: p.tempC ?? inferred.tempC,
        steepSec: p.steepSec ?? inferred.steepSec,
        origin: p.origin?.trim() || undefined,
        tastingNotes: p.tastingNotes?.trim() || p.notes.trim() || undefined,
      },
    });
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

  // Save to the local barcode database when a valid barcode was noticed (so next time scanning the barcode finds it instantly),
  // otherwise cache nutrition facts as a custom food so it's immediately searchable in Nutrition Diary!
  await cacheFoodNutrition(p, displayName);

  const placeLabel = t(`inv.${r.record.location ?? 'pantry'}`).toLowerCase();
  useToast.getState().show(t('inv.added', { name: itemLabel(r.record.name), place: placeLabel }), r.undo);
  return { ok: true };
}

export { addStock };
