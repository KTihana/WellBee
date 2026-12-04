import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { MEAT_RE, offCategory } from './classify.mjs';

const G = (v) => (typeof v === 'number' && isFinite(v) ? v : null);
// OFF stores minerals/vitamins in grams per 100 g.
const MG = (v) => (v == null ? null : Math.round(v * 1e6) / 1e3);
const UG = (v) => (v == null ? null : Math.round(v * 1e9) / 1e3);
const r3 = (v) => (v == null ? null : Math.round(v * 1000) / 1000);
const pos = (v) => (v != null && v > 0 ? v : null); // micronutrient 0 in OFF usually means "not declared": treat as unknown

const BAD_ING = /\b(gelatin|gelatine|carmine|cochineal|e120|e441|rennet|lard|tallow|meat|beef|pork|chicken|fish|anchov|shellfish|bacon|ham)\b|en:(meat|fish|gelatin|beef|pork|chicken|e120|e441|animal-fat)/i;

export function offNutrients(nu) {
  const kcal = G(nu['energy-kcal_100g']) ?? (G(nu['energy_100g']) != null ? nu['energy_100g'] / 4.184 : null);
  const sodium = G(nu['sodium_100g']) ?? (G(nu['salt_100g']) != null ? nu['salt_100g'] / 2.5 : null);
  return {
    kcal: kcal == null ? null : Math.round(kcal * 10) / 10,
    protein: r3(G(nu['proteins_100g'])), carbs: r3(G(nu['carbohydrates_100g'])), fibre: r3(G(nu['fiber_100g'])),
    sugars: r3(G(nu['sugars_100g'])), fat: r3(G(nu['fat_100g'])), satFat: r3(G(nu['saturated-fat_100g'])),
    ala: r3(pos(G(nu['alpha-linolenic-acid_100g']))),
    na: MG(sodium), k: MG(pos(G(nu['potassium_100g']))), ca: MG(pos(G(nu['calcium_100g']))), fe: MG(pos(G(nu['iron_100g']))),
    zn: MG(pos(G(nu['zinc_100g']))), mg: MG(pos(G(nu['magnesium_100g']))),
    i: UG(pos(G(nu['iodine_100g']))), se: UG(pos(G(nu['selenium_100g']))), b12: UG(pos(G(nu['vitamin-b12_100g']))),
    folate: UG(pos(G(nu['vitamin-b9_100g']))), vitD: UG(pos(G(nu['vitamin-d_100g']))), vitC: MG(pos(G(nu['vitamin-c_100g']))),
    vitA: UG(pos(G(nu['vitamin-a_100g']))), vitE: MG(pos(G(nu['vitamin-e_100g']))), vitK: UG(pos(G(nu['vitamin-k_100g']))),
    choline: MG(pos(G(nu['choline_100g']))), caffeine: MG(pos(G(nu['caffeine_100g']))), alcohol: null,
  };
}

function plausible(n) {
  if ([n.kcal, n.protein, n.carbs, n.fat].some((v) => v == null || v < 0)) return 'no macros';
  if (n.protein + n.carbs + n.fat > 101) return 'macros>100g';
  if (n.sugars != null && n.sugars > n.carbs + 0.5) return 'sugars>carbs';
  if (n.satFat != null && n.satFat > n.fat + 0.5) return 'satfat>fat';
  if (n.fibre != null && n.fibre > n.carbs + 20) return 'fibre';
  if (n.kcal > 905) return 'kcal>905';
  const est = 4 * n.protein + 4 * n.carbs + 9 * n.fat + 2 * (n.fibre ?? 0);
  if (n.kcal > 25 && (n.kcal < est * 0.6 - 15 || n.kcal > est * 1.4 + 15)) return 'kcal mismatch';
  return null;
}

export async function loadOff(cacheDir) {
  const d = path.join(cacheDir, 'off');
  const files = (await readdir(d)).filter((f) => f.endsWith('.json')).sort();
  const seen = new Set();
  const foods = [];
  const stats = { raw: 0, dropped: {} };
  const drop = (why) => (stats.dropped[why] = (stats.dropped[why] || 0) + 1);
  for (const f of files) {
    for (const p of JSON.parse(await readFile(path.join(d, f), 'utf8'))) {
      stats.raw++;
      const code = String(p.code ?? '').trim();
      if (!/^\d{8,14}$/.test(code)) { drop('no barcode'); continue; }
      if (seen.has(code)) { drop('duplicate'); continue; }
      seen.add(code);
      if (!(p.countries_tags ?? []).includes('en:croatia')) { drop('not croatia'); continue; }
      const name = String(p.product_name_en || p.product_name || '').replace(/\s+/g, ' ').trim();
      if (!name || name.length > 120) { drop('no name'); continue; }
      const analysis = p.ingredients_analysis_tags ?? [];
      const nonVeg = analysis.includes('en:non-vegetarian');
      const veg = analysis.includes('en:vegetarian') || analysis.includes('en:vegan');
      const maybe = analysis.includes('en:maybe-vegetarian');
      if (nonVeg || (!veg && !maybe)) { drop('not vegetarian / unknown'); continue; }
      const cats = p.categories_tags ?? [];
      if (cats.some((c) => /en:(meats|fishes|seafood|meat-based|poultr|sausages|hams|charcuterie|fish-and|canned-fish|surimi|pet-food)/.test(c)) || MEAT_RE.test(name) || (p.ingredients_tags ?? []).some((t) => BAD_ING.test(t)) || /\b(gelatin|želatin|zelatin)/i.test(p.ingredients_text ?? '')) { drop('meat/fish/gelatin'); continue; }
      const brand = (Array.isArray(p.brands) ? p.brands[0] : String(p.brands ?? '').split(',')[0]).toString().trim();
      const n = offNutrients(p.nutriments ?? {});
      const bad = plausible(n);
      if (bad) { drop(bad); continue; }
      const serving = Number(p.serving_quantity);
      const portions = serving > 0 && serving < 2000 ? [{ label: String(p.serving_size || `${serving} g`).slice(0, 40), unit: 'serving', qty: 1, g: serving }] : [];
      foods.push({
        source: 'off', srcId: code, barcode: code, en: brand ? `${name} (${brand})` : name,
        hr: p.product_name_hr ? String(p.product_name_hr).trim() : null, cat: offCategory(cats), nutrients: n, portions,
        vegetarian: veg ? true : null, vegan: analysis.includes('en:vegan') ? true : analysis.includes('en:non-vegan') ? false : null,
      });
    }
  }
  return { foods, stats };
}
