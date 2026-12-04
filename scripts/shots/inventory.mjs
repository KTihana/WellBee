// E2E + screenshots for Nutrition > Inventory. HEADLESS only (Chromium and WebKit; phone 390x844 in Sunset, Lavender and Mono; desktop 1280x800).
// Shots: empty, seeded, shopping list (grouped by store), tick -> moved, scan -> added (scanner stub from scripts/shots/barcode.mjs), item sheet, Today use-soon line.
// Usage: node scripts/shots/inventory.mjs [baseUrl] [--only=chromium|webkit] [--view=phone-light]   (dev server running; screenshots go to screenshots/inventory-*)
import { chromium, webkit } from 'playwright';
import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';
import { mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const VIEW = process.argv.find((a) => a.startsWith('--view='))?.slice(7);
const PIN = '246810';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };

const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return key(d); };

prepareZXingModule({ overrides: { wasmBinary: readFileSync(path.join(ROOT, 'node_modules/zxing-wasm/dist/writer/zxing_writer.wasm')) } });
const CODES = { found: '3850102043613' };
const png = {};
for (const [k, v] of Object.entries(CODES)) {
  const r = await writeBarcode(v, { format: 'EAN-13', scale: 5, withQuietZones: true, withHRT: true });
  png[k] = Buffer.from(await r.image.arrayBuffer()).toString('base64');
}
const OFF = { [CODES.found]: { code: CODES.found, status: 1, product: { product_name: 'Oat bar with berries', brands: 'Example Brand', serving_quantity: '30', nutriments: { 'energy-kcal_100g': 412, proteins_100g: 7.5, carbohydrates_100g: 62, fat_100g: 14.2 }, ingredients_tags: ['en:oat-flakes'], ingredients_analysis_tags: ['en:vegan'], labels_tags: [] } } };

/** Camera stub (same as barcode.mjs): a canvas stream showing a real EAN-13; window.__show(key) swaps it. native = also stub BarcodeDetector. */
const initScript = ({ png, codes, native }) => {
  let cur = null; const imgs = {};
  for (const k of Object.keys(png)) { const bytes = Uint8Array.from(atob(png[k]), (c) => c.charCodeAt(0)); createImageBitmap(new Blob([bytes], { type: 'image/png' })).then((b) => { imgs[k] = b; }, () => undefined); }
  window.__show = (k) => { cur = k; };
  const canvas = document.createElement('canvas'); canvas.width = 720; canvas.height = 960;
  const ctx = canvas.getContext('2d');
  const draw = () => { const g = ctx.createLinearGradient(0, 0, 720, 960); g.addColorStop(0, '#6e6a72'); g.addColorStop(1, '#3d3a44'); ctx.fillStyle = g; ctx.fillRect(0, 0, 720, 960); const i = cur && imgs[cur]; if (i) { const w = 330, h = (i.height / i.width) * w; ctx.drawImage(i, (720 - w) / 2, (960 - h) / 2, w, h); } };
  setInterval(draw, 80); draw();
  let stream = null;
  const install = () => { try { stream ??= canvas.captureStream(15); const fake = async () => stream.clone(); Object.defineProperty(MediaDevices.prototype, 'getUserMedia', { value: fake, configurable: true, writable: true }); try { Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: fake, configurable: true, writable: true }); } catch { /* prototype stub is enough */ } } catch { /* no camera */ } };
  install(); document.addEventListener('DOMContentLoaded', install);
  if (native) window.BarcodeDetector = class { static async getSupportedFormats() { return ['ean_13', 'ean_8']; } async detect() { return cur ? [{ rawValue: codes[cur] }] : []; } };
};

const VIEWS = [['phone-sunset', 390, 844, 'light'], ['phone-lavender', 390, 844, 'lavender'], ['phone-mono', 390, 844, 'mono'], ['desktop', 1280, 800, 'light']].filter(([n]) => !VIEW || n === VIEW);
const SEED = [
  { name: 'Tofu', location: 'fridge', expiry: inDays(0), quantity: 1, unit: 'pcs', priceId: 'tofu_natural' },
  { name: 'Rocket', location: 'fridge', expiry: inDays(2), quantity: 1, unit: 'pcs', priceId: 'arugula' },
  { name: 'Soy milk', location: 'fridge', expiry: inDays(1), quantity: 2, unit: 'pcs', priceId: 'soy_milk_fortified' },
  { name: 'Eggs', location: 'fridge', expiry: inDays(18), quantity: 6, unit: 'pcs', priceId: 'eggs_10' },
  { name: 'Edamame', location: 'freezer', expiry: inDays(170), quantity: 1, unit: 'pcs', priceId: 'frozen_edamame' },
  { name: 'Rolled oats', location: 'pantry', expiry: inDays(150), quantity: 1, unit: 'pcs', priceId: 'oats_rolled' },
  { name: 'Chickpeas (canned)', location: 'pantry', expiry: inDays(600), quantity: 3, unit: 'pcs', priceId: 'chickpeas_canned' },
];

for (const [engName, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  if (ONLY && ONLY !== engName) continue;
  for (const [vname, w, h, theme] of VIEWS) {
    const tag = `${engName}/${vname}`;
    const browser = await engine.launch({ headless: true });
    const phone = w < 600;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: phone && engName === 'chromium' });
    await ctx.addInitScript(initScript, { png, codes: CODES, native: engName === 'chromium' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.route('**/world.openfoodfacts.org/**', async (route) => {
      const req = route.request();
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'User-Agent,X-User-Agent,Content-Type', 'access-control-allow-methods': 'GET,OPTIONS' };
      if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const code = new URL(req.url()).pathname.split('/').pop();
      return route.fulfill({ status: OFF[code] ? 200 : 404, headers: cors, contentType: 'application/json', body: JSON.stringify(OFF[code] ?? { code, status: 0 }) });
    });
    const shot = async (name) => { const f = path.join(OUT, `inventory-${name}-${engName}-${vname}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f); };
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    const go = async (hash) => { await page.evaluate(() => { location.hash = '#/calendar'; }); await page.waitForTimeout(250); await page.evaluate((x) => { location.hash = x; }, hash); await page.waitForTimeout(900); };
    let last = 'start';
    try {
      await page.goto(`${BASE}/?theme=${theme}#/`, { waitUntil: 'networkidle' });
      if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
      const later = page.locator('[data-testid=setup-later]');
      if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
      await page.waitForTimeout(1200);

      // 1. Empty: the page still invites (starter chips), nothing required.
      last = 'empty';
      await go('#/nutrition/inventory');
      await page.locator('[data-testid=inventory]').waitFor();
      if (!(await page.locator('[data-testid=usual]').count())) fail(`${tag}: no starter chips on an empty Inventory`);
      if (!(await page.locator('[data-testid=inv-empty]').count())) fail(`${tag}: empty text missing`);
      await shot('1-empty');

      // 2. One-tap usual: Eggs -> fridge with its shelf life (21 days) and a toast.
      last = 'usual';
      await page.locator('[data-testid=usual]', { hasText: 'Eggs' }).click();
      await page.locator('[data-testid=group-fridge]').waitFor();
      if (!/Eggs/.test(await page.locator('[data-testid=group-fridge]').innerText())) fail(`${tag}: Eggs not in the fridge group`);
      if (!/3 weeks left/.test(await page.locator('[data-testid=group-fridge]').innerText())) fail(`${tag}: Eggs not 21 days (3 weeks)`);
      if (!(await page.getByText('Undo', { exact: true }).first().isVisible().catch(() => false))) fail(`${tag}: no Undo toast after adding`);
      await page.getByText('Undo', { exact: true }).first().click(); await page.waitForTimeout(400);
      if (await page.locator('[data-testid=group-fridge]').count()) fail(`${tag}: Undo did not remove Eggs`);

      // 3. Seeded inventory.
      last = 'seed';
      await page.evaluate(async (items) => {
        const { logService } = await import('/src/lib/log/index.ts');
        for (const i of items) await logService('inventory').create({ kind: 'food', prices: [], ...i });
      }, SEED);
      await go('#/nutrition/inventory');
      await page.locator('[data-testid=use-soon]').waitFor();
      const soonTxt = await page.locator('[data-testid=use-soon]').innerText();
      if (!/Tofu/.test(soonTxt) || !/Use today/.test(soonTxt) || !/Use soon/.test(soonTxt) || /Eggs/.test(soonTxt)) fail(`${tag}: Use soon card wrong: ${soonTxt}`);
      if ((await page.locator('[data-testid=use-soon] [data-testid=inv-item]').first().innerText()).indexOf('Tofu') < 0) fail(`${tag}: Tofu (today) not first`);
      for (const p of ['fridge', 'freezer', 'pantry']) if (!(await page.locator(`[data-testid=group-${p}]`).count())) fail(`${tag}: group ${p} missing`);
      await shot('2-seeded');

      // 4. Use: Soy milk x2 counts down, Tofu is used up; Undo brings Tofu back.
      last = 'use';
      await page.locator('[data-testid=use-soon] [data-testid=inv-item]', { hasText: 'Soy milk' }).locator('[data-testid=inv-use]').click();
      await page.waitForTimeout(400);
      if (/×2/.test(await page.locator('[data-testid=use-soon]').innerText())) fail(`${tag}: soy milk count did not go down`);
      await page.locator('[data-testid=use-soon] [data-testid=inv-item]', { hasText: 'Tofu' }).locator('[data-testid=inv-use]').click();
      await page.waitForTimeout(400);
      if (/Tofu/.test(await page.locator('[data-testid=use-soon]').innerText())) fail(`${tag}: Tofu still listed after Use`);
      await page.getByText('Undo', { exact: true }).first().click(); await page.waitForTimeout(500);
      if (!/Tofu/.test(await page.locator('[data-testid=use-soon]').innerText())) fail(`${tag}: Undo did not restore Tofu`);

      // 5. Edit sheet (optional, behind the row).
      last = 'sheet';
      await page.locator('[data-testid=group-fridge] [data-testid=inv-item]', { hasText: 'Eggs' }).locator('.inv-row__main').click();
      await page.locator('[data-testid=inv-sheet][open]').waitFor();
      await page.waitForTimeout(300);
      await shot('3-item-sheet');
      await page.locator('[data-testid=inv-sheet] [aria-label=Close], [data-testid=inv-sheet] .ui-btn:has-text("Close")').first().click().catch(() => page.keyboard.press('Escape'));
      await page.waitForTimeout(300);

      // 6. Shopping list: grouped by cheapest store; items without price data under Any store.
      last = 'shopping';
      for (const n of ['Tofu', 'Bananas', 'Rolled oats', 'Candles']) { await page.locator('[data-testid=list-input]').fill(n); await page.locator('[data-testid=list-add-btn]').click(); await page.waitForTimeout(250); }
      await page.waitForTimeout(500);
      const groups = await page.locator('[data-testid=store-group]').evaluateAll((els) => els.map((e) => ({ store: e.getAttribute('data-store'), text: e.innerText })));
      if (groups.length < 2) fail(`${tag}: shopping list not grouped by store: ${JSON.stringify(groups)}`);
      if (groups.at(-1)?.store !== '' || !/Candles/.test(groups.at(-1)?.text ?? '')) fail(`${tag}: Any store group should be last and hold Candles`);
      if (!/Shopping list \(4\)/.test(await page.locator('[data-testid=shopping]').innerText())) fail(`${tag}: count in title wrong`);
      await page.locator('[data-testid=shopping]').scrollIntoViewIfNeeded();
      await shot('4-shopping');

      // 7. Tick: Bananas moves into the pantry (shelf life inferred), the list shrinks; Undo puts it back.
      last = 'tick';
      await page.locator('[data-testid=list-item]', { hasText: 'Bananas' }).locator('.ui-check').click();
      await page.waitForTimeout(600);
      if (!/Bananas/.test(await page.locator('[data-testid=stock]').innerText())) fail(`${tag}: ticked Bananas not in Inventory`);
      if (!/Shopping list \(3\)/.test(await page.locator('[data-testid=shopping]').innerText())) fail(`${tag}: list count did not drop`);
      if (!(await page.getByText('Undo', { exact: true }).first().isVisible().catch(() => false))) fail(`${tag}: no Undo toast after tick`);
      await shot('5-ticked-moved');
      await page.getByText('Undo', { exact: true }).first().click(); await page.waitForTimeout(500);
      if (!/Shopping list \(4\)/.test(await page.locator('[data-testid=shopping]').innerText())) fail(`${tag}: Undo of tick did not restore the list`);
      await page.locator('[data-testid=list-item]', { hasText: 'Bananas' }).locator('.ui-check').click(); await page.waitForTimeout(500);

      // 8. Scan: the reused scanner, product lands in Inventory with a shelf life.
      last = 'scan';
      await page.locator('[data-testid=inv-scan]').click();
      await page.locator('[data-testid=scan-ask]').waitFor({ timeout: 5000 });
      await page.locator('[data-testid=scan-ask-yes]').click();
      await page.locator('[data-testid=scan-view][data-cam=on]').waitFor({ timeout: 20000 });
      await page.waitForTimeout(500);
      await shot('6-scan');
      await page.evaluate((k) => window.__show(k), 'found');
      await page.locator('[data-testid=scan-sheet]').waitFor({ state: 'detached', timeout: 20000 });
      await page.evaluate(() => window.__show(null));
      await page.waitForTimeout(600);
      if (!/Oat bar with berries/.test(await page.locator('[data-testid=stock]').innerText())) fail(`${tag}: scanned product not in Inventory`);
      await shot('7-scan-added');

      // 9. Today: one quiet line for what goes off today or tomorrow.
      last = 'today';
      await go('#/');
      const note = page.locator('[data-testid=use-soon-note]');
      if (await note.waitFor({ timeout: 4000 }).then(() => true, () => false)) {
        if (!/Use tofu today/.test(await note.innerText())) fail(`${tag}: Today note text: ${await note.innerText()}`);
        await shot('8-today-note');
      } else console.log(`${tag}: Today does not render <UseSoonNote/> yet (placed by the Today worker)`);
      if (errs.length) fail(`${tag} page errors: ${errs.join(' | ')}`);
      console.log(tag, 'done');
    } catch (e) { fail(`${tag}: threw at "${last}": ${String(e).split('\n')[0]}`); await shot(`fail-${last}`).catch(() => undefined); }
    await browser.close();
  }
}
process.exit(failed ? 1 : 0);
