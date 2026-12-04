import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { NUTRIENTS } from './nutrients.mjs';
import { DROP_USDA_CATS, MEAT_RE, USDA_DISH_RE, VEG_COMFORT_FDC_IDS, usdaCategory, householdUnit } from './classify.mjs';

const BRAND_RE = /\b[A-Z]{3,}(?:'S)?\b/; // USDA brand names are uppercase (KELLOGG'S, PILLSBURY); known non-brand acronyms removed first
const ACRONYMS = /\b(USDA|NFS|UHT|NLEA|RTE|DHA|ARA|BBQ|CLA|DV|PUFA|IU|HFCS|MSG|GMO|RACC|AOAC|DFE)\b/g;

const round = (v) => (v == null ? null : Math.abs(v) >= 100 ? Math.round(v * 10) / 10 : Math.round(v * 1000) / 1000);

function nutrientMap(food) {
  const m = new Map();
  for (const fn of food.foodNutrients ?? []) if (typeof fn.amount === 'number') m.set(fn.nutrient.number, { amount: fn.amount, unit: fn.nutrient.unitName });
  return m;
}

export function extractNutrients(food) {
  const m = nutrientMap(food);
  const out = {};
  for (const n of NUTRIENTS) {
    let v = null;
    for (const num of n.usda) if (m.has(num)) { v = m.get(num).amount; break; }
    if (n.key === 'kcal' && v == null && m.has('268')) v = m.get('268').amount / 4.184; // kJ only
    if (n.key === 'ala' && v == null && m.has('619') && !/borage|evening primrose|black currant|blackcurrant|hemp/i.test(food.description)) v = m.get('619').amount; // 18:3 total, ALA dominant outside GLA-rich seeds
    out[n.key] = v == null ? null : round(v);
  }
  return out;
}

export function portions(food) {
  const out = [];
  for (const p of (food.foodPortions ?? []).slice().sort((a, b) => (a.sequenceNumber ?? 99) - (b.sequenceNumber ?? 99))) {
    if (!p.gramWeight || p.gramWeight <= 0) continue;
    const unitName = p.measureUnit?.name && !/undetermined|RACC/i.test(p.measureUnit.name) ? p.measureUnit.name : '';
    if (/RACC/i.test(p.measureUnit?.name ?? '')) continue;
    const qty = p.amount ?? p.value ?? 1;
    const mod = (p.modifier ?? '').trim();
    const label = [qty !== 1 ? String(qty) : '1', unitName, mod].filter(Boolean).join(' ').replace(/\s+/g, ' ');
    if (!label || label === '1') continue;
    const g = Math.round(p.gramWeight * 10) / 10;
    if (out.some((o) => o.label === label || o.g === g)) continue;
    out.push({ label, unit: householdUnit(unitName || mod), qty, g });
    if (out.length >= 4) break;
  }
  return out;
}

export async function loadUsda(cacheDir) {
  const res = [];
  const stats = { dropped: {} };
  const drop = (why) => (stats.dropped[why] = (stats.dropped[why] || 0) + 1);
  for (const [dir, key, source] of [['usda-foundation', 'FoundationFoods', 'usda-foundation'], ['usda-sr', 'SRLegacyFoods', 'usda-sr']]) {
    const d = path.join(cacheDir, dir);
    const files = (await readdir(d)).filter((f) => f.endsWith('.json'));
    for (const f of files) {
      const json = JSON.parse(await readFile(path.join(d, f), 'utf8'));
      for (const food of json[key] ?? []) {
        const name = food.description;
        const cat0 = food.foodCategory?.description ?? '';
        const comfortCat = VEG_COMFORT_FDC_IDS.get(food.fdcId);
        if (!comfortCat && DROP_USDA_CATS.has(cat0)) { drop('category'); continue; }
        if (MEAT_RE.test(name) || (!comfortCat && USDA_DISH_RE.test(name))) { drop('meat/fish/gelatin/dish name'); continue; }
        if (BRAND_RE.test(name.replace(ACRONYMS, ''))) { drop('brand'); continue; }
        const nutrients = extractNutrients(food);
        if (nutrients.kcal == null || nutrients.protein == null || nutrients.fat == null || nutrients.carbs == null && source === 'usda-sr') { drop('no macros'); continue; }
        res.push({ source, srcId: food.fdcId, ndb: food.ndbNumber ?? null, en: name.replace(/\s*\(Includes foods for USDA's Food Distribution Program\)/, '').replace(/\s+/g, ' ').trim(), usdaCat: cat0, cat: comfortCat ?? usdaCategory(cat0, name), nutrients, portions: portions(food), foundation: source === 'usda-foundation' });
      }
    }
  }
  return { foods: res, stats };
}
