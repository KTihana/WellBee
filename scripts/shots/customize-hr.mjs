// Customize in HR and EN: the language card is the first card. Phone 390x844 + desktop 1280x800, Chromium + WebKit. HEADLESS ONLY.
import { chromium, webkit } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BASE = process.argv[2] ?? 'http://localhost:3000';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
const pin = async (page) => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
let failed = 0;
for (const [name, type] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await type.launch({ headless: true });
  for (const lang of ['hr', 'en']) for (const [form, vp] of [['phone', { width: 390, height: 1500 }], ['desktop', { width: 1280, height: 800 }]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1.5 });
    const page = await ctx.newPage();
    await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 3 })), lang);
    await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
    if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(page); await page.waitForTimeout(150); await pin(page); await page.locator('.lock').waitFor({ state: 'detached' }); }
    const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
    await page.evaluate(() => { location.hash = '#/settings/settings'; }); await page.waitForTimeout(1200);
    const first = await page.evaluate(() => document.querySelector('.sortable > .sortable-item:not(:empty)')?.querySelector('[data-testid]')?.getAttribute('data-testid'));
    const active = await page.locator('[data-testid^=lang-][aria-pressed=true]').first().getAttribute('data-testid').catch(() => null);
    const ok = first === 'customize-language' && active === `lang-${lang}`;
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}/${form}/${lang}: first card ${first}, active ${active}`);
    await page.screenshot({ path: path.join(OUT, `customize-lang-${name}-${form}-${lang}.png`) });
    await ctx.close();
  }
  await browser.close();
}
process.exit(failed ? 1 : 0);
