import type { SkinProductType, TeaCaffeine, TeaForm, TeaType } from '../db/entities.ts';
import type { HairProductType } from '../db/hair-entities.ts';
import type { TeethProductType } from '../db/teeth-entities.ts';
import type { Place } from '../inventory/shelfLife.ts';
import type { Slot } from '../supplements/stack.ts';
import { normalizeBarcode } from '../barcode/validate.ts';
import { TEA_CAFFEINE_LEVELS, TEA_FORMS, TEA_TYPES } from '../teas/catalog.ts';

export type ScanDomain = 'skin' | 'hair' | 'supplement' | 'teeth' | 'food' | 'tea';

export const SCAN_DOMAINS: readonly ScanDomain[] = ['skin', 'hair', 'supplement', 'teeth', 'food', 'tea'] as const;

export const SKIN_TYPES: readonly SkinProductType[] = [
  'cleanser', 'moisturiser', 'spf', 'retinoid', 'aha', 'scrub', 'azelaic',
  'vitc', 'niacinamide', 'toner', 'oil', 'makeup', 'mask', 'other',
];

export const HAIR_TYPES_LIST: readonly HairProductType[] = [
  'shampoo', 'conditioner', 'mask', 'leaveIn', 'oil', 'scalp', 'heat', 'styling', 'dry',
];

export const TEETH_TYPES_LIST: readonly TeethProductType[] = [
  'toothpaste', 'brush', 'interdental', 'floss', 'mouthwash', 'scraper',
];

export const SUPP_SLOTS: readonly Slot[] = ['morning', 'food', 'evening'];
export const FOOD_PLACES: readonly Place[] = ['fridge', 'freezer', 'pantry'];

export interface EncodedPhoto {
  mimeType: string;
  data: string; // base64 without data: prefix
}

export interface ScannedProduct {
  domain: ScanDomain;
  name: string;
  brand: string;
  notes: string;
  // Skincare
  skinType: SkinProductType;
  paoMonths: number | null;
  spf: number | null;
  spfPlus: boolean;
  uva: string;
  storage: 'shelf' | 'fridge';
  ingredients: string[];
  // Hair care & usage frequency
  hairType: HairProductType;
  directions: string;
  timesPerWeek: number | null;
  // Expiry check
  expiryDate: string;
  isExpired: boolean;
  // Supplements
  dose: number | null;
  doseUnit: string;
  form: string;
  slot: Slot;
  packSize: number | null;
  actives: { name: string; amount: number; unit: string }[];
  hasGelatin: boolean;
  gelatinNote: string;
  // Teeth
  teethType: TeethProductType;
  size: string;
  // Pantry / Food
  barcode: string;
  quantity: number | null;
  unit: string;
  location: Place;
  kcalPer100: number | null;
  proteinPer100: number | null;
  carbsPer100: number | null;
  fatPer100: number | null;
  // Tea
  teaType?: TeaType;
  teaForm?: TeaForm;
  teaCaffeine?: TeaCaffeine;
  tempC?: number | null;
  steepSec?: number | null;
  origin?: string;
  tastingNotes?: string;
}

const API_KEY_STORAGE = 'wellbee:gemini-api-key';
const MODEL = 'gemini-3.5-flash-lite';

export function getStoredGeminiKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function setStoredGeminiKey(val: string): void {
  try {
    if (val.trim()) localStorage.setItem(API_KEY_STORAGE, val.trim());
    else localStorage.removeItem(API_KEY_STORAGE);
  } catch {
    /* ignore */
  }
}

export function buildScanPrompt(hintDomain?: ScanDomain, lang: 'en' | 'hr' = 'en'): string {
  const hint = hintDomain
    ? `The user opened the scanner from the "${hintDomain}" section, so prefer "${hintDomain}" if it fits, but switch "domain" if the product is clearly another category.`
    : 'Pick the best matching "domain" from the product packaging.';
  const langNote = lang === 'hr'
    ? 'Translate German or other foreign-language product names, tea names, tasting notes, notes, and directions into natural Croatian (e.g. "Grüner Tee Sencha" -> "Zeleni čaj Sencha", "Hagebutte Hibiskus Tee" -> "Čaj od šipka i hibiskusa", "Ingwer Tee" -> "Čaj od đumbira"). Keep the brand name as printed (e.g. dmBio, Teekanne, Alnatura) and keep skincare/hair INCI ingredients in standard INCI form.'
    : 'Translate German or other foreign-language product names, tea names, tasting notes, notes, and directions into natural English (e.g. "Grüner Tee Sencha" -> "Green Tea Sencha", "Hagebutte Hibiskus Tee" -> "Rosehip Hibiscus Tea", "Ingwer Tee" -> "Ginger Tea", "fein-herber Geschmack" -> "Delicate, crisp tart flavour"). Keep the brand name as printed (e.g. dmBio, Teekanne, Alnatura) and keep skincare/hair INCI ingredients in standard INCI form.';

  return [
    'You are a careful product label reader for a personal health & care app (WellBee).',
    'Labels may be in English, Croatian, German, or mixed European packaging (DM, Müller, Bipa, Lidl, pharmacy, etc.).',
    hint,
    langNote,
    'Read ALL visible text across the provided photo(s) (front, back, INCI ingredients, nutrition table, PAO jar symbol like 6M/12M, SPF/UVA, dosage, gelatin/capsule shell).',
    'Return ONLY a valid JSON object matching this exact schema (use null for unknown numbers, "" for unknown strings, [] for unknown arrays, false for unknown booleans):',
    '{',
    '  "domain": "skin" | "hair" | "supplement" | "teeth" | "food" | "tea",',
    '  "name": "short clean product name without repeating the brand",',
    '  "brand": "brand name or empty string",',
    '  "notes": "1 short helpful note if relevant (e.g. fragrance-free, contains gelatin, high protein) or empty string",',
    '  "skinType": "cleanser"|"moisturiser"|"spf"|"retinoid"|"aha"|"scrub"|"azelaic"|"vitc"|"niacinamide"|"toner"|"oil"|"makeup"|"mask"|"other",',
    '  "paoMonths": number or null (from PAO jar icon like 6M -> 6, 12M -> 12),',
    '  "spf": number or null (e.g. 50),',
    '  "spfPlus": boolean (true if 50+),',
    '  "uva": "UVA" | "PA+" | "PA++" | "PA+++" | "PA++++" | "",',
    '  "storage": "shelf" | "fridge",',
    '  "ingredients": ["Aqua", "Glycerin", ...] (INCI ingredients in order if visible, else []),',
    '  "hairType": "shampoo"|"conditioner"|"mask"|"leaveIn"|"oil"|"scalp"|"heat"|"styling"|"dry",',
    '  "directions": "short usage instruction from label if visible, else empty string",',
    '  "timesPerWeek": number or null (if label specifies weekly frequency e.g. "2 times a week" -> 2, "once a week" -> 1, "every 2 days" -> 3.5, "daily" -> 7; else null),',
    '  "expiryDate": "YYYY-MM-DD or YYYY-MM if a best-before / EXP / MHD / Najbolje upotrijebiti do date is printed on the pack, else empty string",',
    '  "isExpired": boolean (true if the printed expiry/best-before date is in the past compared to today ' + new Date().toISOString().slice(0, 10) + '),',
    '  "notes": "for supplements: if label says to take more than 1 pill/capsule/tablet/softgel/drop per day, write e.g. Take 2 capsules/day (or Uzmi 2 kapsule/dan in hr); else empty string",',
    '  "dose": number or null (amount of active per serving/pill, e.g. 1000 for 1000 IU or 400 for 400 mg),',
    '  "doseUnit": "mg" | "µg" | "IU" | "g" | "ml" | "caps" | "tabs" | "",',
    '  "form": "capsules" | "tablets" | "softgels" | "powder" | "drops" | "gummies" | "sachets" | "",',
    '  "slot": "morning" | "food" | "evening" (best default timing: fat-soluble/multivitamin/omega-3 -> food, magnesium -> evening, B/D/iron/creatine -> morning),',
    '  "packSize": number or null (total pills/capsules/tablets or grams in the container),',
    '  "actives": [{"name": "Vitamin A", "amount": 800, "unit": "µg"}] (for supplements: ALL active vitamins, minerals, omega-3, lutein, etc. per daily serving from the Supplement Facts / Nährwerttabelle / Sastojci table, converting % NRV / % RI to absolute mg or µg if only % is shown; [] if not a supplement or none visible),',
    '  "hasGelatin": boolean (true if ingredients mention gelatin/želatina/Gelatine/bovine/porcine/Rindergelatine),',
    '  "gelatinNote": "short warning if hasGelatin is true, else empty string",',
    '  "teethType": "toothpaste"|"brush"|"interdental"|"floss"|"mouthwash"|"scraper",',
    '  "size": "interdental brush mm size like 0.5 or empty string",',
    '  "barcode": "EAN-13 / EAN-8 / UPC barcode digits only if a retail barcode is visible on the packaging, else empty string",',
    '  "quantity": number or null (package net weight/volume/count; for tea bags ALWAYS read the bag count e.g. "20 Beutel"/"50 Aufgussbeutel"/"20 vrećica" -> 20 or 50; for loose leaf tea read net grams e.g. 100),',
    '  "unit": "g" | "ml" | "pcs" | "bags" (use "bags" for tea bags/Beutel/vrećice, "g" for grams/kg converted to g, "ml" for ml/l converted to ml, "pcs" for items),',
    '  "location": "fridge" | "freezer" | "pantry",',
    '  "kcalPer100": number or null (per 100 g or 100 ml from nutrition table),',
    '  "proteinPer100": number or null,',
    '  "carbsPer100": number or null,',
    '  "fatPer100": number or null,',
    '  "teaType": "green"|"black"|"oolong"|"white"|"puerh"|"matcha"|"herbal"|"rooibos" (when domain is tea),',
    '  "teaForm": "loose"|"bags"|"powder"|"cake" (when domain is tea — use "bags" if Beutel/Aufgussbeutel/tea bags/vrećice),',
    '  "teaCaffeine": "none"|"low"|"medium"|"high" (when domain is tea),',
    '  "tempC": number or null (recommended water temp in °C printed on tea pack, e.g. 80 or 100),',
    '  "steepSec": number or null (recommended steep time in seconds, e.g. "5-8 Min." -> 360, "2 min" -> 120),',
    '  "origin": "tea origin/region if printed, else empty string",',
    '  "tastingNotes": "short flavour/tasting notes from tea pack translated into the user language, else empty string"',
    '}',
  ].join('\n');
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function asNum(v: unknown, min = 0, max = 100000): number | null {
  if (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max) return v;
  if (typeof v === 'string' && v.trim()) {
    const n = Number(v.trim().replace(',', '.'));
    if (Number.isFinite(n) && n >= min && n <= max) return n;
  }
  return null;
}

function asEnum<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  const s = asString(v);
  return (allowed as readonly string[]).includes(s) ? (s as T) : fallback;
}

function asActives(v: unknown): { name: string; amount: number; unit: string }[] {
  if (!Array.isArray(v)) return [];
  const out: { name: string; amount: number; unit: string }[] = [];
  for (const row of v) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const name = asString(r.name);
    const amount = asNum(r.amount, 0.001, 100000);
    const unit = asString(r.unit) || 'mg';
    if (name && amount != null) out.push({ name, amount, unit });
  }
  return out.slice(0, 40);
}

function asIngredients(v: unknown): string[] {
  if (Array.isArray(v)) {
    return v
      .map((x) => (typeof x === 'string' ? x.trim() : ''))
      .filter((x) => x.length > 0 && x.length < 120)
      .slice(0, 80);
  }
  if (typeof v === 'string' && v.trim()) {
    return v
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter((x) => x.length > 0 && x.length < 120)
      .slice(0, 80);
  }
  return [];
}

/** Strip optional ```json ... ``` fences and parse into a normalized ScannedProduct. */
export function parseScannedProduct(rawText: string, fallbackDomain: ScanDomain = 'skin'): ScannedProduct {
  const stripped = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  const start = stripped.indexOf('{');
  const end = stripped.lastIndexOf('}');
  const slice = start >= 0 && end > start ? stripped.slice(start, end + 1) : stripped;

  let obj: Record<string, unknown>;
  try {
    const parsed = JSON.parse(slice) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Not a JSON object');
    }
    obj = parsed as Record<string, unknown>;
  } catch {
    throw new Error('Could not read product details from the photo. Try a clearer shot of the label.');
  }

  const ingredients = asIngredients(obj.ingredients);
  const gelatinInInci = ingredients.some((i) => /gelatin|želatin|zelatin/i.test(i));
  const hasGelatin = Boolean(obj.hasGelatin) || gelatinInInci;

  const rawUnit = asString(obj.unit).toLowerCase();
  const unit = rawUnit === 'g' || rawUnit === 'ml' || rawUnit === 'pcs' || rawUnit === 'bags' ? rawUnit : 'pcs';

  const rawDoseUnit = asString(obj.doseUnit);
  const doseUnit = rawDoseUnit || 'mg';

  const expiryDate = asString(obj.expiryDate);
  const todayIso = new Date().toISOString().slice(0, 10);
  const parsedExpired = (() => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) return expiryDate < todayIso;
    if (/^\d{4}-\d{2}$/.test(expiryDate)) return expiryDate < todayIso.slice(0, 7);
    return false;
  })();
  const isExpired = Boolean(obj.isExpired) || parsedExpired;
  const timesPerWeek = asNum(obj.timesPerWeek, 0.25, 14);

  return {
    domain: asEnum(obj.domain, SCAN_DOMAINS, fallbackDomain),
    name: asString(obj.name),
    brand: asString(obj.brand),
    notes: asString(obj.notes),
    skinType: asEnum(obj.skinType, SKIN_TYPES, 'other'),
    paoMonths: asNum(obj.paoMonths, 1, 60),
    spf: asNum(obj.spf, 2, 120),
    spfPlus: Boolean(obj.spfPlus),
    uva: asString(obj.uva),
    storage: obj.storage === 'fridge' ? 'fridge' : 'shelf',
    ingredients,
    hairType: asEnum(obj.hairType, HAIR_TYPES_LIST, 'shampoo'),
    directions: asString(obj.directions),
    timesPerWeek,
    expiryDate,
    isExpired,
    dose: asNum(obj.dose, 0.01, 50000),
    doseUnit,
    form: asString(obj.form),
    slot: asEnum(obj.slot, SUPP_SLOTS, 'morning'),
    packSize: asNum(obj.packSize, 1, 5000),
    actives: asActives(obj.actives),
    hasGelatin,
    gelatinNote: asString(obj.gelatinNote),
    teethType: asEnum(obj.teethType, TEETH_TYPES_LIST, 'toothpaste'),
    size: asString(obj.size),
    barcode: normalizeBarcode(asString(obj.barcode))?.code ?? '',
    quantity: asNum(obj.quantity, 0.1, 50000),
    unit,
    location: asEnum(obj.location, FOOD_PLACES, 'pantry'),
    kcalPer100: asNum(obj.kcalPer100, 0, 1200),
    proteinPer100: asNum(obj.proteinPer100, 0, 100),
    carbsPer100: asNum(obj.carbsPer100, 0, 100),
    fatPer100: asNum(obj.fatPer100, 0, 100),
    teaType: asEnum(obj.teaType, TEA_TYPES, 'herbal'),
    teaForm: asEnum(obj.teaForm, TEA_FORMS, 'loose'),
    teaCaffeine: asEnum(obj.teaCaffeine, TEA_CAFFEINE_LEVELS, 'none'),
    tempC: asNum(obj.tempC, 50, 100),
    steepSec: asNum(obj.steepSec, 15, 900),
    origin: asString(obj.origin),
    tastingNotes: asString(obj.tastingNotes),
  };
}

/** Resize and JPEG-compress a File client-side so phone camera photos upload fast (~150-300 KB). */
export async function compressPhotoToBase64(file: File, maxDim = 1280, quality = 0.82): Promise<EncodedPhoto> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });

  // Fallback if Image/Canvas is unavailable (e.g. non-browser environment)
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    const [meta, b64] = dataUrl.split(',');
    const mime = meta?.match(/data:([^;]+)/)?.[1] || file.type || 'image/jpeg';
    return { mimeType: mime, data: b64 ?? '' };
  }

  return new Promise<EncodedPhoto>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const [, b64] = dataUrl.split(',');
          resolve({ mimeType: file.type || 'image/jpeg', data: b64 ?? '' });
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const out = canvas.toDataURL('image/jpeg', quality);
        const [, b64] = out.split(',');
        resolve({ mimeType: 'image/jpeg', data: b64 ?? '' });
      } catch (e) {
        reject(e);
      }
    };
    img.onerror = () => reject(new Error('Could not decode photo.'));
    img.src = dataUrl;
  });
}

async function callGeminiVisionDirect(apiKey: string, images: EncodedPhoto[], prompt: string): Promise<string> {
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
          maxOutputTokens: 2048,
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

export class MissingAiKeyError extends Error {
  constructor() {
    super('NO_API_KEY');
    this.name = 'MissingAiKeyError';
  }
}

export async function scanProductPhotos(
  images: EncodedPhoto[],
  opts: { hintDomain?: ScanDomain; lang?: 'en' | 'hr'; apiKey?: string } = {},
): Promise<ScannedProduct> {
  if (!images.length) throw new Error('Please add at least one photo.');
  const prompt = buildScanPrompt(opts.hintDomain, opts.lang ?? 'en');
  const key = (opts.apiKey ?? getStoredGeminiKey()).trim();
  let raw = '';

  if (key) {
    try {
      raw = await callGeminiVisionDirect(key, images, prompt);
    } catch (directErr) {
      // Fallback to local Express proxy if direct call failed (e.g. local network rule)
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

  return parseScannedProduct(raw, opts.hintDomain ?? 'skin');
}
