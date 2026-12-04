// Screenshots of the Edit my profile diet picker (More about you step). HEADLESS WebKit; phone light + mono, desktop. Own profile.
import { webkit } from 'playwright';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASE = 'http://localhost:3000';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const browser = await webkit.launch({ headless: true });
for (const [name, w, h, theme] of [['phone-light', 390, 844, 'light'], ['phone-mono', 390, 844, 'mono'], ['desktop', 1280, 800, 'light']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
  await page.goto(`${BASE}/?theme=${theme}#/`, { waitUntil: 'networkidle' });
  const key = async (d) => page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click();
  for (let round = 0; round < 2 && await page.locator('.lock').isVisible().catch(() => false); round++) {
    for (const d of '246810') await key(d);
    await page.locator('.keypad__key--ok').click(); await page.waitForTimeout(800);
  }
  await page.waitForTimeout(1000);
  const later = page.getByText('Set up later'); if (await later.isVisible().catch(() => false)) { await later.click(); await page.waitForTimeout(1200); }
  await page.evaluate(() => { location.hash = '#/setup?step=4'; }); await page.waitForTimeout(1500);
  console.log(name, 'url', page.url(), 'chips', await page.locator('.ui-chips').count());
  const pressed = async () => page.locator('.ui-chips button[aria-pressed=true]').allInnerTexts();
  console.log(name, 'pressed', JSON.stringify(await pressed()));
  const f = path.join(ROOT, 'screenshots', `diet-picker-${name}-${stamp}.png`);
  await page.screenshot({ path: f, fullPage: true }); console.log(f);
  await ctx.close();
}
await browser.close();
