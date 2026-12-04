// The shared "Started" field in the skin product sheet, supplements, peptides and diagnoses: every mode, no resize. HEADLESS ONLY.
// Usage: node scripts/shots/started.mjs [light|mono] [webkit|chromium] [phone|desktop] [en|hr]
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
await ctx.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l, hiddenSections: ['on:peptides'] }, version: 0 })), lang);
const page = await ctx.newPage();
page.on('pageerror', (e) => { failed++; console.log('PAGEERROR', String(e)); });
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 15000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 8000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);
const shot = async (n) => { const f = path.join(OUT, `started-${n}-${theme}-${eng}-${form}-${lang}-${stamp}.png`); await page.screenshot({ path: f }); console.log(f); };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
const go = async (r) => { await page.evaluate((h) => { location.hash = h; }, `#/${r}`); await page.waitForTimeout(1200); };
const sheetH = () => page.evaluate(() => Math.round(document.querySelector('dialog[open]').getBoundingClientRect().height));
const modes = async (prefix) => {
  const hs = [];
  for (const m of ['date', 'month', 'year', 'ago', 'long', 'today']) { await tid(`${prefix}-${m}`).click(); await page.waitForTimeout(150); hs.push(await sheetH()); if (m === 'ago' || m === 'month') await shot(`${prefix}-${m}`); check(`${prefix} ${m} pressed`, (await tid(`${prefix}-${m}`).getAttribute('aria-pressed')) === 'true'); }
  check(`${prefix} sheet never resizes`, new Set(hs).size === 1, hs.join(','));
};
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts');
  await log.logService('skinShelf').create({ name: 'Gentle cleanser', type: 'cleanser', startWhen: { kind: 'long' } });
  await log.logService('hairShelf').create({ name: 'Shampoo', type: 'shampoo' });
  await log.logService('peptideSetup').create({ kind: 'peptide', preset: 'retatrutide', name: 'Retatrutide' });
});
await go('skincare/products');
await page.locator('[aria-label*="Gentle cleanser"]').first().click(); await page.waitForTimeout(500);
await page.locator('dialog[open] button', { hasText: /^(Edit|Uredi)$/ }).click(); await page.waitForTimeout(500); await tid('skin-more').click(); await page.waitForTimeout(300); await shot('skin-sheet');
check('stored "for years" shows as selected', (await tid('skin-started-long').getAttribute('aria-pressed')) === 'true');
await modes('skin-started');
await tid('skin-started-ago').click(); await tid('skin-started-ago-input').fill('4');
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await go('nutrition/supplements'); await tid('supp-add-own').click(); await page.waitForTimeout(500); await shot('supp-sheet'); await modes('supp-started');
await page.keyboard.press('Escape'); await go('peptides/today'); await tid('pept-add').click(); await page.waitForTimeout(500); await shot('peptide-sheet'); await modes('peptide-started');
await page.keyboard.press('Escape'); await go('health/history'); await tid('history-diagnosis-add').click(); await page.waitForTimeout(500); await shot('history-sheet'); await modes('history-started');
console.log(failed ? `FAILED ${failed}` : 'ALL PASS'); await browser.close(); process.exit(failed ? 1 : 0);
