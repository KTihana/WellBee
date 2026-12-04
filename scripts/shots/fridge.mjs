// Shelf and Fridge boxes on Skin care Products. HEADLESS ONLY. Usage: [BROWSER=webkit] node scripts/shots/fridge.mjs [phone|desktop] [light|mono] [en|hr]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const bname = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let fails = 0;
const check = (n, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const browser = await (bname === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => { fails++; console.log('PAGEERROR', String(e).slice(0, 300)); });
await page.addInitScript(([l]) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), [lang]);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const shot = async (name) => { const f = path.join(OUT, `fridge-${name}-${form}-${theme}-${lang}-${bname}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('shot', f); };
const tap = (l) => (phone ? l.tap() : l.click());
const tid = (x) => page.locator(`[data-testid="${x}"]`);
await page.goto(`http://localhost:3000/${theme === 'mono' ? '?theme=mono' : ''}#/skincare/products`, { waitUntil: 'networkidle' });
if (await tid('create-pin').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
if (await tid('setup-later').waitFor({ timeout: 2500 }).then(() => true, () => false)) await tid('setup-later').click();
await page.waitForTimeout(1200);
for (const q of ['ordinary Niacinamide 10%', 'CeraVe Hydrating Facial Cleanser', 'ordinary Granactive Retinoid 2% Emulsion']) {
  await tap(tid('skin-add')); await tid('prod-add').waitFor();
  await tid('prod-search').fill(q); await page.waitForTimeout(350);
  await tap(tid('prod-pick').first()); await page.waitForTimeout(700);
}
await page.waitForTimeout(5500);
check('3 products', (await tid('skin-product').count()) === 3);
check('fridge box shows once something is in it', (await tid('skin-box-fridge').count()) === 1);
check('exactly one in the fridge', (await page.locator('[data-testid=skin-box-fridge] ~ ul [data-testid=skin-product]').count()) === 1);
await shot('boxes');
// product view: fridge line with source
await tap(page.locator('[data-testid=skin-box-fridge] ~ ul [data-testid=skin-product-edit]').first()); await tid('prod-view').waitFor(); await page.waitForTimeout(300);
check('fridge line with a source link', (await page.locator('[data-testid=prod-fridge] a').count()) === 1);
await shot('view');
await tap(tid('prod-edit')); await tid('skin-more').waitFor(); await tap(tid('skin-more')); await page.waitForTimeout(250);
await shot('sheet');
await tap(tid('prod-box-shelf')); await tap(tid('skin-save')); await page.waitForTimeout(800);
check('moved to the shelf: fridge box gone', (await tid('skin-box-fridge').count()) === 0);
await shot('moved');
await browser.close();
console.log(fails ? `FAILED ${fails}` : 'ALL OK'); process.exit(fails ? 1 : 0);
