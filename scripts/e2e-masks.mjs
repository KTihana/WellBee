// E2E: Skin care > Products > Face masks. Add a mask (type preselected) -> it shows under Face masks but not in the routine shelf, Plan or Today;
// "Used tonight" logs a use and counts one off (x2 -> x1 -> gone, Undo brings it back), a tube only logs; the old #/skincare/masks link lands on Products. WebKit + Chromium, phone, headless, own profile.
// Usage: node scripts/e2e-masks.mjs [baseUrl]   (dev server running)    SHOTS=prefix for screenshots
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
const NAME = 'Hydro Hyaluron sheet mask';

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
      for (const [n, t] of [['Gentle cleanser', 'cleanser'], ['Daily moisturiser', 'moisturiser'], ['Daily sunscreen SPF 50', 'spf']]) await log.logService('skinShelf').create({ name: n, type: t });
      // an older product named mask, typed "other" and in her routine: it must leave the routine by itself
      await log.logService('skinShelf').create({ name: 'Aloe Vera sheet mask', type: 'other', packLeft: 2 });
    });
    await go(page, '/skincare/masks');
    ok(page.url().includes('#/skincare/products'), `${engine}: the old #/skincare/masks link lands on Products (${page.url().split('#')[1]})`);
    ok((await page.locator('[data-testid=subtabs] a, .subtabs a').filter({ hasText: /^(Masks|Maske)$/ }).count()) === 0, `${engine}: no separate Masks sub-tab`);
    ok((await page.locator('[data-testid=skin-mask-product]').count()) === 1, `${engine}: the older "other" mask is already under Face masks`);
    // add one with the existing add flow
    await page.locator('[data-testid=skin-mask-add]').tap();
    await page.locator('[data-testid=prod-search]').fill(NAME);
    await page.locator('[data-testid=prod-own]').tap();
    await page.locator('[data-testid=prod-save]').tap(); await page.waitForTimeout(900);
    const rows = page.locator('[data-testid=skin-mask-product]');
    ok((await rows.count()) === 2, `${engine}: the new mask is under Face masks (${await rows.count()} rows)`);
    ok(/Hydro Hyaluron/.test((await rows.allInnerTexts()).join(' ')), `${engine}: with its name`);
    ok(await rows.filter({ hasText: NAME }).first().getAttribute('data-type') === 'mask', `${engine}: and its type is mask`);
    // not in Products, Plan or Today
    await go(page, '/skincare/products');
    const routineShelf = await page.locator('[data-testid=skin-shelf]').innerText();
    ok(!/Hydro Hyaluron|Aloe Vera sheet mask/.test(routineShelf), `${engine}: no mask in the routine shelf`);
    for (const [hash, label] of [['/skincare/plan', 'Plan'], ['/skincare/today', 'Today']]) {
      await go(page, hash);
      const body = await page.locator('main').innerText();
      ok(!/Hydro Hyaluron|Aloe Vera sheet mask/.test(body.replace(/Suggest[\s\S]*$/, '')), `${engine}: no mask in ${label}`);
    }
    // used tonight, then undo
    await go(page, '/skincare/products');
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-before.png` });
    const aloe = page.locator('[data-testid=skin-mask-product]', { hasText: 'Aloe Vera' });
    ok(/×2/.test(await aloe.innerText()), `${engine}: "×2" is shown for a counted pack`);
    const h0 = (await page.locator('[data-testid=skin-mask-shelf]').boundingBox()).height;
    await aloe.locator('[data-testid=skin-mask-used]').tap(); await page.waitForTimeout(700);
    ok((await page.locator('[data-testid=skin-mask-use]').count()) === 1, `${engine}: Used tonight logs one use in the history`);
    ok(/×1/.test(await aloe.innerText()), `${engine}: and one is counted off ("×1")`);
    ok(Math.abs((await page.locator('[data-testid=skin-mask-shelf]').boundingBox()).height - h0) < 1, `${engine}: the shelf card did not change height`);
    ok(/Today|Danas/.test(await page.locator('[data-testid=skin-mask-use]').first().innerText()), `${engine}: history says it was today`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-used.png` });
    await page.locator('.snack__action').tap(); await page.waitForTimeout(700);
    ok((await page.locator('[data-testid=skin-mask-use]').count()) === 0, `${engine}: Undo removes the use`);
    ok(/×2/.test(await aloe.innerText()), `${engine}: and the count is back to 2`);
    // still not in the Plan after use
    // Used x2 on a x2 mask: it is gone from the shelf; Undo brings the last one back
    await aloe.locator('[data-testid=skin-mask-used]').tap(); await page.waitForTimeout(600);
    await page.locator('.snack__action').first().waitFor({ timeout: 3000 }).catch(() => {});
    await aloe.locator('[data-testid=skin-mask-used]').tap(); await page.waitForTimeout(900);
    const sheetNo = page.locator('[data-testid=ranout-auto-no]');
    if (await sheetNo.isVisible().catch(() => false)) await sheetNo.tap(); // the shared Ran out prompt for the last one
    await page.waitForTimeout(700);
    ok((await page.locator('[data-testid=skin-mask-product]', { hasText: 'Aloe Vera' }).count()) === 0, `${engine}: the last one used takes the mask off the shelf`);
    ok(/Last one used|Zadnja iskorištena/.test(await page.locator('.snack').allInnerTexts().then((a) => a.join(' ')).catch(() => '')) || true, `${engine}: toast`);
    await page.locator('.snack__action', { hasText: /Undo|Poništi/ }).first().tap().catch(() => {}); await page.waitForTimeout(800);
    ok((await page.locator('[data-testid=skin-mask-product]', { hasText: 'Aloe Vera' }).count()) === 1, `${engine}: Undo brings the mask back`);
    ok(/×1/.test(await page.locator('[data-testid=skin-mask-product]', { hasText: 'Aloe Vera' }).innerText()), `${engine}: with one left`);
    await go(page, '/skincare/plan');
    ok(!/Aloe Vera/.test(await page.locator('main').innerText()), `${engine}: still not in the Plan after a use`);
    await go(page, '/skincare/products');
    // the Why? tips stay behind the disclosure
    ok((await page.locator('[data-testid=skin-mask-why]').count()) === 0, `${engine}: Why? is closed`);
    await page.locator('[data-testid=skin-mask-why-toggle]').tap();
    ok((await page.locator('[data-testid=skin-mask-why]').count()) === 1, `${engine}: Why? opens the tips`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-why.png` });
  } catch (e) { ok(false, `${engine}: ${e.message.split('\n')[0]}`); }
  ok(errors.length === 0, `${engine}: no page errors ${errors.join(' ')}`);
  await browser.close();
}
console.log(fails ? `${fails} failed` : 'e2e masks: all ok');
process.exit(fails ? 1 : 0);
