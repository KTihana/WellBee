// Skin shelf rows (SPF shown, no trash next to the chevron) + the edit sheet with SPF. Fresh profile, seeded shelf. HEADLESS ONLY.
// Usage: node scripts/shots/shelf-spf.mjs [tag] [light|mono] [phone|desktop]  (WebKit)
import { webkit } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [tag = 'after', theme = 'light', form = 'phone'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const browser = await webkit.launch({ headless: true });
const ctx = await browser.newContext({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2, hasTouch: form === 'phone' });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 15000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 8000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1000);
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts');
  for (const [name, type, info] of [['Gentle cleanser', 'cleanser'], ['Daily Sunscreen', 'spf', { spf: 50, spfPlus: true, uva: 'PA++++', brand: 'essence' }], ['Skin tint foundation SPF 30', 'makeup'], ['Moisturiser', 'moisturiser']]) await log.logService('skinShelf').create({ name, type, info });
});
await page.evaluate(() => { location.hash = '#/skincare/products'; }); await page.waitForTimeout(1500);
if (form === 'desktop') await page.locator('[data-testid=skin-product]').nth(1).hover();
await page.screenshot({ path: path.join(OUT, `shelf-spf-${tag}-${theme}-${form}-${stamp}.png`), fullPage: true });
await page.locator('[data-testid=skin-product-edit]').nth(1).click(); await page.waitForTimeout(800);
await page.screenshot({ path: path.join(OUT, `shelf-spf-sheet-${tag}-${theme}-${form}-${stamp}.png`), fullPage: false });
await page.locator('[data-testid=prod-edit]').click(); await page.waitForTimeout(700);
await page.screenshot({ path: path.join(OUT, `shelf-spf-edit-${tag}-${theme}-${form}-${stamp}.png`) });
await page.locator('[data-testid=skin-more]').click(); await page.waitForTimeout(500);
await page.screenshot({ path: path.join(OUT, `shelf-spf-edit-more-${tag}-${theme}-${form}-${stamp}.png`) });
console.log('done', tag, theme, form);
await browser.close();
