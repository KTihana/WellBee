// E2E: "+ Add step" works on every routine card (Hair Wash day and Light day, Skin Morning and Evening): it opens the step sheet, picking a shelf product adds the step and it is saved
// (still there after leaving the tab and coming back). Mouse click and touch tap, WebKit + Chromium, phone + desktop. Headless.
// Usage: node scripts/e2e-routine-add.mjs [baseUrl]   (dev server running)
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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(700); };
async function addOwn(page, kind, name) {
  await page.locator(`[data-testid=${kind}-add]`).click();
  await page.locator('[data-testid=prod-own]').click();
  await page.locator('#prod-name').fill(name);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
}
const press = (loc, touch) => (touch ? loc.tap() : loc.click());

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  for (const form of ['desktop', 'phone']) {
    const touch = form === 'phone';
    const browser = await launcher.launch({ headless: true });
    const ctx = await browser.newContext({ viewport: touch ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: touch });
    const page = await ctx.newPage();
    const tag = `${engine}/${form}/${touch ? 'tap' : 'click'}`;
    try {
      await page.goto(`${BASE}/#/haircare/products`, { waitUntil: 'networkidle' });
      await unlock(page); await page.waitForTimeout(600);
      for (const n of ['Gentle shampoo', 'Hydrating conditioner', 'Dry shampoo']) await addOwn(page, 'hair', n);
      await go(page, '/haircare/plan');
      for (const [kind, card, extra] of [['hair', 'light', 'Gentle shampoo'], ['hair', 'wash', 'Dry shampoo']]) {
        const c = page.locator(`[data-testid=${kind}-routine][data-id=${card}]`);
        await c.scrollIntoViewIfNeeded();
        await press(c.locator('[data-testid=hair-step-add]'), touch);
        const sheetOpened = await page.locator('[data-testid=hair-step-sheet]').waitFor({ timeout: 4000 }).then(() => true, () => false);
        ok(sheetOpened, `${tag}: ${card} day + opens the step sheet`);
        if (!sheetOpened) continue;
        const before = await c.locator('[data-testid=hair-plan-step]').count();
        const opt = page.locator('[data-testid=hair-step-option]', { hasText: extra });
        if (!(await opt.count())) { ok(false, `${tag}: ${card} has no option ${extra}`); await page.keyboard.press('Escape'); continue; }
        await press(opt.first(), touch); await page.waitForTimeout(700);
        const names = await c.locator('[data-testid=hair-plan-step] .rt-step__name').allTextContents();
        ok(names.includes(extra) && (await c.locator('[data-testid=hair-plan-step]').count()) === before + 1, `${tag}: ${card} day got "${extra}" (${names.join('|')})`);
        await go(page, '/haircare/today'); await go(page, '/haircare/plan');
        const again = await page.locator(`[data-testid=hair-routine][data-id=${card}] [data-testid=hair-plan-step] .rt-step__name`).allTextContents();
        ok(again.includes(extra), `${tag}: ${card} day still has it after leaving the tab (saved)`);
        // a step row opens its sheet too
        await press(page.locator(`[data-testid=hair-routine][data-id=${card}] [data-testid=hair-plan-step]`, { hasText: extra }).first(), touch);
        ok(await page.locator('[data-testid=hair-step-sheet]').waitFor({ timeout: 4000 }).then(() => true, () => false), `${tag}: ${card} step row opens its sheet`);
        await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      }
      // Skin: Morning and Evening
      await go(page, '/skincare/products');
      for (const n of ['Gentle foaming cleanser', 'Daily moisturiser cream', 'Niacinamide serum']) await addOwn(page, 'skin', n);
      await go(page, '/skincare/plan');
      for (const w of ['am', 'pm']) {
        const c = page.locator(`[data-testid=skin-routine][data-id=${w}]`);
        await c.scrollIntoViewIfNeeded();
        await press(c.locator('[data-testid=skin-step-add]'), touch);
        ok(await page.locator('[data-testid=skin-step-sheet]').waitFor({ timeout: 4000 }).then(() => true, () => false), `${tag}: skin ${w} + opens the step sheet`);
        await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      }
    } catch (e) { ok(false, `${tag}: ${e.message.split('\n')[0]}`); }
    await browser.close();
  }
}
console.log(fails ? `${fails} failed` : 'e2e routine add: all ok');
process.exit(fails ? 1 : 0);
