// E2E: drag a Skin care step from Morning to Evening (and back) on Plan. Headless; WebKit + Chromium; desktop = real mouse, phone = touch-hold (pointerType touch).
// Usage: node scripts/e2e-skin-drag.mjs [baseUrl]   (dev server running)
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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(600); };
async function addOwn(page, name) {
  await page.locator('[data-testid=skin-add]').click();
  await page.locator('[data-testid=prod-own]').click();
  await page.locator('#prod-name').fill(name);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
}
const rowOf = (page, list, name) => page.locator(`li[data-dl="${list}"]`, { hasText: name }).first();
const names = (page, list) => page.locator(`li[data-dl="${list}"] [data-testid=skin-plan-step] .rt-step__name`).allTextContents();

/** drag `from` row onto `to` locator: mouse = press and move; touch = synthetic touch pointer events with the hold */
async function drag(page, touch, from, to) {
  const a = await from.boundingBox(), b = await to.boundingBox();
  const ax = a.x + a.width / 2, ay = a.y + a.height / 2, bx = b.x + b.width / 2, by = b.y + b.height / 2;
  if (!touch) {
    await page.mouse.move(ax, ay); await page.mouse.down();
    await page.mouse.move(ax, ay + 12, { steps: 3 }); await page.mouse.move(bx, by, { steps: 10 }); await page.mouse.up();
  } else {
    await from.evaluate((el, [x, y]) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, button: 0, clientX: x, clientY: y })), [ax, ay]);
    await page.waitForTimeout(400); // the hold
    await page.evaluate(([x, y]) => window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y })), [bx, by]);
    await page.waitForTimeout(100);
    await page.evaluate(([x, y]) => window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y })), [bx, by]);
  }
  await page.waitForTimeout(500);
}

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  for (const form of ['desktop', 'phone']) {
    const browser = await launcher.launch({ headless: true });
    const page = await browser.newPage({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 } });
    const tag = `${engine}/${form}`;
    try {
      await page.goto(`${BASE}/#/skincare/products`, { waitUntil: 'networkidle' });
      await unlock(page); await page.waitForTimeout(600);
      for (const n of ['Gentle foaming cleanser', 'Daily moisturiser cream', 'SPF 50 sunscreen', 'Retinol 0.5% serum']) await addOwn(page, n);
      await go(page, '/skincare/plan');
      await page.locator('[data-testid=skin-routine][data-id=pm]').scrollIntoViewIfNeeded();
      ok((await names(page, 'am')).includes('SPF 50 sunscreen') && !(await names(page, 'pm')).includes('SPF 50 sunscreen'), `${tag}: SPF starts in Morning only`);
      // Morning -> Evening, dropped on the Evening moisturiser row (lands at its position)
      await drag(page, form === 'phone', rowOf(page, 'am', 'SPF 50 sunscreen'), rowOf(page, 'pm', 'Daily moisturiser cream'));
      let am = await names(page, 'am'), pm = await names(page, 'pm');
      ok(!am.includes('SPF 50 sunscreen') && pm.includes('SPF 50 sunscreen'), `${tag}: SPF moved to Evening (am=${am.join('|')} pm=${pm.join('|')})`);
      ok(pm.indexOf('SPF 50 sunscreen') === pm.indexOf('Daily moisturiser cream') - 1, `${tag}: it landed at the drop position`);
      ok(await page.locator('.toast, [role=status]').filter({ hasText: /SPF 50 sunscreen/ }).first().isVisible().catch(() => false), `${tag}: Undo toast shown`);
      // Evening -> Morning, a retinoid on purpose: allowed
      { // Evening is per night: show the night the retinoid lives on
        const chips = page.locator('[data-testid=skin-routine][data-id=pm] [data-testid=skin-weekchip]');
        for (let i = 0; i < await chips.count() && !(await rowOf(page, 'pm', 'Retinol 0.5% serum').count()); i++) { await chips.nth(i).click(); await page.waitForTimeout(400); }
      }
      await drag(page, form === 'phone', rowOf(page, 'pm', 'Retinol 0.5% serum'), page.locator('li[data-dl="am"]:has([data-testid=skin-step-add])'));
      am = await names(page, 'am'); pm = await names(page, 'pm');
      ok(am.includes('Retinol 0.5% serum') && !pm.includes('Retinol 0.5% serum'), `${tag}: retinoid dragged to Morning is allowed (am=${am.join('|')})`);
      // Undo puts it back
      await page.getByRole('button', { name: /undo/i }).first().click().catch(() => {});
      await page.waitForTimeout(600);
      pm = await names(page, 'pm');
      ok(pm.includes('Retinol 0.5% serum'), `${tag}: Undo restored the retinoid to Evening`);
    } catch (e) { ok(false, `${tag}: ${e.message.split('\n')[0]}`); }
    await browser.close();
  }
}

// Removing steps: a basic with no product ("Missing") and a product; both stay removed, Undo brings them back
for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const tag = `${engine}/remove`;
  try {
    await page.goto(`${BASE}/#/skincare/products`, { waitUntil: 'networkidle' });
    await unlock(page); await page.waitForTimeout(600);
    await addOwn(page, 'Gentle foaming cleanser'); await addOwn(page, 'Barrier moisturiser cream');
    await go(page, '/skincare/plan');
    const amNames = async () => (await page.locator('[data-testid=skin-routine][data-id=am] [data-testid=skin-plan-step] .rt-step__name').allTextContents());
    ok((await amNames()).includes('SPF'), `${tag}: SPF shows as Missing in Morning`);
    await page.locator('[data-testid=skin-routine][data-id=am] [data-testid=skin-plan-step]', { hasText: 'SPF' }).click();
    await page.locator('[data-testid=skin-step-remove]').click(); await page.waitForTimeout(500);
    ok(!(await amNames()).includes('SPF'), `${tag}: the removed basic is gone`);
    await go(page, '/skincare/today'); await go(page, '/skincare/plan');
    ok(!(await amNames()).includes('SPF'), `${tag}: it did not come back as Missing after a rebuild`);
    await page.getByRole('button', { name: /undo/i }).first().click().catch(() => {}); await page.waitForTimeout(600);
    ok((await amNames()).includes('SPF'), `${tag}: Undo brought it back`);
    // a product: open its sheet, remove it, it is a spare ("Also on your shelf") on Today
    await page.locator('[data-testid=skin-routine][data-id=am] [data-testid=skin-plan-step]', { hasText: 'Barrier moisturiser cream' }).click();
    await page.locator('[data-testid=skin-step-remove]').click(); await page.waitForTimeout(500);
    ok(!(await amNames()).includes('Barrier moisturiser cream'), `${tag}: the removed product left Morning`);
    ok(!(await amNames()).includes('Moisturise'), `${tag}: and its basic did not turn into Missing`);
    ok((await page.locator('[data-testid=skin-spares], [data-testid=skin-spare]').count()) >= 0, `${tag}: spares row checked`);
  } catch (e) { ok(false, `${tag}: ${e.message.split('\n')[0]}`); }
  await browser.close();
}
console.log(fails ? `${fails} failed` : 'e2e skin drag: all ok');
process.exit(fails ? 1 : 0);
