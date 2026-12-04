// After `vite build`: fills dist/sw.js with the precache list (app shell + built JS/CSS/images) and a version hash of their contents.
// Big lazy wasm files and OCR data are not precached (the service worker keeps them after first use).
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const swFile = path.join(dist, 'sw.js');
if (!existsSync(swFile)) throw new Error('dist/sw.js missing: run vite build first');
const walk = (d) => readdirSync(d).flatMap((n) => { const p = path.join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const files = walk(dist).map((p) => path.relative(dist, p).split(path.sep).join('/'))
  .filter((f) => f !== 'sw.js' && !f.startsWith('ocr/') && !f.endsWith('.map') && !f.endsWith('.wasm') && !f.endsWith('.enc'))
  .sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(path.join(dist, f)));
const version = hash.digest('hex').slice(0, 12);
const list = ['./', ...files.map((f) => `./${f}`)].filter((f) => f !== './');
let sw = readFileSync(swFile, 'utf8');
sw = sw.replace('/*__PRECACHE__*/[]', JSON.stringify(list)).replace("/*__VERSION__*/'dev'", JSON.stringify(version));
writeFileSync(swFile, sw);
console.log(`sw.js: ${list.length} files precached, version ${version}`);
