// E2E: Skin care and Hair care Products cards are movable (Alt+Up/Down, the same layer as every page) and the order survives a reload;
// Face masks sits right of My shelf by default (second column on desktop, straight under the shelf on a phone). WebKit + Chromium. HEADLESS ONLY, own profile.
// Usage: node scripts/e2e-care-order.mjs [baseUrl]   (dev server running)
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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1000); };
const order = (page, tid) => page.evaluate((t) => [...document.querySelectorAll(`[data-testid="${t}"] > [data-sort-id]`)].filter((e) => e.childElementCount > 0).map((e) => e.dataset.sortId), tid);

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  for (const [view, w, h] of [['phone', 390, 844], ['desktop', 1280, 800]]) {
    const tag = `${engine}/${view}`;
    const browser = await launcher.launch({ headless: true });
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    const errors = []; page.on('pageerror', (e) => { if (!/ResizeObserver/.test(e.message)) errors.push(e.message); });
    try {
      await page.goto(`${BASE}/#/skincare/products`, { waitUntil: 'networkidle' });
      await unlock(page); await page.waitForTimeout(800);
      await page.evaluate(async () => {
        const log = await import('/src/lib/log/index.ts');
        await log.logService('skinShelf').create({ name: 'Gentle cleanser', type: 'cleanser' });
        await log.logService('skinShelf').create({ name: 'Hydro sheet mask', type: 'mask', packLeft: 2 });
        await log.logService('hairShelf').create({ name: 'Gentle shampoo', type: 'shampoo' });
      });
      await go(page, '/skincare/products');
      let o = await order(page, 'skin-products');
      ok(o[0] === 'shelf' && o[1] === 'masks', `${tag}: Face masks is right after My shelf by default (${o.join(',')})`);
      if (view === 'desktop') {
        const a = await page.locator('[data-card="skin-shelf"]').boundingBox(); const b = await page.locator('[data-card="skin-mask-shelf"]').boundingBox();
        ok(b.x > a.x + a.width - 2 && Math.abs(b.y - a.y) < 2, `${tag}: Face masks is to the right of My shelf, top-aligned (${Math.round(a.x)},${Math.round(a.y)} / ${Math.round(b.x)},${Math.round(b.y)})`);
      } else {
        const a = await page.locator('[data-card="skin-shelf"]').boundingBox(); const b = await page.locator('[data-card="skin-mask-shelf"]').boundingBox();
        ok(b.y > a.y + a.height && b.y - (a.y + a.height) < 30, `${tag}: Face masks sits directly under the shelf`);
      }
      // move Face masks up by keyboard (focus inside the card, Alt+Up) and keep it across a reload
      await page.locator('[data-testid=skin-mask-add]').focus();
      await page.keyboard.press('Alt+ArrowUp'); await page.waitForTimeout(600);
      o = await order(page, 'skin-products');
      ok(o[0] === 'masks', `${tag}: Alt+Up moves Face masks first (${o.join(',')})`);
      await page.reload({ waitUntil: 'networkidle' }); await unlock(page); await page.locator('[data-testid=skin-products] > [data-sort-id]').first().waitFor(); await page.waitForTimeout(1200);
      o = await order(page, 'skin-products');
      ok(o[0] === 'masks', `${tag}: the order is kept after a reload (${o.join(',')})`);
      // put it back
      await page.locator('[data-testid=skin-mask-add]').focus(); await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(600);
      // hair products
      await go(page, '/haircare/products');
      o = await order(page, 'hair-products');
      ok(o.length >= 2 && o[0] === 'shelf', `${tag}: Hair products cards are in the stack (${o.join(',')})`);
      await page.locator('[data-testid=hair-tobuy-add]').focus(); await page.keyboard.press('Alt+ArrowUp'); await page.waitForTimeout(600);
      o = await order(page, 'hair-products'); ok(o[0] === 'tobuy', `${tag}: Alt+Up moves the shopping list first (${o.join(',')})`);
      await page.reload({ waitUntil: 'networkidle' }); await unlock(page); await page.locator('[data-testid=hair-products] > [data-sort-id]').first().waitFor(); await page.waitForTimeout(1200);
      o = await order(page, 'hair-products'); ok(o[0] === 'tobuy', `${tag}: hair order kept after a reload`);
      await page.locator('[data-testid=hair-tobuy-add]').focus(); await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(400);
    } catch (e) { ok(false, `${tag}: ${e.message.split('\n')[0]}`); }
    ok(errors.length === 0, `${tag}: no page errors ${errors.join(' ')}`);
    await browser.close();
  }
}
console.log(fails ? `${fails} failed` : 'e2e care order: all ok');
process.exit(fails ? 1 : 0);
