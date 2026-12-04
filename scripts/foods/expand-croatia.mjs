// Fetches popular Croatian products from Open Food Facts (search.openfoodfacts.org)
// and merges them into src/data/foods/off.json + updates src/data/foods/index.json
// while preserving every existing product and priceMap ID.
// Usage: node scripts/foods/expand-croatia.mjs [maxPages=50]
import { readFile, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { KEYS } from './nutrients.mjs';
import { offNutrients } from './off.mjs';
import { MEAT_RE, absorbTags, offCategory } from './classify.mjs';

const execFileAsync = promisify(execFile);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'src/data/foods');
const MAX_PAGES = Number(process.argv[2] || 50);
const UA = 'WellBee/0.2 (personal offline Croatian food DB build; contact: local)';

const HR_MEAT_RE = /\b(piletin|puretin|svinjetin|govedin|junetin|teletin|janjetin|patk|gušč|tuna|tunjevin|losos|sardin|skuša|bakalar|oslić|hobotnic|lignj|kozic|škamp|dagnj|šunk|kulen|pršut|kobasic|salam|hrenovk|ćevap|pljeskavic|paštet|slanin|pancet|čvarc|mesni|mesna|mesne|meso|riba|riblj|želatin|zelatin|gelatin|gelatine)\b/i;
const BAD_CAT_RE = /en:(meats|fishes|seafood|meat-based|poultr|sausages|hams|charcuterie|fish-and|canned-fish|surimi|pet-food|beef|pork|chicken|turkey|bacon|salami|deli-meats)/i;
const BAD_ING_RE = /\b(gelatin|gelatine|carmine|cochineal|e120|e441|rennet|lard|tallow|meat|beef|pork|chicken|fish|anchov|shellfish|bacon|ham)\b|en:(meat|fish|gelatin|beef|pork|chicken|e120|e441|animal-fat)/i;
const VEG_HINT_RE = /\b(vege|vegan|vegansk|biljn|soja|sojin|tofu|seitan|tempeh|bez mesa|plant[- ]based)\b/i;

function plausible(n) {
  if ([n.kcal, n.protein, n.carbs, n.fat].some((v) => v == null || v < 0)) return false;
  if (n.protein + n.carbs + n.fat > 101) return false;
  if (n.sugars != null && n.sugars > n.carbs + 1) return false;
  if (n.satFat != null && n.satFat > n.fat + 1) return false;
  if (n.fibre != null && n.fibre > n.carbs + 25) return false;
  if (n.kcal > 905) return false;
  const est = 4 * n.protein + 4 * n.carbs + 9 * n.fat + 2 * (n.fibre ?? 0);
  if (n.kcal > 25 && (n.kcal < est * 0.55 - 20 || n.kcal > est * 1.45 + 20)) return false;
  return true;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

const existingOff = JSON.parse(await readFile(path.join(OUT, 'off.json'), 'utf8'));
const index = JSON.parse(await readFile(path.join(OUT, 'index.json'), 'utf8'));
const hrNames = JSON.parse(await readFile(path.join(ROOT, 'scripts/foods/hr-names.json'), 'utf8'));

const byBarcode = new Map();
for (const row of existingOff.foods) {
  if (row.b) byBarcode.set(String(row.b), row);
}
const startCount = byBarcode.size;
console.log(`Starting with ${startCount} existing products in off.json`);

let fetched = 0;
let added = 0;
let dropped = 0;

const FIELDS = 'code,obsolete,product_name,product_name_hr,product_name_en,product_name_de,brands,categories,ingredients_tags,ingredients_analysis_tags,ingredients_text,ingredients_text_hr,nutriments,serving_quantity,serving_size';

for (let page = 1; page <= MAX_PAGES; page++) {
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent('countries:"en:croatia"')}&page_size=50&page=${page}&fields=${FIELDS}`;
  let body = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const { stdout } = await execFileAsync('curl', ['-sS', '--max-time', '20', '-A', UA, url], { maxBuffer: 20 * 1024 * 1024 });
      const parsed = JSON.parse(stdout);
      if (Array.isArray(parsed.hits)) {
        body = parsed;
        break;
      }
      await sleep(1500 * (attempt + 1));
    } catch {
      await sleep(1500 * (attempt + 1));
    }
  }
  if (!body || !Array.isArray(body.hits) || body.hits.length === 0) break;

  for (const p of body.hits) {
    fetched++;
    const code = clean(p.code);
    if (!/^\d{8,14}$/.test(code) || byBarcode.has(code)) continue;
    if (p.obsolete) { dropped++; continue; }

    const rawName = clean(p.product_name_hr || p.product_name || p.product_name_en || p.product_name_de);
    const enName = clean(p.product_name_en || p.product_name || p.product_name_hr || p.product_name_de);
    if (!rawName || rawName.length < 2 || rawName.length > 110) { dropped++; continue; }

    const analysis = Array.isArray(p.ingredients_analysis_tags) ? p.ingredients_analysis_tags : [];
    const cats = Array.isArray(p.categories) ? p.categories : (Array.isArray(p.categories_tags) ? p.categories_tags : []);
    const ingTags = Array.isArray(p.ingredients_tags) ? p.ingredients_tags : [];
    const ingText = clean(p.ingredients_text || p.ingredients_text_hr || p.ingredients_text_en || p.ingredients_text_de);
    const combinedText = `${rawName} ${enName}`;
    const isExplicitVeg = VEG_HINT_RE.test(combinedText) || analysis.includes('en:vegan') || analysis.includes('en:vegetarian');

    if (analysis.includes('en:non-vegetarian')) { dropped++; continue; }
    if (!isExplicitVeg) {
      if (cats.some((c) => BAD_CAT_RE.test(c))) { dropped++; continue; }
      if (MEAT_RE.test(combinedText) || HR_MEAT_RE.test(combinedText)) { dropped++; continue; }
      if (ingTags.some((t) => BAD_ING_RE.test(t)) || /\b(gelatin|želatin|zelatin|svinjsk|goveđ|pileć)/i.test(ingText)) { dropped++; continue; }
    }

    const n = offNutrients(p.nutriments ?? {});
    if (!plausible(n)) { dropped++; continue; }

    const brandRaw = Array.isArray(p.brands) ? p.brands[0] : String(p.brands ?? '').split(',')[0];
    const brand = clean(brandRaw).replace(/^[a-z]{2}:/i, '').trim();
    const displayEn = brand && !enName.toLowerCase().includes(brand.toLowerCase()) ? `${enName} (${brand})` : enName;
    if (/\b(beef|chicken|pork|gelatin|salmon)\b/i.test(displayEn)) { dropped++; continue; }
    const displayHr = hrNames[`off-${code}`] || (brand && !rawName.toLowerCase().includes(brand.toLowerCase()) ? `${rawName} (${brand})` : rawName);

    const cat = offCategory(cats);
    const row = {
      i: `off-${code}`,
      s: 'O',
      e: displayEn,
      c: cat,
      n: KEYS.map((k) => n[k]),
      h: displayHr,
      hs: 'o',
      b: code,
    };

    const serving = Number(p.serving_quantity);
    if (serving > 0 && serving < 2000) {
      const label = clean(p.serving_size || `${Math.round(serving)} g`).slice(0, 40);
      row.p = [[label, 'serving', 1, Math.round(serving)]];
    }
    if (analysis.includes('en:vegetarian') || analysis.includes('en:vegan')) row.v = 1;
    if (analysis.includes('en:vegan')) row.g = 1;
    else if (analysis.includes('en:non-vegan')) row.g = 0;

    const a = absorbTags(displayEn, cat, n);
    if (a.length) row.a = a;

    byBarcode.set(code, row);
    added++;
  }

  if (page % 20 === 0 || page === MAX_PAGES) {
    console.log(`Page ${page}/${MAX_PAGES}: fetched=${fetched}, added=${added}, total=${byBarcode.size}`);
  }
  await sleep(180);
}

const allFoods = [...byBarcode.values()];
const offJson = JSON.stringify({ v: 1, foods: allFoods });
await writeFile(path.join(OUT, 'off.json'), offJson);

index.builtAt = new Date().toISOString().slice(0, 10);
index.chunks.off = allFoods.length;
await writeFile(path.join(OUT, 'index.json'), JSON.stringify(index));

console.log(JSON.stringify({
  before: startCount,
  added,
  after: allFoods.length,
  dropped,
  rawKB: Math.round(offJson.length / 1024),
  gzipKB: Math.round(gzipSync(offJson).length / 1024),
}, null, 2));
