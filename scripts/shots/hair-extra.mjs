// Hair Today (scalp chips, heat chip: the card must not resize), shedding check, length photos, skin "Your DNA" with Why? open. HEADLESS (Chromium + WebKit; phone light + mono).
// Usage: node scripts/shots/hair-extra.mjs [baseUrl] [--only=chromium|webkit] [--view=phone-light|phone-mono]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const VIEW = process.argv.find((a) => a.startsWith('--view='))?.slice(7);
const PIN = '246810';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };
const VIEWS = [['phone-light', 'light'], ['phone-mono', 'mono']].filter(([n]) => !VIEW || n === VIEW);
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

for (const [engName, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  if (ONLY && ONLY !== engName) continue;
  for (const [vname, theme] of VIEWS) {
    const tag = `${engName}/${vname}`;
    const browser = await engine.launch({ headless: true });
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
    const shot = async (name) => { const f = path.join(OUT, `hair-${name}-${engName}-${vname}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f); };
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    const unlock = async () => { if (await page.locator('.lock').isVisible().catch(() => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); } };
    const go = async (hash) => { await unlock(); await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); await unlock(); await page.waitForTimeout(300); };
    const tid = (x) => page.locator(`[data-testid="${x}"]`);
    const box = (sel) => page.locator(sel).first().boundingBox();
    let last = 'start';
    try {
      await page.goto(`${BASE}/?theme=${theme}#/`, { waitUntil: 'networkidle' });
      if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
      const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
      await page.waitForTimeout(1000);
      last = 'products';
      await go('#/haircare/products');
      for (const [name, type] of [['Gentle shampoo', 'shampoo'], ['Light conditioner', 'conditioner'], ['Repair mask', 'mask'], ['Heat spray', 'heat']]) {
        await unlock();
        await tid('hair-add').click();
        await page.locator('dialog[open] .prod-search__input').fill(name);
        await page.locator('dialog[open] [data-testid=prod-own]').first().click();
        await page.locator(`dialog[open] [data-testid=prod-own-type-${type}]`).click();
        await page.locator('dialog[open] [data-testid=prod-save]').click(); await page.waitForTimeout(600);
      }
      await page.waitForTimeout(6500);
      // make today a non-wash day: wash tomorrow
      last = 'move wash day';
      await go('#/haircare/plan');
      const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
      const days = await page.locator('[data-testid=hair-day]').evaluateAll((els) => els.map((e) => e.dataset.date));
      const fut = days.find((d) => d > today);
      if (fut) { await page.locator(`[data-testid=hair-day][data-date="${fut}"]`).click(); await tid('hair-dayview').waitFor(); await tid('hair-wash-here').click(); await page.waitForTimeout(800); }
      last = 'today';
      await go('#/haircare/today');
      await tid('hair-today').waitFor();
      await shot('x1-today');
      if (!(await tid('hair-scalp').count())) fail(`${tag}: no scalp chips on a non-wash day`);
      const c0 = await box('[data-testid=hair-today]');
      await tid('hair-scalp-oily').click(); await page.waitForTimeout(500);
      await tid('hair-also-chip').filter({ hasText: /Heat|Toplina/ }).first().click(); await page.waitForTimeout(500);
      const c1 = await box('[data-testid=hair-today]');
      if (Math.abs(c0.height - c1.height) > 0.5) fail(`${tag}: Hair Today card resized on tap (${c0.height} -> ${c1.height})`);
      await page.waitForTimeout(6500);
      await shot('x2-today-scalp-heat');
      last = 'progress';
      await go('#/haircare/progress');
      await tid('hair-shed-more').click(); await page.waitForTimeout(400);
      await tid('hair-photo-file').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG }); await page.waitForTimeout(1200);
      await page.waitForTimeout(6500);
      await shot('x3-progress');
      // (DNA cards live only under /dna now: no skin DNA step here)
    } catch (e) { fail(`${tag}: stopped at "${last}": ${e.message.split('\n').slice(0, 2).join(' | ')}`); try { await shot('FAILED'); } catch { /* ignore */ } }
    await browser.close();
  }
}
if (failed) process.exit(1);
console.log('hair-extra: ok');
