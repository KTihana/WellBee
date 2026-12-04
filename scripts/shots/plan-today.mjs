// Repro: Skin care Plan -> does it show on Today? Fresh profile, products added, then Plan, Skin Today, main Today. HEADLESS ONLY.
// Usage: node scripts/shots/plan-today.mjs [light|mono] [webkit|chromium] [phone|desktop] [en|hr]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [theme = 'light', eng = 'webkit', form = 'phone', lang = 'en'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = 0; const check = (n, ok, x = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2 });
await ctx.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
const page = await ctx.newPage();
page.on('pageerror', (e) => { failed++; console.log('PAGEERROR', String(e)); });
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 15000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 8000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);
const shot = async (n) => { const f = path.join(OUT, `plantoday-${n}-${theme}-${eng}-${form}-${lang}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f); };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
const go = async (r) => { await page.evaluate((h) => { location.hash = h; }, `#/${r}`); await page.waitForTimeout(1300); };
const text = () => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
await go(''); await shot('today-empty');
await go('skincare/today'); await shot('skin-today-empty');
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts');
  for (const [name, type] of [['Gentle cleanser', 'cleanser'], ['Niacinamide serum', 'niacinamide'], ['Moisturiser', 'moisturiser'], ['SPF 50', 'spf'], ['Retinol', 'retinoid']]) await log.logService('skinShelf').create({ name, type });
});
await go('skincare/plan');
const planNames = await page.locator('[data-testid="skin-plan"] [data-testid^="skin-plan-step"], [data-testid="skin-plan"] .rt-step__name, [data-testid="skin-plan"] .rt-plan__name').allTextContents().catch(() => []);
await shot('plan');
check('Use this routine button on the Plan', (await tid('skin-use-routine').count()) === 1);
const h0 = await tid('skin-use-routine').evaluate((e) => Math.round(e.getBoundingClientRect().height)), y0 = await tid('skin-use-routine').evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY));
const before = await page.evaluate(() => document.body.scrollHeight);
await tid('skin-use-routine').click(); await page.waitForTimeout(800);
check('button now says it is on Today', (await tid('skin-use-routine').getAttribute('data-on')) === 'yes');
const after = [await page.evaluate(() => document.body.scrollHeight), await tid('skin-use-routine').evaluate((e) => Math.round(e.getBoundingClientRect().top + scrollY)), await tid('skin-use-routine').evaluate((e) => Math.round(e.getBoundingClientRect().height))];
check('no layout shift', after[0] === before && after[1] === y0 && after[2] === h0, `${before}/${y0}/${h0} -> ${after.join('/')}`);
await shot('plan-confirmed');
await go('skincare/today'); await shot('skin-today');
const skinSteps = await text();
check('Skin Today shows the planned steps', ['Gentle cleanser', 'Niacinamide serum', 'Moisturiser', 'SPF 50'].every((n) => skinSteps.includes(n)));
await go('');
const today = await text();
check('Today "Your plan" lists the skin routines', /(Your plan|Tvoj plan)[\s\S]*(skincare|njega kože)/i.test(today), today.slice(0, 300));
await shot('today');
// hair already shows its own "In calendar" switch in the wash-days card: no second button there
await page.evaluate(async () => { const log = await import('/src/lib/log/index.ts'); for (const [name, type] of [['Gentle shampoo', 'shampoo'], ['Conditioner', 'conditioner']]) await log.logService('hairShelf').create({ name, type }); });
await go('haircare/plan'); check('hair Plan has no extra Use button', (await tid('hair-use-routine').count()) === 0);
await shot('hair-plan');
// undo / off
await go('skincare/plan'); await tid('skin-use-routine').click(); await page.waitForTimeout(600);
check('tap again takes it off', (await tid('skin-use-routine').getAttribute('data-on')) === 'no');
console.log(failed ? `FAILED ${failed}` : 'ALL PASS'); await browser.close(); process.exit(failed ? 1 : 0);
