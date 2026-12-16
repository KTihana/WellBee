import type { MealSlot, NutrientMap } from '../db/entities.ts';
import { normalizeBarcode } from '../barcode/validate.ts';
import { LAB_TESTS, flagOf, type LabFlag } from '../labs/tests.ts';
import { normalizeNutrientMap } from './nutrients.ts';
import {
  buildScanPrompt,
  getStoredGeminiKey,
  MissingAiKeyError,
  parseScannedProduct,
  type EncodedPhoto,
  type ScanDomain,
  type ScannedProduct,
} from './productScanner.ts';

export type ScanMode = 'auto' | 'product' | 'haul' | 'meal' | 'lab';

export interface ScannedMealItem {
  id: string;
  name: string;
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number | null;
  iron: number | null;
  b12: number | null;
  calcium: number | null;
  zinc: number | null;
  extraNutrients?: NutrientMap;
  confidence: 'high' | 'medium' | 'low';
  portionNote: string;
  selected: boolean;
}

export interface ScannedMeal {
  title: string;
  suggestedSlot: MealSlot;
  accuracyTip: string;
  /** Valid retail barcode if a packaged food barcode was visible in the photo. */
  barcode?: string;
  items: ScannedMealItem[];
}

export interface ScannedLabRow {
  id: string;
  analyte: string;
  label: string;
  value: number;
  unit: string;
  refLow: number | null;
  refHigh: number | null;
  flag: LabFlag;
  selected: boolean;
}

export interface ScannedLab {
  date: string;
  lab: string;
  fasting: boolean;
  note: string;
  results: ScannedLabRow[];
}

export interface ScannedHaulItem extends ScannedProduct {
  id: string;
  selected: boolean;
}

export interface ScannedHaul {
  sourceLabel: string;
  items: ScannedHaulItem[];
}

export type VisionScanResult =
  | { kind: 'product'; product: ScannedProduct }
  | { kind: 'haul'; haul: ScannedHaul }
  | { kind: 'meal'; meal: ScannedMeal }
  | { kind: 'lab'; lab: ScannedLab };

const MODEL = 'gemini-3.5-flash-lite';
const MEAL_SLOTS: readonly MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const LAB_ID_LIST = LAB_TESTS.map((x) => `${x.id} (${x.en} / ${x.hr}, ${x.unit})`).join('; ');

const num = (v: unknown, min = 0, max = 100000): number | null => {
  if (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max) return v;
  if (typeof v === 'string' && v.trim()) {
    const n = Number(v.trim().replace(',', '.'));
    if (Number.isFinite(n) && n >= min && n <= max) return n;
  }
  return null;
};

const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

function extractJsonObject(rawText: string): Record<string, unknown> {
  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = stripped.indexOf('{');
  const end = stripped.lastIndexOf('}');
  const slice = start >= 0 && end > start ? stripped.slice(start, end + 1) : stripped;
  const parsed = JSON.parse(slice) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Could not parse AI response.');
  }
  return parsed as Record<string, unknown>;
}

/** Build a precision nutrition-estimation prompt for meal / plate / drink photos. */
export function buildMealPrompt(lang: 'en' | 'hr' = 'en', hint?: string): string {
  const langRule = lang === 'hr'
    ? 'Write item names, meal title, portionNote, and accuracyTip in natural Croatian.'
    : 'Write item names, meal title, portionNote, and accuracyTip in clear, natural English.';
  const hintLine = hint?.trim()
    ? `USER CONTEXT HINT (treat as ground truth for ingredients/cooking method/quantities): "${hint.trim()}"`
    : 'No extra text hint was provided; estimate carefully from visual cues only.';

  return [
    'You are an expert registered dietitian estimating nutrition from a meal, snack, or drink photo.',
    langRule,
    hintLine,
    'ACCURACY RULES:',
    '1. Anchor portion sizes using visual cues: standard dinner plate ~25 cm, side plate ~19 cm, bowl ~16 cm, fork ~19 cm, mug/glass ~250-300 ml, slice thickness, and food density.',
    '2. Decompose the meal into SEPARATE realistic components (e.g. protein, carb/grain, vegetables, bread, cheese, AND hidden cooking oil/butter/dressing/sauce/milk/sugar when visibly glossy, pan-fried, creamy, or dressed). Never lump everything into one vague number.',
    '3. Use USDA / EFSA nutritional density for cooked weights (e.g. cooked rice ~130 kcal/100g, cooked pasta ~150 kcal/100g, olive oil ~884 kcal/100g, grilled chicken ~165 kcal/100g, egg ~72 kcal each).',
    '4. Also estimate fibre (g) and key vegetarian-relevant micronutrients when meaningful (iron mg, b12 µg, calcium mg, zinc mg); use null if negligible or unknown. If the photo shows a nutrition label / facts table, read exact values (scaled to the portion eaten), put any additional vitamins/minerals in "extraNutrients" (using keys: satFat, sugars, ala, mg, k, na, se, i, folate, vitD, vitC, vitA, vitE, vitK, choline), and ALWAYS convert % NRV / % RI / % PU / % DV percentages (e.g. "30% B12") to absolute µg or mg (EU NRV: B12 2.5 µg -> 30% = 0.75, Vit D 5 µg, Vit C 80 mg, Iron 14 mg, Calcium 800 mg, Zinc 10 mg, Magnesium 375 mg, Folate 200 µg; US DV: B12 2.4 µg, Vit D 20 µg, Vit C 90 mg, Iron 18 mg, Calcium 1300 mg, Zinc 11 mg).',
    '5. Keep accuracyTip to 1 short practical sentence noting any assumption (e.g. "Includes ~10 g olive oil estimate — adjust if cooked dry").',
    'Return ONLY valid JSON matching this schema:',
    '{',
    '  "kind": "meal",',
    '  "title": "short meal name (e.g. Eggs, avocado toast & latte)",',
    '  "suggestedSlot": "breakfast" | "lunch" | "dinner" | "snack",',
    '  "accuracyTip": "1 short assumption/tip or empty string",',
    '  "barcode": "EAN-13/EAN-8/UPC barcode digits if a packaged food barcode is clearly visible, else empty string",',
    '  "items": [',
    '    {',
    '      "name": "specific component name",',
    '      "grams": number (estimated weight in grams),',
    '      "kcal": number,',
    '      "protein": number,',
    '      "carbs": number,',
    '      "fat": number,',
    '      "fibre": number or null,',
    '      "iron": number or null (mg),',
    '      "b12": number or null (µg),',
    '      "calcium": number or null (mg),',
    '      "zinc": number or null (mg),',
    '      "extraNutrients": { "vitD": number, "vitC": number, "folate": number, "mg": number } (optional, only for additional vitamins/minerals visible on a label),',
    '      "confidence": "high" | "medium" | "low",',
    '      "portionNote": "brief visual cue e.g. ~1 cup cooked or 2 medium eggs"',
    '    }',
    '  ]',
    '}',
  ].join('\n');
}

export function buildLabPrompt(lang: 'en' | 'hr' = 'en', today = new Date().toISOString().slice(0, 10)): string {
  return [
    'You are a careful medical lab report reader extracting blood test / lab results from a photo (may be Croatian, English, or German lab sheets).',
    `Known canonical WellBee test IDs (map to these exact IDs whenever they match): ${LAB_ID_LIST}.`,
    'For any other blood test not in that list, use a clean lowercase snake_case id (e.g. "folate", "magnesium", "alt", "ast", "tsh_free_t4").',
    `Default date if not printed on sheet: "${today}".`,
    lang === 'hr' ? 'Keep label in natural Croatian.' : 'Keep label in clear English.',
    'Return ONLY valid JSON:',
    '{',
    '  "kind": "lab",',
    '  "date": "YYYY-MM-DD",',
    '  "lab": "laboratory/clinic name or empty string",',
    '  "fasting": boolean,',
    '  "note": "short optional note or empty string",',
    '  "results": [',
    '    {',
    '      "analyte": "canonical id",',
    '      "label": "human-readable test name",',
    '      "value": number,',
    '      "unit": "printed unit e.g. µg/L, mmol/L, nmol/L, mIU/L, %",',
    '      "refLow": number or null,',
    '      "refHigh": number or null,',
    '      "flag": "low" | "normal" | "high"',
    '    }',
    '  ]',
    '}',
  ].join('\n');
}

export function buildHaulPrompt(hintDomain?: ScanDomain, lang: 'en' | 'hr' = 'en'): string {
  const hint = hintDomain ? `Default domain hint if ambiguous: "${hintDomain}".` : '';
  return [
    'You are reading a photo of MULTIPLE products (shopping haul, grocery/DM/Müller receipt, or bathroom shelfie) for WellBee.',
    hint,
    lang === 'hr'
      ? 'Translate German or other foreign-language product/tea names and short notes into natural Croatian; keep brand names as printed (e.g. dmBio, Teekanne).'
      : 'Translate German or other foreign-language product/tea names and short notes into natural English; keep brand names as printed (e.g. dmBio, Teekanne).',
    'Extract EVERY distinct product or grocery item visible (up to 25 items). Skip store headers, totals, VAT/PDV lines, and bag fees on receipts.',
    'For each item, assign "domain": "skin" | "hair" | "supplement" | "teeth" | "food" | "tea" and fill relevant fields (brand, barcode if visible, skinType/hairType/teethType, dose/doseUnit/slot/packSize/hasGelatin, quantity/unit/location, and for tea: teaType, teaForm, teaCaffeine, tempC, steepSec, origin, tastingNotes, with quantity = tea bag count and unit = "bags" for bagged teas).',
    'Return ONLY valid JSON:',
    '{',
    '  "kind": "haul",',
    '  "sourceLabel": "short label e.g. DM receipt or Bathroom shelf",',
    '  "items": [',
    '    { "domain": "food", "name": "Oat Milk", "brand": "Alpro", "quantity": 1000, "unit": "ml", "location": "fridge" }',
    '  ]',
    '}',
  ].join('\n');
}

export function buildAutoPrompt(lang: 'en' | 'hr' = 'en', hint?: string, today = new Date().toISOString().slice(0, 10)): string {
  return [
    'You are WellBee\'s universal photo scanner. Inspect the photo(s) and decide which ONE category fits best:',
    '- "meal": prepared food, a plate, bowl, snack, coffee, smoothie, or drink to log in Nutrition Diary.',
    '- "lab": a printed or screen blood test / laboratory report with test values and units.',
    '- "haul": a receipt or a photo showing 2+ distinct products/groceries on a table, bag, or shelf.',
    '- "product": a single skincare, haircare, supplement/vitamin, teeth, or packaged food product.',
    '',
    'Return ONLY valid JSON with `"kind"` set to `"meal" | "lab" | "haul" | "product"` plus the matching payload:',
    '- If kind === "meal", include the exact meal fields (`title`, `suggestedSlot`, `accuracyTip`, `barcode` if a packaged food barcode is visible, `items[]` with component-level `grams`, `kcal`, `protein`, `carbs`, `fat`, `fibre`, `iron`, `b12`, `calcium`, `zinc`, optional `extraNutrients`, `confidence`, `portionNote`). Follow precision dietitian rules (separate components + hidden cooking oils/sauces), read nutrition labels directly if shown, and convert any % NRV/% DV vitamins (like 30% B12) into absolute µg/mg.',
    hint?.trim() ? `User context hint: "${hint.trim()}"` : '',
    `- If kind === "lab", include \`date\` (default ${today}), \`lab\`, \`fasting\`, \`note\`, \`results[]\` mapped to canonical IDs (${LAB_ID_LIST}).`,
    '- If kind === "haul", include `sourceLabel` and `items[]` (each item with `domain`, `name`, `brand`, `barcode` if visible, and domain fields).',
    '- If kind === "product", include the single product fields (`domain` including `"tea"`, `name`, `brand`, `barcode`, `notes`, `skinType`, `paoMonths`, `spf`, `spfPlus`, `uva`, `storage`, `ingredients`, `hairType`, `directions`, `dose`, `doseUnit`, `form`, `slot`, `packSize`, `hasGelatin`, `gelatinNote`, `teethType`, `size`, `quantity`, `unit` including `"bags"`, `location`, `kcalPer100`, `proteinPer100`, `carbsPer100`, `fatPer100`, `teaType`, `teaForm`, `teaCaffeine`, `tempC`, `steepSec`, `origin`, `tastingNotes`).',
    lang === 'hr'
      ? 'Translate German or other foreign-language product/tea names, tasting notes, and meal/lab labels into natural Croatian (keep brand names as printed).'
      : 'Translate German or other foreign-language product/tea names, tasting notes, and meal/lab labels into clear English (keep brand names as printed).',
  ].filter(Boolean).join('\n');
}

export function parseScannedMeal(obj: Record<string, unknown>): ScannedMeal {
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: ScannedMealItem[] = rawItems
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((x, idx) => {
      const conf = str(x.confidence);
      const confidence = conf === 'high' || conf === 'low' ? conf : 'medium';
      const extra = normalizeNutrientMap(
        x.extraNutrients as Record<string, unknown> | undefined,
        x.nutrients as Record<string, unknown> | undefined,
      );
      const ironVal = num(x.iron, 0, 100) ?? num(x.fe, 0, 100) ?? (extra.fe ?? null);
      const b12Val = num(x.b12, 0, 200) ?? (extra.b12 ?? null);
      const caVal = num(x.calcium, 0, 3000) ?? num(x.ca, 0, 3000) ?? (extra.ca ?? null);
      const znVal = num(x.zinc, 0, 100) ?? num(x.zn, 0, 100) ?? (extra.zn ?? null);
      const fibreVal = num(x.fibre, 0, 200) ?? num(x.fiber, 0, 200) ?? (extra.fibre ?? null);
      delete extra.kcal; delete extra.protein; delete extra.carbs; delete extra.fat;
      delete extra.fibre; delete extra.fe; delete extra.b12; delete extra.ca; delete extra.zn;
      return {
        id: `m-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: str(x.name) || 'Food item',
        grams: Math.max(1, Math.round(num(x.grams, 1, 5000) ?? 100)),
        kcal: Math.max(0, Math.round(num(x.kcal, 0, 5000) ?? 0)),
        protein: r1(num(x.protein, 0, 500) ?? 0),
        carbs: r1(num(x.carbs, 0, 500) ?? 0),
        fat: r1(num(x.fat, 0, 500) ?? 0),
        fibre: fibreVal != null ? r1(fibreVal) : null,
        iron: ironVal != null ? r2(ironVal) : null,
        b12: b12Val != null ? r2(b12Val) : null,
        calcium: caVal != null ? Math.round(caVal) : null,
        zinc: znVal != null ? r2(znVal) : null,
        ...(Object.keys(extra).length ? { extraNutrients: extra } : {}),
        confidence,
        portionNote: str(x.portionNote),
        selected: true,
      };
    });

  const rawSlot = str(obj.suggestedSlot) as MealSlot;
  const suggestedSlot: MealSlot = MEAL_SLOTS.includes(rawSlot) ? rawSlot : 'lunch';

  const barcode = normalizeBarcode(str(obj.barcode))?.code ?? '';

  return {
    title: str(obj.title) || (items[0]?.name ?? 'Meal'),
    suggestedSlot,
    accuracyTip: str(obj.accuracyTip),
    ...(barcode ? { barcode } : {}),
    items,
  };
}

export function scaleMealItem(item: ScannedMealItem, nextGrams: number): ScannedMealItem {
  const safeGrams = Math.max(1, Math.round(nextGrams));
  const factor = item.grams > 0 ? safeGrams / item.grams : 1;
  const scaledExtra: NutrientMap | undefined = item.extraNutrients
    ? Object.fromEntries(
        Object.entries(item.extraNutrients)
          .filter(([, v]) => v != null)
          .map(([k, v]) => [k, r2(v * factor)]),
      )
    : undefined;
  return {
    ...item,
    grams: safeGrams,
    kcal: Math.round(item.kcal * factor),
    protein: r1(item.protein * factor),
    carbs: r1(item.carbs * factor),
    fat: r1(item.fat * factor),
    fibre: item.fibre != null ? r1(item.fibre * factor) : null,
    iron: item.iron != null ? r2(item.iron * factor) : null,
    b12: item.b12 != null ? r2(item.b12 * factor) : null,
    calcium: item.calcium != null ? Math.round(item.calcium * factor) : null,
    zinc: item.zinc != null ? r2(item.zinc * factor) : null,
    ...(scaledExtra ? { extraNutrients: scaledExtra } : {}),
  };
}

export function mealTotals(items: readonly ScannedMealItem[]) {
  const active = items.filter((i) => i.selected);
  return {
    count: active.length,
    kcal: Math.round(active.reduce((s, i) => s + i.kcal, 0)),
    protein: r1(active.reduce((s, i) => s + i.protein, 0)),
    carbs: r1(active.reduce((s, i) => s + i.carbs, 0)),
    fat: r1(active.reduce((s, i) => s + i.fat, 0)),
    fibre: r1(active.reduce((s, i) => s + (i.fibre ?? 0), 0)),
  };
}

export function parseScannedLab(obj: Record<string, unknown>, today = new Date().toISOString().slice(0, 10)): ScannedLab {
  const rawDate = str(obj.date);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : today;
  const rawResults = Array.isArray(obj.results) ? obj.results : [];
  const results: ScannedLabRow[] = rawResults
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .map((x, idx) => {
      const value = num(x.value, 0, 100000);
      if (value === null) return null;
      const rawAnalyte = str(x.analyte).toLowerCase().replace(/\s+/g, '_');
      const known = LAB_TESTS.find((t) => t.id === rawAnalyte || t.en.toLowerCase() === str(x.label).toLowerCase() || t.hr.toLowerCase() === str(x.label).toLowerCase());
      const analyte = known?.id ?? (rawAnalyte || `test_${idx + 1}`);
      const refLow = num(x.refLow, 0, 100000);
      const refHigh = num(x.refHigh, 0, 100000);
      const rawFlag = str(x.flag);
      const flag: LabFlag = rawFlag === 'low' || rawFlag === 'high' || rawFlag === 'normal'
        ? rawFlag
        : flagOf({ low: refLow ?? known?.low, high: refHigh ?? known?.high }, value);
      return {
        id: `lab-${idx}-${analyte}`,
        analyte,
        label: str(x.label) || known?.en || analyte,
        value,
        unit: str(x.unit) || known?.unit || '',
        refLow: refLow ?? known?.low ?? null,
        refHigh: refHigh ?? known?.high ?? null,
        flag,
        selected: true,
      };
    })
    .filter((x): x is ScannedLabRow => x !== null);

  return {
    date,
    lab: str(obj.lab),
    fasting: Boolean(obj.fasting),
    note: str(obj.note),
    results,
  };
}

export function parseScannedHaul(obj: Record<string, unknown>, fallbackDomain: ScanDomain = 'food'): ScannedHaul {
  const rawItems = Array.isArray(obj.items) ? obj.items : [];
  const items: ScannedHaulItem[] = rawItems
    .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
    .slice(0, 25)
    .map((x, idx) => {
      const parsed = parseScannedProduct(JSON.stringify(x), fallbackDomain);
      return {
        ...parsed,
        id: `haul-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        selected: Boolean(parsed.name),
      };
    })
    .filter((x) => x.name.length > 0);

  return {
    sourceLabel: str(obj.sourceLabel),
    items,
  };
}

export function parseVisionResponse(
  rawText: string,
  mode: ScanMode,
  opts: { hintDomain?: ScanDomain; today?: string } = {},
): VisionScanResult {
  const obj = extractJsonObject(rawText);
  const rawKind = str(obj.kind);
  const effectiveKind = mode === 'auto'
    ? (rawKind === 'meal' || rawKind === 'lab' || rawKind === 'haul' || rawKind === 'product' ? rawKind : 'product')
    : mode;

  if (effectiveKind === 'meal') return { kind: 'meal', meal: parseScannedMeal(obj) };
  if (effectiveKind === 'lab') return { kind: 'lab', lab: parseScannedLab(obj, opts.today) };
  if (effectiveKind === 'haul') return { kind: 'haul', haul: parseScannedHaul(obj, opts.hintDomain ?? 'food') };
  return { kind: 'product', product: parseScannedProduct(JSON.stringify(obj), opts.hintDomain ?? 'skin') };
}

async function callGeminiVisionRaw(apiKey: string, images: EncodedPhoto[], prompt: string): Promise<string> {
  const parts: Array<Record<string, unknown>> = images.map((img) => ({
    inlineData: { mimeType: img.mimeType, data: img.data },
  }));
  parts.push({ text: prompt });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.15,
          maxOutputTokens: 3072,
          responseMimeType: 'application/json',
        },
      }),
    },
  );
  const data = (await res.json().catch(() => ({}))) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(data.error?.message || `Gemini API error (${res.status})`);
  const raw = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
  if (!raw) throw new Error('Model returned an empty response.');
  return raw;
}

export async function runVisionScan(
  images: EncodedPhoto[],
  opts: { mode: ScanMode; hintDomain?: ScanDomain; lang?: 'en' | 'hr'; hint?: string; apiKey?: string; today?: string },
): Promise<VisionScanResult> {
  if (!images.length) throw new Error('Please add at least one photo.');
  const lang = opts.lang ?? 'en';
  const prompt = opts.mode === 'meal'
    ? buildMealPrompt(lang, opts.hint)
    : opts.mode === 'lab'
      ? buildLabPrompt(lang, opts.today)
      : opts.mode === 'haul'
        ? buildHaulPrompt(opts.hintDomain, lang)
        : opts.mode === 'auto'
          ? buildAutoPrompt(lang, opts.hint, opts.today)
          : buildScanPrompt(opts.hintDomain, lang);

  const key = (opts.apiKey ?? getStoredGeminiKey()).trim();
  let raw = '';

  if (key) {
    try {
      raw = await callGeminiVisionRaw(key, images, prompt);
    } catch (directErr) {
      const res = await fetch('/api/ai/scan-product', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-gemini-key': key },
        body: JSON.stringify({ images, prompt }),
      });
      const data = (await res.json().catch(() => ({}))) as { raw?: string; error?: string; message?: string };
      if (!res.ok || !data.raw) throw directErr;
      raw = data.raw;
    }
  } else {
    const res = await fetch('/api/ai/scan-product', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ images, prompt }),
    });
    const data = (await res.json().catch(() => ({}))) as { raw?: string; error?: string; message?: string };
    if (data.error === 'NO_API_KEY') throw new MissingAiKeyError();
    if (!res.ok || !data.raw) throw new Error(data.message || 'Could not reach AI scanner.');
    raw = data.raw;
  }

  return parseVisionResponse(raw, opts.mode, { hintDomain: opts.hintDomain, today: opts.today });
}
