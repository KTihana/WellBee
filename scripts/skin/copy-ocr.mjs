// Copies the on-device OCR runtime (tesseract.js worker, wasm core, English LSTM data) from node_modules into public/ocr/ (gitignored),
// so the app serves it from its own origin and never calls a CDN. Runs after npm install and before build. Safe to re-run.
import { copyFile, mkdir, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = path.join(ROOT, 'public', 'ocr');
const nm = (...p) => path.join(ROOT, 'node_modules', ...p);
try {
  await mkdir(out, { recursive: true });
  await copyFile(nm('tesseract.js', 'dist', 'worker.min.js'), path.join(out, 'worker.min.js'));
  for (const f of await readdir(nm('tesseract.js-core'))) if (/^tesseract-core-.*lstm\.wasm\.js$/.test(f)) await copyFile(nm('tesseract.js-core', f), path.join(out, f));
  await mkdir(path.join(out, 'lang'), { recursive: true });
  await copyFile(nm('@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz'), path.join(out, 'lang', 'eng.traineddata.gz'));
  console.log('ocr assets copied to public/ocr');
} catch (e) { console.warn('ocr assets not copied:', e.message); }
