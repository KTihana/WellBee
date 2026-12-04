// E2E: Today supplements checklist (same records as Nutrition > Supplements). Fresh headless profile, WebKit + Chromium.
// Tick on Today -> ticked on Nutrition and stock -1; All taken + Undo; the card keeps its size. SHOTS=1 saves shots (THEME=mono, DESKTOP=1).
// SHOTS=1 saves phone shots (THEME=mono for black & white; DESKTOP=1 for 1280x800). Usage: node scripts/e2e-supp-shelf.mjs [baseUrl]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const SHOTS = process.env.SHOTS === '1';
const THEME = process.env.THEME ?? 'light';
const DESKTOP = process.env.DESKTOP === '1';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
async function unlock(page) {
  const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.locator('.lock').waitFor({ timeout: 8000 }).catch(() => {});
  if (await page.locator('.lock').isVisible()) {
    const create = await page.locator('[data-testid=create-pin]').isVisible();
    await pin(); if (create) { await page.waitForTimeout(300); await pin(); }
    await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 });
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  }
}
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1100); };
const fresh = async (browser) => {
  const ctx = await browser.newContext({ viewport: DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 }, hasTouch: !DESKTOP });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(e.message)) page.errors.push(e.message); }); // that one is a harmless WebKit notice (it also appears on other screens)
  await page.goto(`${BASE}/#/${THEME !== 'light' ? `?theme=${THEME}` : ''}`, { waitUntil: 'networkidle' });
  await unlock(page);
  return page;
};
const tap = (loc) => (DESKTOP ? loc.click() : loc.tap());


for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  try {
    const page = await fresh(browser);
    await go(page, '/nutrition/supplements');
    await tap(page.locator('[data-testid=supp-add]'));
    await page.locator('[data-testid=supp-search]').fill('Acme Zinc');
    await tap(page.locator('[data-testid=supp-add-own]'));
    await page.locator('[data-testid=supp-name]').fill('Zinc Test');
    await tap(page.locator('[data-testid=supp-form-capsule]'));
    await tap(page.locator('[data-testid=supp-step-food-plus]'));
    ok(/2 a day|2 capsules/.test(await page.locator('[data-testid=supp-total]').innerText()) || /2/.test(await page.locator('[data-testid=supp-total]').innerText()), `${engine}: the sheet shows the total a day`);
    await page.locator('[data-testid=supp-count]').fill('60');
    await page.locator('[data-testid=supp-pack]').fill('60');
    await tap(page.locator('[data-testid=supp-save]'));
    await page.waitForTimeout(900);
    const nRows = await page.locator('[data-testid=supp-row]').count();
    await go(page, '/');
    const card = page.locator('[data-testid=pills]');
    await card.waitFor();
    ok(await page.locator('[data-testid=pill]').count() === nRows && nRows >= 1, `${engine}: Today shows every supplement tick (${nRows}), same as Nutrition`);
    ok(/2 capsules/.test(await card.innerText()), `${engine}: rows carry the dose`);
    const h0 = (await card.boundingBox()).height;
    if (SHOTS) { await mkdir('screenshots', { recursive: true }); await page.screenshot({ path: `screenshots/today-supps-${THEME}-${engine}-${DESKTOP ? 'desktop' : 'phone'}-${stamp}.png`, fullPage: true }); }
    await tap(page.locator('[data-testid=pill-tick]').first());
    await page.waitForTimeout(700);
    ok(await page.locator('[data-testid=pill][data-taken="1"]').count() === 1, `${engine}: one tap ticks one row`);
    await go(page, '/nutrition/supplements');
    ok(await page.locator('[data-testid=supp-row][data-taken="1"]').count() === 1, `${engine}: ticked on Nutrition too`);
    ok((await page.locator('[data-testid=supp-product]').first().innerText()).includes('58 left'), `${engine}: 2 capsules took 2 off the count (58 left)`);
    await go(page, '/');
    await tap(page.locator('[data-testid=pill-tick]').first()); // untick: back to 60
    await page.waitForTimeout(700);
    ok(await page.locator('[data-testid=pill][data-taken="1"]').count() === 0, `${engine}: tap again unticks`);
    await tap(page.locator('[data-testid=pills-all]').first());
    await page.waitForTimeout(700);
    ok(await page.locator('[data-testid=pill][data-taken="0"]').count() === 0, `${engine}: All taken ticks the group`);
    ok(Math.abs((await card.boundingBox()).height - h0) < 1, `${engine}: the card did not change size`);
    ok(await page.locator('[data-testid=pills-undo-all]').count() >= 1, `${engine}: the group button turns into Undo`);
    await tap(page.locator('[data-testid=toast] .snack__action'));
    await page.waitForTimeout(800);
    ok(await page.locator('[data-testid=pill][data-taken="0"]').count() === 1, `${engine}: Undo restores the earlier state`);
    // edit how much: tap the NAME (not the tick), 2 -> 1
    await tap(page.locator('[data-testid=pill-open]').first());
    await page.locator('[data-testid=supp-how]').waitFor();
    ok(await page.locator('[data-testid=supp-sheet] [data-testid=supp-how]').count() === 1, `${engine}: the name opens the sheet with How much`);
    await tap(page.locator('[data-testid=supp-step-food-minus]'));
    ok(/1/.test(await page.locator('[data-testid=supp-total]').innerText()), `${engine}: total is 1 a day`);
    await tap(page.locator('[data-testid=supp-save]'));
    await page.waitForTimeout(900);
    ok(/1 capsule\b/.test(await card.innerText()) && !/2 capsules/.test(await card.innerText()), `${engine}: Today now shows 1 capsule`);
    ok(Math.abs((await card.boundingBox()).height - h0) < 1, `${engine}: the card did not change size after editing`);
    await tap(page.locator('[data-testid=pill-tick]').first());
    await page.waitForTimeout(700);
    await go(page, '/nutrition/supplements');
    ok((await page.locator('[data-testid=supp-product]').first().innerText()).includes('59 left'), `${engine}: after the change a tick takes 1 (59 left)`);
    await tap(page.locator('[data-testid=supp-row-open]').first());
    ok(await page.locator('[data-testid=supp-how]').isVisible(), `${engine}: the name opens the sheet on Nutrition too`);
    ok(page.errors.length === 0, `${engine}: no page errors ${page.errors.join(' | ')}`);
    await page.context().close();
  } catch (e) { ok(false, `${engine}: ${e.message}`); }
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
