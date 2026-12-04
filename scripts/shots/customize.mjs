// Customize shots (incl. My goals) (headless): phone 390x844 in all four themes, Chromium + WebKit; Fitness-off nav, Today and hidden page; desktop 1280x800.
// Usage: node scripts/shots/customize.mjs [baseUrl]  -> screenshots/customize-<engine>-<name>.png
import { chromium, webkit } from 'playwright';
const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const enter = async (page) => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
async function boot(page, theme, url) {
  await page.addInitScript((th) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'en', theme: th }, version: 0 })), theme);
  await page.goto(url, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(page); await page.waitForTimeout(200); await enter(page); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(600);
}
for (const [eng, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  for (const theme of ['light', 'lavender', 'meadow', 'mono']) {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
    await boot(page, theme, `${BASE}/#/settings/settings`);
    await page.screenshot({ path: `screenshots/customize-${eng}-${theme}.png`, fullPage: true });
    if (theme === 'light') {
      await page.locator('[data-testid=section-fitness]').click(); await page.waitForTimeout(300);
      await page.screenshot({ path: `screenshots/customize-${eng}-fitness-off.png`, fullPage: true });
      await page.goto(`${BASE}/#/?plan=demo`); await page.waitForTimeout(700);
      await page.screenshot({ path: `screenshots/customize-${eng}-today-fitness-off.png`, fullPage: true });
      await page.goto(`${BASE}/#/fitness`); await page.waitForTimeout(500);
      await page.screenshot({ path: `screenshots/customize-${eng}-hidden-page.png` });
      await page.locator('[data-testid=section-show]').click(); await page.waitForTimeout(300);
    }
    await page.context().close();
  }
  for (const theme of ['light', 'lavender', 'meadow', 'mono']) {
    const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    await boot(page, theme, `${BASE}/#/settings/settings`);
    await page.screenshot({ path: `screenshots/customize-${eng}-desktop-${theme}.png`, fullPage: true });
    await page.context().close();
  }
  await browser.close();
}
