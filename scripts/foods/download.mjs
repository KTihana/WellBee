// Downloads raw food data into the gitignored cache (.cache/foods/<source>/). Untrusted data: only parsed as JSON, never executed.
// Usage: node scripts/foods/download.mjs [--force]
import { mkdir, writeFile, readdir, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const CACHE = path.join(ROOT, '.cache/foods');
const force = process.argv.includes('--force');
const UA = 'WellBee/0.1 (personal offline food DB build; contact: local)';

const USDA = {
  'usda-foundation': 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_foundation_food_json_2025-12-18.zip',
  'usda-sr': 'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_json_2018-04.zip',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function usda(name, url) {
  const dir = path.join(CACHE, name);
  if (!force && existsSync(dir) && (await readdir(dir)).some((f) => f.endsWith('.json'))) return console.log(`${name}: cached`);
  await mkdir(dir, { recursive: true });
  console.log(`${name}: downloading ${url}`);
  const res = await fetch(url, { headers: { 'user-agent': UA } });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
  for (const [n, data] of Object.entries(files)) {
    const base = path.basename(n);
    if (!base.endsWith('.json') || base !== n.split('/').pop()) continue; // flat json only, no path tricks
    await writeFile(path.join(dir, base), data);
  }
}

const OFF_FIELDS = 'code,product_name,product_name_en,product_name_hr,brands,categories_tags,labels_tags,ingredients_tags,ingredients_analysis_tags,ingredients_text,nutriments,serving_quantity,serving_size,quantity,countries_tags';
// Primary: the Open Food Facts search service (search.openfoodfacts.org), which is far more reliable than the classic /api/v2/search
// (that one 503s under load). Files page-NNN.json from an earlier classic-API run, if present, are merged by the build (dedupe by barcode).
async function off() {
  const dir = path.join(CACHE, 'off');
  await mkdir(dir, { recursive: true });
  for (let page = 1; ; page++) {
    const file = path.join(dir, `s-page-${String(page).padStart(3, '0')}.json`);
    if (!force && existsSync(file)) continue;
    const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent('countries_tags:"en:croatia"')}&page_size=100&page=${page}&fields=${OFF_FIELDS}`;
    let body;
    for (let attempt = 0; attempt < 12; attempt++) {
      const res = await fetch(url, { headers: { 'user-agent': UA } });
      if (res.ok) { body = await res.json(); break; }
      console.log(`off page ${page}: HTTP ${res.status}, retry`);
      await sleep(Math.min(60000, 5000 * (attempt + 1)));
    }
    if (!body) throw new Error(`off page ${page} failed`);
    await writeFile(file, JSON.stringify(body.hits));
    console.log(`off page ${page}/${body.page_count}: ${body.hits.length}`);
    if (page >= body.page_count || body.hits.length === 0) break;
    await sleep(1500);
  }
}

await usda('usda-foundation', USDA['usda-foundation']);
await usda('usda-sr', USDA['usda-sr']);
await off();
console.log('done');
