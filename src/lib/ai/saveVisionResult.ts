import i18n from '../../i18n';
import type { DateKey, MealSlot, NutrientMap } from '../db/entities.ts';
import { logCreate, logService, useToast } from '../log';
import { cacheProduct } from '../barcode/cache.ts';
import type { ProductDraft } from '../barcode/product.ts';
import { normalizeBarcode } from '../barcode/validate.ts';
import { logFoods } from '../../features/nutrition/actions.ts';
import { dayKeyOf, timeKeyOf, type NewFoodEntry } from '../../features/nutrition/diary.ts';
import { addToBuy } from '../../features/products/actions.ts';
import { addToList } from '../../features/inventory/actions.ts';
import { saveScannedProduct } from './saveScannedProduct.ts';
import { normalizeNutrientMap } from './nutrients.ts';
import type { ScannedProduct } from './productScanner.ts';
import type { ScannedHaul, ScannedLab, ScannedMeal } from './visionSuite.ts';

/** Log all checked meal components to Nutrition Diary with full macro + micronutrient breakdown. */
export async function saveScannedMeal(meal: ScannedMeal, slot: MealSlot, date: DateKey = dayKeyOf()): Promise<boolean> {
  const selected = meal.items.filter((i) => i.selected && i.name.trim());
  if (!selected.length) return false;
  const time = timeKeyOf();
  const entries: NewFoodEntry[] = selected.map((it) => {
    const extra = normalizeNutrientMap(it.extraNutrients as Record<string, unknown> | undefined);
    const nutrients: NutrientMap = {
      ...extra,
      kcal: Math.round(it.kcal),
      protein: it.protein,
      carbs: it.carbs,
      fat: it.fat,
    };
    if (it.fibre != null && it.fibre > 0) nutrients.fibre = it.fibre;
    if (it.iron != null && it.iron > 0) nutrients.fe = it.iron;
    if (it.b12 != null && it.b12 > 0) nutrients.b12 = it.b12;
    if (it.calcium != null && it.calcium > 0) nutrients.ca = it.calcium;
    if (it.zinc != null && it.zinc > 0) nutrients.zn = it.zinc;

    return {
      date,
      time,
      meal: slot,
      name: it.name.trim(),
      grams: it.grams,
      kcal: Math.round(it.kcal),
      nutrients,
      source: 'photo',
    };
  });
  const label = i18n.t('food.added', { name: meal.title.trim() || selected[0].name });
  const saved = await logFoods(entries, label);

  // If a valid retail barcode was noticed on a single packaged food item, save it to the local barcode DB
  // so scanning the barcode next time finds the product immediately.
  const normBarcode = normalizeBarcode(meal.barcode ?? '');
  if (saved.length > 0 && normBarcode && selected.length === 1 && selected[0].grams > 0) {
    const it = selected[0];
    const k = 100 / it.grams;
    const r1 = (n: number) => Math.round(n * 10) / 10;
    const nutrients: ProductDraft['nutrients'] = {
      kcal: r1(it.kcal * k),
      protein: r1(it.protein * k),
      carbs: r1(it.carbs * k),
      fat: r1(it.fat * k),
    };
    if (it.fibre != null && it.fibre > 0) nutrients.fibre = r1(it.fibre * k);
    if (it.iron != null && it.iron > 0) nutrients.fe = r1(it.iron * k);
    if (it.b12 != null && it.b12 > 0) nutrients.b12 = r1(it.b12 * k);
    if (it.calcium != null && it.calcium > 0) nutrients.ca = Math.round(it.calcium * k);
    if (it.zinc != null && it.zinc > 0) nutrients.zn = r1(it.zinc * k);

    const draft: ProductDraft = {
      code: normBarcode.code,
      name: (meal.title.trim() || it.name.trim()),
      nutrients,
      servingG: it.grams,
      source: 'manual',
    };
    try {
      await cacheProduct(draft);
    } catch {
      /* Meal entry is already logged */
    }
  }

  return saved.length > 0;
}

/** Save extracted blood test analyte rows as a new LabReport in Health > Labs. */
export async function saveScannedLab(lab: ScannedLab): Promise<boolean> {
  const rows = lab.results.filter((r) => r.selected && Number.isFinite(r.value));
  if (!rows.length) return false;
  const created = await logCreate(
    'labs',
    {
      date: lab.date || dayKeyOf(),
      lab: lab.lab.trim() || undefined,
      fasting: lab.fasting || undefined,
      note: lab.note.trim() || undefined,
      attachmentPhotoIds: [],
      results: rows.map((r) => ({
        analyte: r.analyte,
        value: r.value,
        unit: r.unit.trim(),
        ...(r.refLow != null ? { refLow: r.refLow } : {}),
        ...(r.refHigh != null ? { refHigh: r.refHigh } : {}),
        flag: r.flag,
      })),
    },
    i18n.t('scanner.labSaved', { count: rows.length }),
  );
  return Boolean(created);
}

/** Bulk-save all checked items from a Haul / Receipt / Shelfie scan across all 5 domains. */
export async function saveScannedHaul(haul: ScannedHaul): Promise<number> {
  const selected = haul.items.filter((i) => i.selected && i.name.trim());
  let count = 0;
  for (const item of selected) {
    const res = await saveScannedProduct(item);
    if (res.ok) count += 1;
  }
  if (count > 0) {
    useToast.getState().show(i18n.t('scanner.haulSaved', { count }));
  }
  return count;
}

/** Save a store-aisle scanned product to the appropriate WellBee shopping list instead of the shelf. */
export async function saveProductToShoppingList(p: ScannedProduct): Promise<boolean> {
  const name = p.name.trim();
  if (!name) return false;
  if (p.domain === 'skin' || p.domain === 'hair' || p.domain === 'teeth') {
    const type = p.domain === 'skin' ? p.skinType : p.domain === 'hair' ? p.hairType : p.teethType;
    await addToBuy(p.domain, {
      name,
      type,
      info: {
        brand: p.brand.trim() || undefined,
        type,
        ingredients: p.ingredients.length ? p.ingredients : undefined,
      },
    });
    return true;
  }
  if (p.domain === 'tea') {
    const label = p.brand.trim() ? `${p.brand.trim()} ${name}` : name;
    const r = await logService('shoppingList').create({
      name: label,
      checked: false,
      kind: 'tea',
      note: p.origin?.trim() || undefined,
      source: 'manual',
    });
    useToast.getState().show(i18n.t('inv.listAdded', { name: label }), r.undo);
    return true;
  }
  if (p.domain === 'supplement') {
    const label = p.brand.trim() ? `${p.brand.trim()} ${name}` : name;
    const r = await logService('shoppingList').create({
      name: label,
      checked: false,
      kind: 'supplement',
      source: 'manual',
    });
    useToast.getState().show(i18n.t('inv.listAdded', { name: label }), r.undo);
    return true;
  }
  const foodLabel = p.brand.trim() ? `${p.brand.trim()} ${name}` : name;
  await addToList(foodLabel);
  return true;
}
