// "Serija N" stays on one line in the live workout set rows (HR, phone 390x844, Chromium + WebKit, Sunset + Mono). HEADLESS ONLY.
import { chromium, webkit } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BASE = process.argv[2] ?? 'http://localhost:3000';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
const pin = async (page) => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
let failed = 0;
for (const [name, type] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await type.launch({ headless: true });
  for (const theme of ['light', 'mono']) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
    const page = await ctx.newPage();
    await page.addInitScript(() => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'hr' }, version: 3 })));
    await page.goto(`${BASE}/${theme === 'light' ? '' : `?theme=${theme}`}#/`, { waitUntil: 'networkidle' });
    if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(page); await page.waitForTimeout(150); await pin(page); await page.locator('.lock').waitFor({ state: 'detached' }); }
    const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
    await page.evaluate(() => { location.hash = '#/fitness/today'; }); await page.waitForTimeout(1500);
    await page.locator('[data-testid=fit-start]').click(); await page.waitForTimeout(1200);
    if (await page.locator('[data-testid=live-start-icon]').count()) await page.locator('[data-testid=live-start-icon]').first().click().catch(() => {});
    await page.waitForTimeout(600);
    const info = await page.evaluate(() => [...document.querySelectorAll('.live-set__n')].map((e) => { const lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.3; return { text: e.textContent, h: e.getBoundingClientRect().height, lh, ovf: e.scrollWidth > e.clientWidth + 1 }; }));
    const ok = info.length > 0 && info.every((i) => i.h < i.lh * 1.6 && !i.ovf);
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}/${theme}: ${info.length} set labels`, JSON.stringify(info.slice(0, 2)));
    const f = path.join(OUT, `live-hr-sets-${name}-${theme}.png`); await page.screenshot({ path: f }); console.log('  shot', f);
    await ctx.close();
  }
  await browser.close();
}
process.exit(failed ? 1 : 0);
