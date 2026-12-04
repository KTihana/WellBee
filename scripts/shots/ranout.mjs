// Screenshots of "Ran out": the product view, the in-place choice and the list after it; phone light + mono and desktop, WebKit, headless, own profile.
// Usage: node scripts/shots/ranout.mjs [baseUrl]   -> screenshots/ranout-*.png
import { webkit } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
mkdirSync('screenshots', { recursive: true });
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
const browser = await webkit.launch({ headless: true });
for (const [name, w, h, theme] of [['phone-light', 390, 844, ''], ['phone-mono', 390, 844, 'mono'], ['desktop', 1280, 800, '']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 });
  const page = await ctx.newPage();
  const tap = (l) => (w < 500 ? l.tap() : l.click());
  await page.goto(`${BASE}/${theme ? `?theme=${theme}` : ''}#/skincare/products`, { waitUntil: 'networkidle' });
  await unlock(page); await page.waitForTimeout(800);
  await page.evaluate(async () => {
    const log = await import('/src/lib/log/index.ts');
    for (const [n, t, b] of [['Gentle cleanser', 'cleanser', 'CeraVe'], ['Daily moisturiser', 'moisturiser', 'Nivea'], ['Daily sunscreen SPF 50', 'spf', 'Bioderma']]) await log.logService('skinShelf').create({ name: n, type: t, info: { brand: b }, openedOn: '2026-10-01' });
  });
  await page.waitForTimeout(900);
  await tap(page.locator('[data-testid=skin-product-edit]', { hasText: 'Gentle cleanser' }));
  await page.locator('[data-testid=prod-view]').waitFor(); await page.waitForTimeout(400);
  await page.screenshot({ path: `screenshots/ranout-${name}-view.png` });
  await tap(page.locator('[data-testid=ranout]')); await page.waitForTimeout(400);
  await page.screenshot({ path: `screenshots/ranout-${name}-choice.png` });
  await tap(page.locator('[data-testid=ranout-list]')); await page.waitForTimeout(1000);
  await page.screenshot({ path: `screenshots/ranout-${name}-listed.png`, fullPage: true });
  await page.evaluate(() => { location.hash = '/skincare/plan'; }); await page.waitForTimeout(1200);
  await page.screenshot({ path: `screenshots/ranout-${name}-plan.png` });
  await ctx.close();
}
await browser.close();
console.log('done');
