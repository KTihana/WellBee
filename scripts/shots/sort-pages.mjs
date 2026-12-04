// Shots of sortable pages: phone 390x844 light + mono, desktop 1280x800 light. HEADLESS ONLY. Usage: node scripts/shots/sort-pages.mjs fitness/today,fitness/plan [webkit|chromium]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const routes = (process.argv[2] ?? 'fitness/today').split(','), eng = process.argv[3] ?? 'webkit';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
for (const [form, theme, vp] of [['phone', 'light', { width: 390, height: 844 }], ['phone', 'mono', { width: 390, height: 844 }], ['desktop', 'light', { width: 1280, height: 800 }]]) {
  const page = await (await browser.newContext({ viewport: vp, deviceScaleFactor: 2 })).newPage();
  const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.clock.setFixedTime(new Date(2026, 10, 10, 9, 0, 0));
  await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  for (const r of routes) {
    await page.evaluate((h) => { location.hash = h; }, `#/${r}`); await page.waitForTimeout(1600);
    const f = path.join(OUT, `sort-${r.replace('/', '-')}-${form}-${theme}-${eng}-${stamp}.png`); await page.screenshot({ path: f, fullPage: form === 'desktop' }); console.log(f);
  }
  await page.close();
}
await browser.close();
