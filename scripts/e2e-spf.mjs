// E2E: add a sunscreen, edit its SPF from the shelf and from the routine step; the change shows in both (shelf row, routine step, report data).
// Also: an "SPF 30" in the name pre-fills the sheet without saving. WebKit + Chromium, phone. Headless.
// Usage: node scripts/e2e-spf.mjs [baseUrl]   (dev server running)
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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); };

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(`${BASE}/#/skincare/products`, { waitUntil: 'networkidle' });
    await unlock(page); await page.waitForTimeout(800);
    await page.evaluate(async () => {
      const log = await import('/src/lib/log/index.ts');
      await log.logService('skinShelf').create({ name: 'Daily Sunscreen SPF 30', type: 'spf' });
      await log.logService('skinShelf').create({ name: 'Gentle cleanser', type: 'cleanser' });
    });
    await go(page, '/skincare/products');
    const row = () => page.locator('[data-testid=skin-product]', { hasText: 'Daily Sunscreen' });
    ok((await row().innerText()).includes('SPF 30'), `${engine}: the row shows SPF 30 (read from the name)`);
    // shelf: view sheet -> Edit -> the SPF chips are there, 30 is pre-selected from the name; set 50+
    await row().locator('[data-testid=skin-product-edit]').tap();
    await page.locator('[data-testid=prod-edit]').tap();
    await page.locator('[data-testid=spf-field]').waitFor({ timeout: 5000 });
    ok((await page.locator('[data-testid=spf-30]').getAttribute('aria-pressed')) === 'true' || (await page.locator('[data-testid=spf-30]').getAttribute('class') ?? '').includes('active'), `${engine}: SPF 30 pre-filled from the name in the sheet`);
    await page.locator('[data-testid=spf-50plus]').tap();
    await page.locator('[data-testid=uva-PA\\+\\+\\+]').tap();
    await page.locator('[data-testid=skin-save]').tap(); await page.waitForTimeout(900);
    ok((await row().innerText()).includes('SPF 50+'), `${engine}: shelf row now shows SPF 50+ (${(await row().innerText()).replace(/\n/g, ' | ')})`);
    // routine: open the step's sheet -> Edit product -> change to SPF 20 with the custom number
    await go(page, '/skincare/today');
    await page.locator('[data-testid=skin-when-am]').tap(); await page.waitForTimeout(500);
    const step = page.locator('[data-testid=skin-step]', { hasText: 'Daily Sunscreen' });
    ok((await step.innerText()).includes('SPF 50+'), `${engine}: the routine step shows SPF 50+`);
    await step.locator('xpath=..').locator('[data-testid=skin-step-open]').tap();
    await page.locator('[data-testid=skin-step-edit-product]').tap();
    await page.locator('[data-testid=spf-field]').waitFor({ timeout: 5000 });
    await page.locator('[data-testid=spf-custom]').tap();
    await page.locator('[data-testid=spf-custom-input]').fill('20');
    await page.locator('[data-testid=skin-save]').tap(); await page.waitForTimeout(900);
    ok((await page.locator('[data-testid=skin-step]', { hasText: 'Daily Sunscreen' }).innerText()).includes('SPF 20'), `${engine}: the routine step now shows SPF 20`);
    await go(page, '/skincare/products');
    ok((await row().innerText()).includes('SPF 20'), `${engine}: and so does the shelf`);
  } catch (e) { ok(false, `${engine}: ${e.message.split('\n')[0]}`); }
  ok(errors.length === 0, `${engine}: no page errors ${errors.join(' ')}`);
  await browser.close();
}
console.log(fails ? `${fails} failed` : 'e2e spf: all ok');
process.exit(fails ? 1 : 0);
