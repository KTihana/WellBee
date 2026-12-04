// Screenshots: Skincare Today (Morning) after finishing the guide with SPF skipped. Phone light + mono, WebKit, headless, own profile.
// Usage: node scripts/shots/skip-finish.mjs [baseUrl]   -> screenshots/skip-finish-<view>.png
import { webkit } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
mkdirSync('screenshots', { recursive: true });
async function unlock(page) {
  const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.locator('.lock').waitFor({ timeout: 8000 }).catch(() => {});
  if (await page.locator('.lock').isVisible()) {
    const create = await page.locator('[data-testid=create-pin]').isVisible();
    await pin(); if (create) { await page.waitForTimeout(300); await pin(); }
    await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 });
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  }
}
const browser = await webkit.launch({ headless: true });
for (const [name, theme, w, h] of [['phone-light', '', 390, 844], ['phone-mono', 'mono', 390, 844], ['desktop', '', 1280, 800]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/${theme ? `?theme=${theme}` : ''}#/skincare/today`, { waitUntil: 'networkidle' });
  await unlock(page); await page.waitForTimeout(800);
  await page.evaluate(async () => {
    const log = await import('/src/lib/log/index.ts');
    const { putOnToday } = await import('/src/features/skincare/actions.ts');
    for (const [n, t, info] of [['Gentle cleanser', 'cleanser'], ['Daily moisturiser', 'moisturiser'], ['Daily sunscreen', 'spf', { spf: 50 }]]) await log.logService('skinShelf').create({ name: n, type: t, ...(info ? { info } : {}) });
    await putOnToday(true);
  });
  await page.evaluate(() => { location.hash = '/skincare/today'; }); await page.waitForTimeout(900);
  await page.locator('[data-testid=skin-when-am]').click(); await page.waitForTimeout(500);
  // "Skip today" on the sunscreen row (one tap, no guide), then the others
  await page.locator('[data-testid=skin-step-open]').last().click(); await page.locator('[data-testid=skin-step-skip]').waitFor();
  if (process.env.SHEET) await page.screenshot({ path: `screenshots/skip-finish-${name}-sheet.png` });
  await page.locator('[data-testid=skin-step-skip]').click(); await page.waitForTimeout(400);
  for (const n of ['Gentle cleanser', 'Daily moisturiser']) { await page.locator('[data-testid=skin-step][data-id]', { hasText: n }).first().click(); await page.waitForTimeout(400); }
  await page.waitForTimeout(3500); // let the toasts go
  await page.screenshot({ path: `screenshots/skip-finish-${name}.png` });
  await ctx.close();
}
await browser.close();
console.log('done');
