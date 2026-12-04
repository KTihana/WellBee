// A big skin shelf: what does Plan show for the evening, and what does Skin Today show tonight? HEADLESS ONLY.
// Usage: node scripts/shots/skin-night.mjs [light|mono] [webkit|chromium] [phone|desktop] [en|hr]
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
const shot = async (n) => { const f = path.join(OUT, `skinnight-${n}-${theme}-${eng}-${form}-${lang}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f); };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
const go = async (r) => { await page.evaluate((h) => { location.hash = h; }, `#/${r}`); await page.waitForTimeout(1300); };
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts');
  const add = (name, type, info) => log.logService('skinShelf').create({ name, type, ...(info ? { info } : {}) });
  await add('Gentle cleanser', 'cleanser'); await add('Facial scrub', 'scrub'); await add('Retinol serum', 'retinoid'); await add('Azelaic acid 10%', 'azelaic');
  await add('Niacinamide serum', 'niacinamide'); await add('Hyaluronic serum', 'other', { ingredients: ['aqua', 'sodium hyaluronate'] }); await add('Moisturiser', 'moisturiser'); await add('SPF 50', 'spf');
  await add('Eye cream', 'other'); await add('Face oil', 'oil');
});
await go('skincare/plan'); await shot('plan');
const evening = await tid('skin-routine').nth(1).locator('[data-testid=skin-plan-step]').allTextContents();
console.log('PLAN EVENING:', evening.length, evening.map((x) => x.replace(/\s+/g, ' ').slice(0, 40)).join(' | '));
await go('skincare/today'); await tid('skin-when-pm').click().catch(() => {}); await page.waitForTimeout(400); await shot('today-pm');
console.log('TODAY PM:', (await page.locator('[data-testid^="skin-step"], .rt-step').allTextContents()).map((x) => x.replace(/\s+/g, ' ').slice(0, 40)).join(' | '));
console.log(failed ? `FAILED ${failed}` : 'ALL PASS'); await browser.close(); process.exit(failed ? 1 : 0);
