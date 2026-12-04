// E2E + screenshots for the Skin care and Hair care redesign (same layout, shared components). HEADLESS only (Chromium and WebKit).
// Views: phone 390x844 in light and mono, Croatian light, desktop 1280x800. Covers: main screens (empty and with products), tick in place (the card never resizes),
// Done all, Morning | Evening, the editor (steps, days, extra routine), the day sheet, the More list and each page under it, the month plan.
// Usage: node scripts/shots/care.mjs [baseUrl] [--only=chromium|webkit] [--view=phone-light]   (dev server running; screenshots go to screenshots/care-*)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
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

const VIEWS = [['phone-light', 390, 844, 'light', 'en'], ['phone-mono', 390, 844, 'mono', 'en'], ['phone-hr', 390, 844, 'light', 'hr'], ['desktop', 1280, 800, 'light', 'en']].filter(([n]) => !VIEW || n === VIEW);
const SKIN = [['Gentle cleanser', 'cleanser'], ['Retinol serum', 'retinoid'], ['Glycolic toner', 'aha'], ['Vitamin C serum', 'vitc'], ['Barrier cream', 'moisturiser'], ['Daily SPF 50', 'spf']];
const HAIR = [['Gentle shampoo', 'shampoo'], ['Light conditioner', 'conditioner'], ['Repair mask', 'mask'], ['Argan oil', 'oil'], ['Heat spray', 'heat']];

for (const [engName, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  if (ONLY && ONLY !== engName) continue;
  for (const [vname, w, h, theme, lang] of VIEWS) {
    const tag = `${engName}/${vname}`;
    const browser = await engine.launch({ headless: true });
    const phone = w < 600;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: phone && engName === 'chromium' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    const shot = async (name, full = true) => { const f = path.join(OUT, `care-${name}-${engName}-${vname}-${stamp}.png`); await page.screenshot({ path: f, fullPage: full }); console.log(f); };
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    const unlock = async () => { if (await page.locator('.lock').isVisible().catch(() => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); } };
    const go = async (hash) => {
      await unlock();
      await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900);
      await unlock(); await page.waitForTimeout(300);
    };
    const tid = (x) => page.locator(`[data-testid="${x}"]`);
    const box = async (sel) => page.locator(sel).first().boundingBox();
    const addProducts = async (sec, list) => {
      await go(`#/${sec === 'skin' ? 'skincare' : 'haircare'}/products`);
      for (const [name, type] of list) {
        await unlock();
        await tid(`${sec}-add`).click();
        await page.locator('dialog[open] .prod-search__input').fill(name);
        await page.locator('dialog[open] [data-testid=prod-own]').first().click();
        await page.locator(`dialog[open] [data-testid=prod-own-type-${type}]`).click();
        await page.locator('dialog[open] [data-testid=prod-save]').click(); await page.waitForTimeout(600);
      }
      await page.waitForTimeout(6500); // let the last toast go
    };
    let last = 'start';
    try {
      await page.goto(`${BASE}/?theme=${theme}#/`, { waitUntil: 'networkidle' });
      if (lang === 'hr') { await page.evaluate(() => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'hr' }, version: 0 }))); await page.reload({ waitUntil: 'networkidle' }); }
      if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
      const later = page.locator('[data-testid=setup-later]');
      if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
      await page.waitForTimeout(1200);

      // ---------- Skin care ----------
      last = 'skin empty';
      await go('#/skincare/today');
      await tid('skincare').waitFor();
      await shot('skin-01-empty');
      await addProducts('skin', SKIN);
      last = 'skin main';
      await go('#/skincare/today');
      await tid('skin-today').waitFor();
      if (await page.locator('.subtabs .ui-chip').count() !== 7) fail(`${tag}: skin tabs`); // Today, Plan, Products, Progress, Massage, Masks, Microneedling
      await tid('skin-when-am').click(); await page.waitForTimeout(200);
      await shot('skin-02-main-am');
      const rows = await tid('skin-step').count();
      if (rows < 3) fail(`${tag}: morning routine has ${rows} rows`);
      const card0 = await box('[data-testid=skin-today]');
      await tid('skin-step').first().click(); await page.waitForTimeout(400);
      const card1 = await box('[data-testid=skin-today]');
      if (Math.abs(card0.height - card1.height) > 0.5 || Math.abs(card0.width - card1.width) > 0.5) fail(`${tag}: card reflowed on tick`);
      if ((await tid('skin-step').first().getAttribute('aria-checked')) !== 'true') fail(`${tag}: first step not ticked`);
      for (let i = 1; i < rows; i++) { await tid('skin-step').nth(i).click(); await page.waitForTimeout(150); }
      await page.waitForTimeout(400);
      if (await tid('skin-step').evaluateAll((els) => els.every((e) => e.getAttribute('aria-checked') === 'true')) !== true) fail(`${tag}: not all steps ticked`);
      await shot('skin-03-done-all');
      for (let i = 0; i < rows; i++) { await tid('skin-step').nth(i).click(); await page.waitForTimeout(150); }
      await page.waitForTimeout(300);
      // body box: add lips, tick, no resize
      await tid('skin-addon-lips').click(); await page.waitForTimeout(600);
      const b0 = await box('[data-testid=skin-addons]');
      await tid('skin-addon-lips').click(); await page.waitForTimeout(400);
      const b1 = await box('[data-testid=skin-addons]');
      if (Math.abs(b0.height - b1.height) > 0.5) fail(`${tag}: body box resized on tick`);
      await tid('skin-feel-good').click(); await page.waitForTimeout(300);
      await tid('skin-when-pm').click(); await page.waitForTimeout(250);
      await page.waitForTimeout(6500);
      await shot('skin-04-main-pm');
      // the routine editor now lives on the Plan tab: the routines card, then More (skin type, calendar, back to suggested)
      await go('#/skincare/plan'); await page.waitForTimeout(500);
      await tid('skin-routines-more').click(); await tid('skin-routines-more-body').waitFor(); await page.waitForTimeout(300);
      await shot('skin-05-editor', false);
      await tid('skin-type-oily').click(); await page.waitForTimeout(250);
      if ((await tid('skin-type-oily').getAttribute('aria-pressed')) !== 'true' && (await tid('skin-type-oily').getAttribute('aria-checked')) !== 'true') fail(`${tag}: skin type did not stick`);
      await shot('skin-06-editor-days', false);
      await tid('skin-routines-more').click(); await page.waitForTimeout(300);
      // the day sheet opens from the month on the Plan tab (the Today week strip is gone)
      await tid('skin-cell').nth(10).click(); await tid('skin-dayview').waitFor(); await page.waitForTimeout(300);
      await shot('skin-07-day-sheet', false);
      await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      for (const k of ['plan', 'products', 'progress', 'massage', 'treatments']) {
        await go(`#/skincare/${k}`); await page.waitForTimeout(500);
        if (k === 'plan') {
          await tid('skin-plan-add').click(); await tid('skin-extra').waitFor(); await page.waitForTimeout(500);
          await tid('skin-extra').locator('input.ui-input').first().fill('Clay mask'); await tid('skin-extra').locator('input.ui-input').first().blur(); await page.waitForTimeout(400);
          await shot('skin-08-add-routine', false);
          await page.keyboard.press('Escape'); await page.waitForTimeout(500);
        }
        if (k === 'treatments') {
          await tid('skin-treat-add').click(); await page.waitForTimeout(700);
          await tid('skin-treat-more').click(); await page.waitForTimeout(300); // "Other day" now sits behind More
          await tid('skin-treat-other').click(); await tid('skin-sess-form').waitFor(); await page.waitForTimeout(300); await shot('skin-09-session-sheet', false);
          await page.keyboard.press('Escape'); await page.waitForTimeout(400);
          await tid('skin-red-mild').first().click().catch(() => undefined);
          await page.waitForTimeout(6500);
        }
        await shot(`skin-09-${k}`);
        if (k === 'progress') {
          await tid('skin-recent-day').first().waitFor().catch(() => undefined);
          await tid('skin-recent-day').first().click(); await tid('skin-dayview').waitFor(); await page.waitForTimeout(300);
          const before = await page.locator('[data-testid=skin-day-step][aria-checked=true]').count();
          await page.locator('[data-testid=skin-day-step]').first().click(); await page.waitForTimeout(400);
          if (await page.locator('[data-testid=skin-day-step][aria-checked=true]').count() === before) fail(`${tag}: tick in the day sheet did nothing`);
          await shot('skin-10-day-sheet-progress', false);
          await page.keyboard.press('Escape'); await page.waitForTimeout(400);
        }
      }
      await go('#/skincare/today');
      await tid('skin-today').waitFor();
      // ---------- Hair care ----------
      last = 'hair empty';
      await go('#/haircare/today');
      await tid('haircare').waitFor();
      await shot('hair-01-empty');
      await addProducts('hair', HAIR);
      last = 'hair main';
      await go('#/haircare/today');
      await tid('hair-today').waitFor();
      await shot('hair-02-main');
      const h0 = await box('[data-testid=hair-today]');
      await tid('hair-step').first().click(); await page.waitForTimeout(400);
      const h1 = await box('[data-testid=hair-today]');
      if (Math.abs(h0.height - h1.height) > 0.5) fail(`${tag}: hair card reflowed on tick`);
      await go('#/haircare/plan'); await page.waitForTimeout(500);
      await tid('hair-routines-more').click(); await tid('hair-routines-more-body').waitFor(); await page.waitForTimeout(300);
      await shot('hair-03-editor', false);
      await tid('hair-routines-more').click(); await page.waitForTimeout(300);
      await tid('hair-cell').nth(10).click(); await tid('hair-dayview').waitFor(); await page.waitForTimeout(300);
      await shot('hair-04-day-sheet', false);
      await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      for (const k of ['plan', 'products', 'progress']) { await go(`#/haircare/${k}`); await page.waitForTimeout(500); await shot(`hair-05-${k}`); }
      await tid('hair-recent-day').first().click(); await tid('hair-dayview').waitFor(); await page.waitForTimeout(300); await shot('hair-06-day-sheet-progress', false);
      await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      await go('#/skincare/insights');
      if (!(await tid('skin-today').waitFor({ timeout: 8000 }).then(() => true, () => false))) fail(`${tag}: /skincare/insights did not land on Today`);
    } catch (e) { fail(`${tag}: stopped at "${last}": ${e.message.split('\n').slice(0, 3).join(' | ')}`); try { await shot('FAILED'); } catch { /* ignore */ } }
    const real = errs.filter((e) => !/favicon|Failed to load resource|net::|ERR_|ResizeObserver loop/.test(e));
    if (real.length) fail(`${tag}: page errors: ${[...new Set(real)].slice(0, 5).join(' | ')}`);
    await browser.close();
  }
}
if (failed) process.exit(1);
console.log('care: ok');
