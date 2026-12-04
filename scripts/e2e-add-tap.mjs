// E2E: in the shelf add flow, tapping a search result's "+" right after typing (while the list is still changing) adds exactly that product
// and never opens the "Add your own" form. Skin, Hair, Teeth; phone, WebKit + Chromium. Headless.
// Usage: node scripts/e2e-add-tap.mjs [baseUrl]   (dev server running)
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
const CASES = [['skin', '/skincare/products', 'cerave'], ['hair', '/haircare/products', 'garnier'], ['teeth', '/teeth/products', 'elmex']];

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  try {
    for (const [kind, path, query] of CASES) {
      const tag = `${engine}/${kind}`;
      await page.goto(`${BASE}/#${path}`, { waitUntil: 'networkidle' });
      if (kind === 'skin') await unlock(page);
      await page.waitForTimeout(1500);
      await page.locator(`[data-testid=${kind}-shelf] [data-testid=${kind}-add]`).tap({ timeout: 8000 });
      const search = page.locator('[data-testid=prod-search]');
      await search.waitFor({ timeout: 5000 });
      // type character by character and tap the first result's "+" as soon as it shows (no waiting for the list to settle)
      await search.pressSequentially(query, { delay: 30 });
      ok(await page.locator('[data-testid=prod-results] > li:last-child [data-testid=prod-own]').count() === 1, `${tag}: "Add your own" is the last row while searching`);
      const first = page.locator('[data-testid=prod-pick]').first();
      await first.waitFor({ timeout: 5000 });
      const name = (await first.locator('.rt-shelf__name').innerText()).trim();
      await first.tap();
      await page.waitForTimeout(900);
      ok(!(await page.locator('[data-testid=prod-own-form]').count()), `${tag}: no "Add your own" form after tapping "+"`);
      ok(!(await page.locator('[data-testid=prod-add]').count()), `${tag}: the add flow closed`);
      const text = await page.locator('main').innerText();
      ok(text.includes(name.replace(/^.*?\s/, '').slice(0, 12)) || text.includes(name), `${tag}: "${name}" is on the shelf`);
    }
  } catch (e) { ok(false, `${engine}: ${e.message.split('\n')[0]}`); }
  await browser.close();
}
console.log(fails ? `${fails} failed` : 'e2e add tap: all ok');
process.exit(fails ? 1 : 0);
