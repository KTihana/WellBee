// Skin routine from the shelf: layering order, morning/evening, damp/dry notes, Why block. HEADLESS ONLY.
// Usage: [BROWSER=webkit] node scripts/shots/layering.mjs [phone|desktop] [light|mono] [en|hr]   (dev server running; shots go to screenshots/layering-*)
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
const shot = async (name) => { const f = path.join(OUT, `layering-${name}-${form}-${theme}-${lang}-${bname}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('shot', f); };
const tap = (l) => (phone ? l.tap() : l.click());
const q = theme === 'mono' ? '?theme=mono' : '';
await page.goto(`http://localhost:3000/${q}#/skincare/products`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);
// the shelf: The Ordinary niacinamide, hyaluronic acid, retinol, glycolic toner; CeraVe cleanser + moisturiser + SPF + vitamin C
for (const name of ['Niacinamide 10%', 'Hyaluronic Acid 2% + B5 (Original', 'Retinol 0.5% in Squalane', 'Glycolic Acid 7%', 'CeraVe Hydrating Facial Cleanser', 'CeraVe Moisturizing Cream', 'CeraVe AM Facial Moisturizing Lotion SPF 30', 'CeraVe Skin Renewing Vitamin C Serum']) {
  await tap(page.locator('[data-testid=skin-add]'));
  await page.locator('[data-testid=prod-add]').waitFor();
  await page.locator('[data-testid=prod-search]').fill(/CeraVe/.test(name) ? name : `ordinary ${name}`);
  await page.waitForTimeout(350);
  const hit = page.locator('[data-testid=prod-pick]').first();
  if (!(await hit.count())) { check(`found ${name}`, false); await page.keyboard.press('Escape'); continue; }
  await tap(hit); await page.waitForTimeout(700);
}
check('8 on the shelf', (await page.locator('[data-testid=skin-product]').count()) === 8, String(await page.locator('[data-testid=skin-product]').count()));
await page.waitForTimeout(6000);
await page.evaluate(() => { location.hash = '#/skincare/today'; }); await page.waitForTimeout(900);
for (const w of ['am', 'pm']) {
  await page.locator(`[data-testid=skin-when-${w}]`).click(); await page.waitForTimeout(300);
  const rows = await page.locator('[data-testid=skin-step] .rt-step__name').allInnerTexts();
  const subs = await page.locator('[data-testid=skin-step] .rt-step__sub').allInnerTexts();
  console.log(w, rows.join(' > '), '|', subs.join(' | '));
  const h = await page.locator('[data-testid=skin-today]').boundingBox();
  await tap(page.locator('[data-testid=skin-layer-why-toggle]')); await page.waitForTimeout(250);
  check(`${w}: why lists sources`, (await page.locator('[data-testid=skin-layer-why-text] a').count()) > 0);
  await shot(`${w}-why`);
  await tap(page.locator('[data-testid=skin-layer-why-toggle]')); await page.waitForTimeout(150);
  const h2 = await page.locator('[data-testid=skin-today]').boundingBox();
  check(`${w}: card height back after closing`, Math.abs(h.height - h2.height) < 1);
  await shot(w);
}
await browser.close();
console.log(fails ? `FAILED ${fails}` : 'ALL OK'); process.exit(fails ? 1 : 0);
