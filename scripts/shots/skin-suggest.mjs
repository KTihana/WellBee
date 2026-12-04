// Skincare > Products "Suggestions" card, fresh profile, WebKit headless. Usage: node scripts/shots/skin-suggest.mjs [light|mono] [phone|desktop] [gaps|complete] [skin|hair|teeth]
import { webkit } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [theme = 'light', form = 'phone', mode = 'gaps', kind = 'skin'] = process.argv.slice(2);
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
await page.evaluate(async ([m, k]) => {
  const log = await import('/src/lib/log/index.ts');
  const SEEDS = {
    skin: { complete: [['Gentle cleanser', 'cleanser'], ['Daily cream', 'moisturiser'], ['Sunscreen SPF 50', 'spf', { spf: 50 }]], gaps: [['Gentle cleanser', 'cleanser']] },
    hair: { complete: [['Shampoo', 'shampoo'], ['Conditioner', 'conditioner']], gaps: [['Hydrating conditioner', 'conditioner']] },
    teeth: { complete: [['Paste', 'toothpaste'], ['Brushes', 'interdental'], ['Scraper', 'scraper']], gaps: [['Fluoride paste', 'toothpaste']] },
  };
  const store = { skin: 'skinShelf', hair: 'hairShelf', teeth: 'teethShelf' }[k];
  for (const [name, type, info] of SEEDS[k][m]) await log.logService(store).create({ name, type, info });
}, [mode, kind]);
const route = { skin: 'skincare', hair: 'haircare', teeth: 'teeth' }[kind];
await page.evaluate((r) => { location.hash = `#/${r}/products`; }, route); await page.waitForTimeout(1800);
await page.locator(`[data-testid=${kind}-suggest]`).scrollIntoViewIfNeeded().catch(() => {});
await page.screenshot({ path: path.join(OUT, `suggest-${kind}-${mode}-${theme}-${form}-${stamp}.png`), fullPage: true });
if (mode === 'gaps') { await page.locator(`[data-testid=${kind}-suggest-why]`).first().click(); await page.waitForTimeout(300); await page.locator(`[data-testid=${kind}-suggest-add]`).first().click(); await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, `suggest-${kind}-open-${theme}-${form}-${stamp}.png`), fullPage: false }); }
console.log('done', kind, theme, form, mode);
await browser.close();
