// E2E + screenshots for barcode scanning in Add food. Headless only (Chromium native-detector path, Chromium and WebKit zxing-wasm path).
// The camera is a canvas stream that shows a real EAN-13 image (made with zxing-wasm's writer); Open Food Facts is answered by Playwright
// route interception (no live calls). Chromium gets a stub BarcodeDetector; WebKit has none, so the bundled zxing-wasm decodes the frames.
// Usage: node scripts/shots/barcode.mjs [baseUrl] [--shots]   (dev server running; screenshots go to screenshots/barcode-*)
import { chromium, webkit } from 'playwright';
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';
import { mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const SHOTS = process.argv.includes('--shots');
const PIN = '246810';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };

prepareZXingModule({ overrides: { wasmBinary: readFileSync(path.join(ROOT, 'node_modules/zxing-wasm/dist/writer/zxing_writer.wasm')) } });
const CODES = { found: '3850102043613', veg: '4001686301562', unknown: '9638507' + '4' };
const png = {};
for (const [k, v] of Object.entries(CODES)) {
  const r = await writeBarcode(v, { format: v.length === 8 ? 'EAN-8' : 'EAN-13', scale: 5, withQuietZones: true, withHRT: true });
  png[k] = Buffer.from(await r.image.arrayBuffer()).toString('base64');
}

const OFF = {
  [CODES.found]: { code: CODES.found, status: 1, product: { product_name: 'Oat bar with berries', product_name_hr: 'Zobena pločica s bobicama', brands: 'Example Brand', serving_quantity: '30', quantity: '150 g',
    nutriments: { 'energy-kcal_100g': 412, proteins_100g: 7.5, carbohydrates_100g: 62, fat_100g: 14.2, fiber_100g: 6.4, sugars_100g: 21, salt_100g: 0.25 }, ingredients_tags: ['en:oat-flakes'], ingredients_analysis_tags: ['en:vegan'], labels_tags: [] } },
  [CODES.veg]: { code: CODES.veg, status: 1, product: { product_name: 'Fruit gums', brands: 'Sweet Co', serving_quantity: 25, nutriments: { 'energy-kcal_100g': 349, proteins_100g: 6.9, carbohydrates_100g: 77, fat_100g: 0.1 }, ingredients_tags: ['en:sugar', 'en:gelatin'], labels_tags: [] } },
};

/** Camera stub: a canvas stream drawing a grey "scene" with the current barcode; window.__show(key) swaps it. native = also stub BarcodeDetector. */
const initScript = ({ png, codes, native }) => {
  let cur = null;
  const imgs = {};
  for (const k of Object.keys(png)) { const bytes = Uint8Array.from(atob(png[k]), (c) => c.charCodeAt(0)); createImageBitmap(new Blob([bytes], { type: 'image/png' })).then((b) => { imgs[k] = b; }, () => undefined); }
  window.__show = (k) => { cur = k; };
  const canvas = document.createElement('canvas'); canvas.width = 720; canvas.height = 960;
  const ctx = canvas.getContext('2d');
  const draw = () => {
    const g = ctx.createLinearGradient(0, 0, 720, 960); g.addColorStop(0, '#6e6a72'); g.addColorStop(1, '#3d3a44');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 720, 960);
    const i = cur && imgs[cur];
    if (i) { const w = 330, h = (i.height / i.width) * w; ctx.drawImage(i, (720 - w) / 2, (960 - h) / 2, w, h); }
  };
  setInterval(draw, 80); draw();
  let stream = null;
  const install = () => { try { stream ??= canvas.captureStream(15); const fake = async () => stream.clone(); Object.defineProperty(MediaDevices.prototype, 'getUserMedia', { value: fake, configurable: true, writable: true }); try { Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: fake, configurable: true, writable: true }); } catch { /* prototype stub is enough */ } window.__camOk = true; } catch (e) { window.__camErr = String(e); } };
  install(); document.addEventListener('DOMContentLoaded', install);
  if (native) {
    window.BarcodeDetector = class { static async getSupportedFormats() { return ['ean_13', 'ean_8', 'upc_a', 'upc_e']; } async detect() { return cur ? [{ rawValue: codes[cur] }] : []; } };
  }
};

const runs = [['chromium-native', chromium, true], ['chromium-zxing', chromium, false], ['webkit-zxing', webkit, false]];
const views = SHOTS
  ? [['phone-light', 390, 844, ''], ['phone-mono', 390, 844, '?theme=mono'], ['desktop', 1280, 800, '']]
  : [['phone-light', 390, 844, '']];

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
for (const [rname, engine, native] of runs) {
  if (only && rname !== only) continue;
  for (const [vname, w, h, q] of views) {
    const tag = `${rname}/${vname}`;
    const browser = await engine.launch({ headless: true });
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await ctx.addInitScript(initScript, { png, codes: CODES, native });
    const page = await ctx.newPage();
    const errs = []; const offCalls = []; let last = 'start';
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (process.env.DBG) console.log('console', m.type(), m.text().slice(0, 200)); });
    await page.route('**/world.openfoodfacts.org/**', async (route) => {
      const req = route.request();
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'User-Agent,X-User-Agent,Content-Type', 'access-control-allow-methods': 'GET,OPTIONS' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      offCalls.push(req.url());
      const code = new URL(req.url()).pathname.split('/').pop();
      const body = OFF[code] ?? { code, status: 0, status_verbose: 'product not found' };
      return route.fulfill({ status: OFF[code] ? 200 : 404, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    });
    if (process.env.DBG) page.on('framenavigated', (f) => console.log('NAV', f.url()));
    const shot = async (name) => { if (SHOTS) { const f = path.join(OUT, `barcode-${name}-${rname}-${vname}-${stamp}.png`); await page.screenshot({ path: f }); console.log(f); } };
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    try {
      await page.goto(`${BASE}/${q}#/`, { waitUntil: 'networkidle' });
      if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
      const later = page.locator('[data-testid=setup-later]');
      if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
      await page.goto(`${BASE}/${q}#/nutrition`); await page.waitForTimeout(800);
      if (await page.locator('[data-testid=unlock]').isVisible().catch(() => false) || await page.locator('.keypad').isVisible().catch(() => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForTimeout(500); }
      await page.locator('[data-testid=add-food-btn]').first().click();
      await page.locator('[data-testid=add-food]').waitFor();
      await page.waitForTimeout(400);
      await shot('0-add-food');

      // 1. First Scan: ask once (and not again afterwards).
      last = 'step 1';
      await page.locator('[data-testid=scan-btn]').click();
      await page.locator('[data-testid=scan-ask]').waitFor({ timeout: 5000 });
      await shot('1-ask-once');
      await page.locator('[data-testid=scan-ask-yes]').click();
      await page.locator('[data-testid=scan-view][data-cam=on]').waitFor({ timeout: 20000 });
      await page.waitForTimeout(600);
      await shot('2-scan-sheet');

      // 2. Known product (Open Food Facts answer): card, portion = serving 30 g, one tap logs it.
      last = 'step 2';
      await page.evaluate((k) => window.__show(k), 'found');
      await page.locator('[data-testid=portion]').waitFor({ timeout: 20000 }); await page.evaluate(() => window.__show(null));
      await page.waitForTimeout(300);
      const txt = await page.locator('[data-testid=portion]').innerText();
      if (!/Oat bar with berries/i.test(txt)) fail(`${tag}: product name missing: ${txt}`);
      if (!/412 kcal/.test(txt) || !/per 100 g/.test(txt)) fail(`${tag}: per 100 g line missing: ${txt}`);
      if (await page.locator('[data-testid=portion-grams]').inputValue() !== '30') fail(`${tag}: portion not prefilled with the serving`);
      if (await page.locator('[data-testid=scan-veg]').count()) fail(`${tag}: vegan product flagged`);
      if (offCalls.length !== 1) fail(`${tag}: expected 1 OFF call, got ${offCalls.length}`);
      else {
        const u = new URL(offCalls[0]);
        if (u.pathname !== `/api/v2/product/${CODES.found}` || [...u.searchParams.keys()].join() !== 'fields') fail(`${tag}: OFF URL carries more than the barcode: ${offCalls[0]}`);
      }
      await shot('3-found');
      await page.locator('[data-testid=portion-add]').click();
      await page.locator('[data-testid=add-food]').waitFor({ state: 'detached', timeout: 5000 }).catch(() => fail(`${tag}: sheet did not close after Add`));
      if (!(await page.getByText('Undo', { exact: true }).first().isVisible().catch(() => false))) fail(`${tag}: no Undo toast`);

      // 3. Same product again: from the local cache, no second request. Veg warning product next.
      last = 'step 3';
      await page.locator('[data-testid=add-food-btn]').first().click();
      await page.locator('[data-testid=scan-btn]').click();
      await page.locator('[data-testid=scan-ask]').count().then((n) => n && fail(`${tag}: asked twice`));
      await page.locator('[data-testid=scan-view][data-cam=on]').waitFor({ timeout: 20000 });
      await page.evaluate((k) => window.__show(k), 'found');
      await page.locator('[data-testid=portion]').waitFor({ timeout: 20000 }); await page.evaluate(() => window.__show(null));
      if (offCalls.length !== 1) fail(`${tag}: cached product went online again (${offCalls.length} calls)`);
      await page.locator('[data-testid=add-food] [aria-label="Back"]').click();
      await page.locator('[data-testid=scan-btn]').click();
      await page.locator('[data-testid=scan-view][data-cam=on]').waitFor({ timeout: 20000 });
      await page.evaluate((k) => window.__show(k), 'veg');
      await page.locator('[data-testid=scan-veg]').waitFor({ timeout: 20000 }); await page.evaluate(() => window.__show(null));
      await page.locator('[data-testid=scan-veg-why]').click();
      if (!/gelatin/i.test(await page.locator('[data-testid=scan-veg-text]').innerText())) fail(`${tag}: gelatin reason missing`);
      await shot('4-veg-warning');

      // 4. Unknown product: small form, saved to the cache, then the same portion step.
      last = 'step 4';
      await page.locator('[data-testid=add-food] [aria-label="Back"]').click();
      await page.locator('[data-testid=scan-btn]').click();
      await page.locator('[data-testid=scan-view][data-cam=on]').waitFor({ timeout: 20000 });
      await page.evaluate((k) => window.__show(k), 'unknown');
      await page.locator('[data-testid=unknown-product]').waitFor({ timeout: 20000 }); await page.evaluate(() => window.__show(null));
      await shot('5-unknown');
      const save = page.locator('[data-testid=unknown-save]');
      if (!(await save.isDisabled())) fail(`${tag}: save enabled without a name`);
      await page.locator('[data-testid=unknown-name]').fill('Granny cake');
      await page.locator('[data-testid=unknown-kcal]').fill('350');
      await page.locator('[data-testid=unknown-protein]').fill('4,5');
      await save.click();
      await page.locator('[data-testid=portion]').waitFor();
      const t2 = await page.locator('[data-testid=portion]').innerText();
      if (!/Granny cake/.test(t2) || !/350 kcal/.test(t2)) fail(`${tag}: unknown product not carried to portion: ${t2}`);
      if (/carbohydrate/i.test(await page.locator('[data-testid=scan-per100]').innerText())) fail(`${tag}: unknown carbs shown as a value`);

      // 5. Scanned again: instant from the cache (no new request).
      last = 'step 5';
      const before = offCalls.length;
      await page.locator('[data-testid=add-food] [aria-label="Back"]').click();
      await page.locator('[data-testid=scan-btn]').click();
      await page.locator('[data-testid=scan-view][data-cam=on]').waitFor({ timeout: 20000 });
      await page.evaluate((k) => window.__show(k), 'unknown');
      await page.locator('[data-testid=portion]').waitFor({ timeout: 20000 }); await page.evaluate(() => window.__show(null));
      if (offCalls.length !== before) fail(`${tag}: cached unknown product went online`);
      if (!/Granny cake/.test(await page.locator('[data-testid=portion]').innerText())) fail(`${tag}: cached manual product not found`);

      // 6. Type the number: wrong check digit is refused, a right one works; camera stops on close.
      last = 'step 6';
      await page.locator('[data-testid=add-food] [aria-label="Back"]').click();
      await page.locator('[data-testid=scan-btn]').click();
      await page.locator('[data-testid=scan-type]').click();
      await page.locator('[data-testid=scan-number]').fill('3850102043614');
      await page.locator('[data-testid=scan-find]').click();
      await page.getByText('That number does not look right.').waitFor({ timeout: 3000 }).catch(() => fail(`${tag}: no error for a bad checksum`));
      await page.locator('[data-testid=scan-number]').fill(CODES.found);
      await page.locator('[data-testid=scan-find]').click();
      await page.locator('[data-testid=portion]').waitFor({ timeout: 10000 });
      await page.locator('[data-testid=add-food] [aria-label="Back"]').click();
      await page.locator('[data-testid=scan-btn]').click();
      await page.locator('[data-testid=scan-view][data-cam=on]').waitFor({ timeout: 20000 });
      const live = () => page.evaluate(() => document.querySelector('[data-testid=scan-sheet] video')?.srcObject?.getTracks().some((t) => t.readyState === 'live') ?? false);
      if (!(await live())) fail(`${tag}: camera not live while scanning`);
      await page.evaluate(() => { window.__tracks = document.querySelector('[data-testid=scan-sheet] video').srcObject.getTracks(); });
      await page.locator('[data-testid=scan-sheet] .ui-btn', { hasText: 'Close' }).click();
      await page.waitForTimeout(300);
      if (await page.evaluate(() => window.__tracks.some((t) => t.readyState === 'live'))) fail(`${tag}: camera still on after closing`);
      if (errs.length) fail(`${tag} page errors: ${errs.join(' | ')}`);
      console.log(tag, 'done');
    } catch (e) { if (process.env.DBG) console.log('pageerrors', errs);
      if (process.env.DBG) console.log(await page.evaluate(async () => [typeof window.__show, window.__camOk, window.__camErr, String(navigator.mediaDevices.getUserMedia).slice(0, 60), await navigator.mediaDevices.getUserMedia({ video: true }).then((s) => s.getTracks().length, (x) => x.name)]).catch((x) => String(x))); fail(`${tag} (${last}): ${e.message.split('\n')[0]}`); await page.screenshot({ path: path.join(OUT, `barcode-error-${rname}-${vname}-${stamp}.png`) }).catch(() => undefined); }
    await browser.close();
  }
}
console.log(failed ? 'FAILED' : 'ok');
process.exit(failed ? 1 : 0);
