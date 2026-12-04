// Slim per-store price table for the Inventory shopping list: docs/inventory/price-estimates.json -> src/data/inventory/price-stores.json
// ({ priceId: { Store: EUR } }). Estimates only; the app never calls a price source. Usage: node scripts/foods/price-stores.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = JSON.parse(readFileSync(path.join(ROOT, 'docs/inventory/price-estimates.json'), 'utf8'));
const out = {};
for (const it of src.items) if (it.per_store_eur && Object.keys(it.per_store_eur).length) out[it.id] = it.per_store_eur;
writeFileSync(path.join(ROOT, 'src/data/inventory/price-stores.json'), JSON.stringify(out));
console.log(`${Object.keys(out).length} items written`);
