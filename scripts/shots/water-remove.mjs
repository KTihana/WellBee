// Dev-only e2e + screenshots for removing water: "-" button, glass list, swipe / hover remove, Today/Diary sync. HEADLESS ONLY.
// Usage: node scripts/shots/water-remove.mjs [phone|desktop] [light|night] [en|hr]
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const ok = [];
const check = (n, v, x = '') => { ok.push(v); console.log(`${v ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/#/nutrition/diary${theme === 'mono' ? '?theme=mono' : ''}`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);
const stamp = Date.now();
const shot = async (n) => { const f = path.join(OUT, `water-${n}-${form}-${theme}-${lang}-${stamp}.png`); await page.screenshot({ path: f }); console.log('SHOT', f); };
const card = page.locator('.water').first();
const total = async () => Number(await card.locator('[data-testid=water-total]').getAttribute('data-ml'));
const toCard = () => card.scrollIntoViewIfNeeded();
await toCard();
check('minus disabled at 0', await card.locator('[data-testid=water-minus]').isDisabled());
await shot('empty');
for (let i = 0; i < 3; i++) { await card.locator('[data-testid=water-plus]').click(); await page.waitForTimeout(450); }
check('3 glasses = 750', (await total()) === 750, String(await total()));
await card.locator('[data-testid=water-minus]').click(); await page.waitForTimeout(500);
check('minus removes latest', (await total()) === 500);
check('toast says Removed 250 ml', (await page.locator('.snack').innerText()).includes('250'));
await shot('minus');
await page.locator('.snack__action').click(); await page.waitForTimeout(500);
check('Undo restores', (await total()) === 750);
await card.locator('[data-testid=water-total-btn]').click(); await page.waitForTimeout(300);
check('list opens with 3 glasses', (await card.locator('[data-testid=water-entry]').count()) === 3);
await toCard();
await shot('list');
if (phone) {
  const cdp = await ctx.newCDPSession(page);
  const row = card.locator('[data-testid=water-entry]').nth(1);
  const b = await row.boundingBox(); const y = b.y + b.height / 2, x = b.x + b.width / 2;
  const t = (type, px) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y, id: 1 }] });
  await t('touchStart', x + 60); for (let i = 1; i <= 6; i++) await t('touchMove', x + 60 - i * 16); await t('touchEnd');
  await page.waitForTimeout(400);
  check('swipe reveals Remove', await card.locator('[data-testid=swipe-remove][data-open]').isVisible());
  await shot('swipe');
  await card.locator('[data-testid=swipe-remove][data-open]').click(); await page.waitForTimeout(500);
} else {
  const row = card.locator('[data-testid=water-entry]').nth(1);
  await row.hover(); await page.waitForTimeout(200); await shot('hover');
  await row.locator('[data-testid=hover-remove]').click(); await page.waitForTimeout(500);
}
check('one glass removed', (await total()) === 500);
await page.locator('.snack__action').click(); await page.waitForTimeout(500);
check('Undo restores 750', (await total()) === 750);
// sync with Today
await page.goto('http://localhost:3000/#/', { waitUntil: 'networkidle' }); await page.waitForTimeout(600);
check('Today shows the same total', (await total()) === 750);
await card.locator('[data-testid=water-minus]').click(); await page.waitForTimeout(500);
await page.goto('http://localhost:3000/#/nutrition/diary', { waitUntil: 'networkidle' }); await page.waitForTimeout(600);
check('Diary follows (500)', (await total()) === 500);
await browser.close();
console.log(ok.every(Boolean) ? 'ALL PASS' : 'SOME FAILED');
process.exit(ok.every(Boolean) ? 0 : 1);
