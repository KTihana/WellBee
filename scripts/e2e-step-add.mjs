// E2E regression: "Add product" from a routine step's picker on a nearly empty shelf (Skin: the missing Cleanse step; Hair: the missing shampoo step).
// The step picker used to tear itself down when its sheet closed, so the add flow never opened. WebKit + Chromium, phone. Headless.
// Usage: node scripts/e2e-step-add.mjs [baseUrl]   (dev server running)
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
  await page.locator('[data-testid=prod-own]').tap();
  await page.locator('#prod-name').fill(name);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
}

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    for (const [kind, base, first, miss, ownName] of [['skin', '/skincare', 'Daily moisturiser cream', 'Cleanser', 'Gentle foaming cleanser'], ['hair', '/haircare', 'Hydrating conditioner', 'Shampoo', 'Gentle shampoo']]) {
      const tag = `${engine}/${kind}`;
      await page.goto(`${BASE}/#${base}/products`, { waitUntil: 'networkidle' });
      if (kind === 'skin') await unlock(page);
      await page.waitForTimeout(600);
      await page.locator(`[data-testid=${kind}-add]`).tap();
      await addOwn(page, first);
      await go(page, `${base}/today`);
      const pick = page.locator(`[data-testid=${kind}-step-pick]`).first();
      if (!(await pick.waitFor({ timeout: 4000 }).then(() => true, () => false))) { ok(false, `${tag}: a missing step with "+ Add" is shown`); continue; }
      await pick.tap();
      await page.locator('[data-testid=step-pick-add]').tap();
      const opened = await page.locator('[data-testid=prod-own]').waitFor({ timeout: 5000 }).then(() => true, () => false);
      ok(opened, `${tag}: "Add product" in the step picker opens the add flow`);
      if (!opened) continue;
      await addOwn(page, ownName);
      const names = await page.locator(`[data-testid=${kind}-step] .rt-step__name`).allTextContents();
      ok(names.includes(ownName), `${tag}: the new product is a step of the routine (${names.join('|')})`);
      await go(page, `${base}/products`);
      ok((await page.locator('main').innerText()).includes(ownName), `${tag}: and on the shelf`);
    }
  } catch (e) { ok(false, `${engine}: ${e.message.split('\n')[0]}`); }
  ok(errors.length === 0, `${engine}: no page errors ${errors.join(' ')}`);
  await browser.close();
}
console.log(fails ? `${fails} failed` : 'e2e step add: all ok');
process.exit(fails ? 1 : 0);
