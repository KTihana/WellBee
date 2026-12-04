// Add-product flow searching "essence" (brand suggestion for "ess"), WebKit headless. Usage: node scripts/shots/essence-add.mjs [light|mono] [phone|desktop]
import { webkit } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [theme = 'light', form = 'phone'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const browser = await webkit.launch({ headless: true });
const ctx = await browser.newContext({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/skincare/products`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 15000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 8000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);
await page.locator('[data-testid=skin-add]').click();
await page.locator('[data-testid=prod-search]').fill('ess'); await page.waitForTimeout(600);
await page.screenshot({ path: path.join(OUT, `essence-ess-${theme}-${form}-${stamp}.png`) });
await page.locator('[data-testid=prod-search]').fill('essence mascara'); await page.waitForTimeout(600);
await page.screenshot({ path: path.join(OUT, `essence-mascara-${theme}-${form}-${stamp}.png`) });
console.log('done', theme, form);
await browser.close();
