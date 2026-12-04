// Builds src/data/foods/{usda,off,index}.json from the cache (run `npm run foods:download` first, or `npm run foods:build -- --download`).
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { KEYS, NUTRIENTS } from './nutrients.mjs';
import { loadUsda } from './usda.mjs';
import { loadOff } from './off.mjs';
import { translateHr } from './hr.mjs';
import { dailyDozen, plantSpecies, veganFlag, absorbTags } from './classify.mjs';
import { GI_BY_NAME, GI_SOURCE, giSourceLine } from './gi.mjs';
import { PRICE_MAP } from './price-map.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CACHE = path.join(ROOT, '.cache/foods');
const OUT = path.join(ROOT, 'src/data/foods');
if (process.argv.includes('--download') || !existsSync(path.join(CACHE, 'usda-sr'))) {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/foods/download.mjs')], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
}

// Reviewed machine translations (food id -> Croatian name) for every food without a curated/glossary/OFF Croatian name.
const hrNames = JSON.parse(await readFile(path.join(ROOT, 'scripts/foods/hr-names.json'), 'utf8'));
const priceFoods = JSON.parse(await readFile(path.join(OUT, 'price-foods.json'), 'utf8'));
const priceById = new Map(priceFoods.map((p) => [p.id, p]));

const usdaOnly = !existsSync(path.join(CACHE, 'off')) && existsSync(path.join(OUT, 'off.json'));
const { foods: usda, stats: usdaStats } = await loadUsda(CACHE);
const existingOff = usdaOnly ? JSON.parse(await readFile(path.join(OUT, 'off.json'), 'utf8')).foods : null;
const { foods: off, stats: offStats } = usdaOnly ? { foods: [], stats: { reused: existingOff.length } } : await loadOff(CACHE);

// Foundation wins over an SR Legacy entry with the same description
const seen = new Map();
const usdaFoods = [];
for (const f of usda.sort((a, b) => Number(b.foundation) - Number(a.foundation))) {
  if (seen.has(f.en)) continue;
  seen.set(f.en, f);
  usdaFoods.push(f);
}

const nameToFood = seen;
for (const n of Object.keys(GI_BY_NAME)) if (!nameToFood.has(n)) throw new Error(`gi: USDA food not found: ${n}`);
const priceMap = {}; // price id -> food id
const priceOf = new Map(); // food id -> first price id
for (const [pid, desc] of Object.entries(PRICE_MAP)) {
  if (!priceById.has(pid)) throw new Error(`price-map: unknown price id ${pid}`);
  if (!desc) { priceMap[pid] = null; continue; }
  let id;
  if (desc.startsWith('off-')) {
    const hasOff = usdaOnly ? existingOff.some((o) => o.i === desc) : off.some((o) => `off-${o.barcode}` === desc);
    if (!hasOff) throw new Error(`price-map: OFF product not found for ${pid}: ${desc}`);
    id = desc;
  } else {
    const f = nameToFood.get(desc);
    if (!f) throw new Error(`price-map: USDA food not found for ${pid}: "${desc}"`);
    id = `u-${f.srcId}`;
  }
  priceMap[pid] = id;
  if (!priceOf.has(id)) priceOf.set(id, pid);
}
for (const p of priceFoods) if (!(p.id in priceMap)) priceMap[p.id] = null; // supplements, skincare, other non-food items

const SRC = { 'usda-foundation': 'F', 'usda-sr': 'S', off: 'O' };
const r3 = (v) => (v == null ? null : Math.round(v * 100) / 100);

function toRow(f) {
  const n = f.nutrients;
  const isOff = f.source === 'off';
  const id = isOff ? `off-${f.barcode}` : `u-${f.srcId}`;
  const pid = priceOf.get(id) ?? null;
  let hr = null, hs = null;
  // OFF: a reviewed correction (hr-names.json) wins over the user-contributed product_name_hr, which is often not Croatian
  if (isOff && !hrNames[id] && f.hr) { hr = f.hr; hs = 'o'; }
  if (!isOff || !hr) {
    const pf = pid && (() => { const p = priceById.get(pid); const oneToOne = [...priceOf.values()].filter((x) => x === pid).length === 1 && Object.values(priceMap).filter((v) => v === id).length === 1; return oneToOne ? p : null; })();
    if (!isOff && pf) { hr = pf.hr.replace(/\s*\([^)]*\)\s*/g, '').trim(); hs = 'c'; }
    else if (hrNames[id]) { hr = hrNames[id]; hs = 'm'; }
    else if (!isOff) { hr = translateHr(f.en); if (hr) hs = 'm'; }
  }
  const vegan = isOff ? f.vegan : veganFlag(f.en, f.cat);
  const vegetarian = isOff ? f.vegetarian : true;
  const tags = [];
  if (!isOff && /^Cheese,/i.test(f.en) && !/cottage|cream|ricotta|processed|spread/i.test(f.en)) tags.push('rennet-unknown');
  const gi = !isOff && f.en in GI_BY_NAME ? GI_BY_NAME[f.en] : null;
  const avail = n.carbs == null ? null : Math.max(0, n.carbs - (n.fibre ?? 0));
  const row = { i: id, s: SRC[f.source], e: f.en, c: f.cat, n: KEYS.map((k) => n[k]) };
  if (hr) { row.h = hr; row.hs = hs; }
  if (isOff) row.b = f.barcode;
  if (f.portions.length) row.p = f.portions.map((p) => [p.label, p.unit, p.qty, p.g]);
  if (vegetarian != null) row.v = vegetarian ? 1 : 0;
  if (vegan != null) row.g = vegan ? 1 : 0;
  const dd = isOff ? null : dailyDozen(f.en, f.cat);
  if (dd) row.d = dd;
  const sp = isOff ? null : plantSpecies(f.en, f.cat);
  if (sp) row.sp = sp;
  if (gi != null) { row.gi = gi; row.gs = giSourceLine(f.en); if (avail != null) row.gl = r3((gi * avail) / 100); }
  const a = absorbTags(f.en, f.cat, n);
  if (a.length) row.a = a;
  if (pid) row.pr = pid;
  if (tags.length) row.t = tags;
  return row;
}

const usdaRows = usdaFoods.map(toRow);
const offRows = usdaOnly ? existingOff : off.map(toRow);
const noHr = [...usdaRows, ...offRows].filter((r) => !r.h).map((r) => `${r.i} ${r.e}`);
if (noHr.length) throw new Error(`hr-names.json is missing ${noHr.length} foods, e.g.:\n${noHr.slice(0, 10).join('\n')}`);
const unusedHr = Object.keys(hrNames).filter((k) => ![...usdaRows, ...offRows].some((r) => r.i === k));
if (unusedHr.length) console.warn(`hr-names.json: ${unusedHr.length} ids no longer in the database`);

const stat = (rows) => ({
  count: rows.length,
  hr: rows.filter((r) => r.h).length,
  nullShare: Object.fromEntries(KEYS.map((k, i) => [k, Math.round((rows.filter((r) => r.n[i] == null).length / rows.length) * 1000) / 10])),
});
const index = {
  version: 1,
  builtAt: new Date().toISOString().slice(0, 10),
  nutrients: NUTRIENTS.map((n) => ({ key: n.key, unit: n.unit })),
  chunks: { usda: usdaRows.length, off: offRows.length },
  giSource: GI_SOURCE,
  priceMap,
};
await mkdir(OUT, { recursive: true });
const files = { 'usda.json': { v: 1, foods: usdaRows }, ...(usdaOnly ? {} : { 'off.json': { v: 1, foods: offRows } }), 'index.json': index };
const sizes = {};
for (const [f, data] of Object.entries(files)) {
  const s = JSON.stringify(data);
  await writeFile(path.join(OUT, f), s);
  sizes[f] = { raw: s.length, gzip: gzipSync(s).length };
}
const summary = { usda: stat(usdaRows), off: stat(offRows), usdaStats, offStats, sizes, priceUnmapped: Object.entries(priceMap).filter(([, v]) => !v).map(([k]) => k),
  usdaBySource: { foundation: usdaFoods.filter((f) => f.foundation).length, sr: usdaFoods.filter((f) => !f.foundation).length } };
console.log(JSON.stringify(summary, null, 1));
