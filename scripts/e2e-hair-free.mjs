// E2E: Hair care in "When I wash": Today still shows the Wash day routine (steps and products); "Washed today" logs the wash AND ticks the routine, once; ticking the steps one by one logs
// the wash too (no second log); the Calendar then has a done "Hair wash" for today. WebKit + Chromium, phone + desktop. Headless.
// Usage: node scripts/e2e-hair-free.mjs [baseUrl]   (dev server running)
import { chromium, webkit } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(800); };
async function addOwn(page, name) {
  await page.locator('[data-testid=hair-add]').click();
  await page.locator('[data-testid=prod-own]').click();
  await page.locator('#prod-name').fill(name);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
}
/** the Calendar for today lists "Hair wash" (a done one) */
async function calendarWashes(page) {
  await go(page, '/calendar');
  const rows = page.locator('text=Hair wash');
  return rows.count();
}

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  for (const form of ['desktop', 'phone']) {
    const browser = await launcher.launch({ headless: true });
    const page = await browser.newPage({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
    const tag = `${engine}/${form}`;
    try {
      await page.goto(`${BASE}/#/haircare/products`, { waitUntil: 'networkidle' });
      await unlock(page); await page.waitForTimeout(600);
      await addOwn(page, 'Gentle shampoo'); await addOwn(page, 'Hydrating conditioner');
      await go(page, '/haircare/plan');
      await page.locator('[data-testid=hair-wash-log]').click(); await page.waitForTimeout(600);
      await go(page, '/haircare/today');
      const steps = await page.locator('[data-testid=hair-step]').count();
      ok(steps >= 2, `${tag}: When I wash: Today shows the routine (${steps} steps)`);
      ok((await page.locator('[data-testid=hair-free]').count()) === 0, `${tag}: no separate wash card`);
      ok(await page.locator('[data-testid=hair-washed-today]').isVisible(), `${tag}: Washed today sits in the routine card`);
      const before = await calendarWashes(page);
      await go(page, '/haircare/today');
      await page.locator('[data-testid=hair-washed-today]').click(); await page.waitForTimeout(800);
      const ticked = await page.locator('[data-testid=hair-step][aria-checked=true]').count();
      ok(ticked === steps, `${tag}: Washed today ticked the routine (${ticked}/${steps})`);
      const after = await calendarWashes(page);
      ok(after === before + 1, `${tag}: Calendar has the wash for today (${before} -> ${after})`);
      // ticking the steps one by one counts too, and never logs twice
      await go(page, '/haircare/today');
      await page.locator('[data-testid=hair-washed-today]').click(); await page.waitForTimeout(800); // undo: no wash, nothing ticked
      ok((await calendarWashes(page)) === before, `${tag}: the same tap removed the wash`);
      await go(page, '/haircare/today');
      for (const s of await page.locator('[data-testid=hair-step]').all()) { await s.click(); await page.waitForTimeout(250); }
      await page.waitForTimeout(800);
      ok((await calendarWashes(page)) === before + 1, `${tag}: ticking every step logged the wash once`);
    } catch (e) { ok(false, `${tag}: ${e.message.split('\n')[0]}`); }
    await browser.close();
  }
}
console.log(fails ? `${fails} failed` : 'e2e hair free: all ok');
process.exit(fails ? 1 : 0);
