// Looks follow-ups: sub-labels, shelf order, rest night line, hair month only, legend, HR strings. HEADLESS ONLY.
// Usage: node scripts/shots/looks-followups.mjs [light|mono] [webkit|chromium] [phone|desktop] [en|hr]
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
const shot = async (n) => { const f = path.join(OUT, `looks-${n}-${theme}-${eng}-${form}-${lang}-${stamp}.png`); await page.screenshot({ path: f, fullPage: form === 'phone' }); console.log(f); };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
const setLevel = async (lv) => { await tid('skin-level-row').click(); await tid(`skin-level-${lv}`).waitFor(); await page.waitForTimeout(300); await tid(`skin-level-${lv}`).click(); await page.waitForTimeout(800); };
const go = async (r) => { await page.evaluate((h) => { location.hash = h; }, `#/${r}`); await page.waitForTimeout(1300); };
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts');
  const add = (name, type, info) => log.logService('skinShelf').create({ name, type, ...(info ? { info } : {}) });
  await add('Moisturiser', 'moisturiser'); await add('SPF 50', 'spf'); await add('SPF 50', 'spf'); await add('Gentle cleanser', 'cleanser'); await add('Facial scrub', 'scrub'); await add('Retinol serum', 'retinoid'); await add('Azelaic acid 10%', 'azelaic');
  await add('Niacinamide serum', 'niacinamide'); await add('Moisturiser', 'moisturiser'); await add('SPF 50', 'spf');
});

await page.evaluate(async () => { const log = await import('/src/lib/log/index.ts'); const add = (name, type) => log.logService('hairShelf').create({ name, type }); await add('Light styling cream', 'styling'); await add('Gentle shampoo', 'shampoo'); await add('Silk leave-in', 'leaveIn'); await add('Hydrating conditioner', 'conditioner'); await add('Scalp serum', 'scalp'); });
await go('skincare/products'); await page.waitForTimeout(600);
const rows = await page.locator('[data-testid="skin-product"]').allInnerTexts(); console.log(rows.map((r) => r.replace(/\n/g, ' / ')).join('\n'));
check('skin shelf: cleanser first, SPF last', /cleanser/i.test(rows[0]) && /SPF/.test(rows[rows.length - 1]));
check('skin shelf: no repeated type', !rows.some((r) => /^Moisturiser\s*\n\s*Moisturiser/i.test(r)));
await shot('skin-products');
await go('hairplan'.replace('hairplan', 'haircare/products')); await page.waitForTimeout(600); await shot('hair-products');
await go('haircare/plan'); await page.waitForTimeout(800);
check('hair plan: no Week list', (await tid('hair-week').count()) === 0 && (await tid('hair-sched').count()) === 1);
await shot('hair-plan');
await go('skincare/plan'); await page.locator('[data-testid="skin-cell"]').first().waitFor();
const legend = await tid('skin-legend').innerText(); console.log('legend:', legend.replace(/\n/g, ' | '));
await shot('skin-plan');
await go('skincare/products'); await page.waitForTimeout(600);
check('masks: no Last used card without a mask', (await tid('skin-mask-history').count()) === 0);
await shot('masks');
console.log(failed ? `FAILED ${failed}` : 'ALL PASS'); await browser.close(); process.exit(failed ? 1 : 0);
