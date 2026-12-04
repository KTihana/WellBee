// E2E: "Ran out". Skin product -> Ran out -> Add to shopping list -> on the list, off the shelf -> Bought -> back on the shelf (fresh, no duplicate).
// Hair product -> Ran out -> No thanks -> off the shelf, nothing on the list; Undo brings it back. WebKit + Chromium, phone, headless, own profile.
// Usage: node scripts/e2e-ranout.mjs [baseUrl]   (dev server running)    SHOTS=prefix for screenshots (phone, light)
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
const SHOTS = process.env.SHOTS;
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
      await log.logService('skinShelf').create({ name: 'Gentle cleanser', type: 'cleanser', info: { brand: 'CeraVe' }, openedOn: '2026-10-01' });
      await log.logService('skinShelf').create({ name: 'Daily moisturiser', type: 'moisturiser' });
      await log.logService('hairShelf').create({ name: 'Gentle shampoo', type: 'shampoo' });
      await log.logService('hairShelf').create({ name: 'Repair mask', type: 'mask' });
    });
    await go(page, '/skincare/products');
    const rows = page.locator('[data-testid=skin-product]');
    ok((await rows.count()) === 2, `${engine}: two skin products on the shelf`);
    await rows.filter({ hasText: 'Gentle cleanser' }).locator('[data-testid=skin-product-edit]').tap();
    await page.locator('[data-testid=prod-view]').waitFor();
    ok((await page.locator('[data-testid=ranout]').count()) === 1, `${engine}: the product view has one "Ran out"`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-view.png` });
    await page.locator('[data-testid=ranout]').tap();
    ok(await page.locator('[data-testid=ranout-list]').isVisible() && await page.locator('[data-testid=ranout-no]').isVisible(), `${engine}: the choice appears in place`);
    ok(/Add to shopping list|Dodaj na popis za kupnju/.test(await page.locator('[data-testid=ranout-list]').innerText()), `${engine}: with the shared wording`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-choice.png` });
    await page.locator('[data-testid=ranout-list]').tap(); await page.waitForTimeout(900);
    ok((await rows.count()) === 1 && !/Gentle cleanser/.test(await rows.first().innerText()), `${engine}: it left the shelf`);
    const item = page.locator('[data-testid=skin-tobuy-item]');
    ok((await item.count()) === 1 && /CeraVe/.test(await item.first().innerText()) && /Gentle cleanser/.test(await item.first().innerText()), `${engine}: it is on the shopping list with brand and name`);
    ok(await page.locator('.snack__action').isVisible(), `${engine}: Undo toast shown`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-listed.png` });
    await go(page, '/skincare/plan');
    ok(/Gentle cleanser[\s\S]*(Ran out|Potrošeno)/.test((await page.locator('[data-testid=skin-plan-step]').allInnerTexts()).join(' | ')), `${engine}: its Plan step stays, marked "Ran out"`);
    await go(page, '/skincare/products');
    await page.locator('[data-testid=skin-tobuy-tick]').first().tap(); await page.waitForTimeout(900);
    ok((await rows.count()) === 2 && /Gentle cleanser/.test((await rows.allInnerTexts()).join(' ')), `${engine}: Bought brings it back to the shelf, no duplicate (${await rows.count()} rows)`);
    ok((await page.locator('[data-testid=skin-tobuy-item]').count()) === 0, `${engine}: and it is off the list`);
    // hair: No thanks
    await go(page, '/haircare/products');
    const hrows = page.locator('[data-testid=hair-product]');
    ok((await hrows.count()) === 2, `${engine}: two hair products`);
    await hrows.filter({ hasText: 'Gentle shampoo' }).locator('[data-testid=hair-product-edit]').tap();
    await page.locator('[data-testid=ranout]').tap();
    await page.locator('[data-testid=ranout-no]').tap(); await page.waitForTimeout(900);
    ok((await hrows.count()) === 1, `${engine}: No thanks also removes it from the shelf`);
    ok((await page.locator('[data-testid=hair-tobuy-item]').count()) === 0, `${engine}: and nothing is on the list`);
    await page.locator('.snack__action').tap(); await page.waitForTimeout(800);
    ok((await hrows.count()) === 2, `${engine}: Undo brings it back`);
    // routine step: the moisturiser runs out with no spare -> its step stays on the Plan, marked "Ran out"
    await go(page, '/skincare/products');
    await page.locator('[data-testid=skin-product-edit]', { hasText: 'Daily moisturiser' }).tap();
    await page.locator('[data-testid=ranout]').tap();
    await page.locator('[data-testid=ranout-no]').tap(); await page.waitForTimeout(900);
    await go(page, '/skincare/plan');
    const stepTexts = (await page.locator('[data-testid=skin-plan-step]').allInnerTexts()).join(' | ');
    ok(/Daily moisturiser[\s\S]*(Ran out|Potrošeno)/.test(stepTexts), `${engine}: the used-up moisturiser's step stays on the Plan as "Ran out"`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-plan.png`, fullPage: true });
  } catch (e) { ok(false, `${engine}: ${e.message.split('\n')[0]}`); }
  ok(errors.length === 0, `${engine}: no page errors ${errors.join(' ')}`);
  await browser.close();
}
console.log(fails ? `${fails} failed` : 'e2e ranout: all ok');
process.exit(fails ? 1 : 0);
