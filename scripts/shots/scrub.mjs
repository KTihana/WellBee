// Skin care: the add flow with the Facial scrub type pre-selected from the name. WebKit, phone light + mono, desktop. Saves screenshots/scrub-<size>-<theme>-webkit.png
import { webkit } from 'playwright';
const BASE = process.argv[2] ?? 'http://localhost:3000', PIN = '246810';
const browser = await webkit.launch({ headless: true });
for (const [size, vp, theme] of [['phone', { width: 390, height: 844 }, ''], ['phone', { width: 390, height: 844 }, 'mono'], ['desk', { width: 1280, height: 800 }, '']]) {
  const page = await (await browser.newContext({ viewport: vp, hasTouch: size === 'phone' })).newPage();
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(`${BASE}/${theme ? `?theme=${theme}` : ''}#/`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.goto(`${BASE}/${theme ? `?theme=${theme}` : ''}#/skincare/products`); await page.waitForTimeout(1200);
  await page.locator('[data-testid=skin-add]').click(); await page.waitForTimeout(600);
  await page.locator('[data-testid=prod-own]').click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=prod-name]').fill('Apricot facial scrub'); await page.waitForTimeout(300);
  const on = await page.locator('[data-testid=prod-own-type-scrub]').getAttribute('aria-pressed');
  console.log(size, theme || 'light', 'scrub chip pressed:', on);
  await page.screenshot({ path: `screenshots/scrub-${size}-${theme || 'light'}-webkit.png` });
  await page.locator('[data-testid=prod-save]').click(); await page.waitForTimeout(800);
  console.log('shelf row type:', await page.locator('[data-testid=skin-product]').first().getAttribute('data-type'));
  await page.close();
}
await browser.close();
