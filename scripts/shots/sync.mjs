// Screenshots of Settings > Devices (unpaired, Add a device, paired list). HEADLESS ONLY, synthetic data only.
// Usage: node scripts/shots/sync.mjs [phone|desktop] [light|mono] [chromium|webkit]   (dev server on https://localhost:3443)
import { chromium, webkit, devices } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', eng = 'chromium'] = process.argv.slice(2);
const phone = form === 'phone';
const BASE = 'https://localhost:3443';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const ts = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const PIN = '246810';
const open = async (browser, vp, ua = {}) => {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: vp, deviceScaleFactor: 2, hasTouch: vp.width < 500, ...ua });
  const page = await ctx.newPage();
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(`${BASE}/#/settings/settings`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(250); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
  await page.evaluate(() => { location.hash = '/settings/settings'; });
  await page.locator('[data-testid=devices-card]').waitFor();
  return { ctx, page };
};
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const helperBrowser = await chromium.launch({ headless: true });
const A = await open(browser, phone ? { width: 390, height: 844 } : { width: 1280, height: 800 });
const B = await open(helperBrowser, { width: 390, height: 844 }, { userAgent: devices['Pixel 7'].userAgent });
const { page } = A;
if (theme === 'mono') await page.getByRole('button', { name: 'Black & white' }).click().catch(async () => page.getByText('Black & white', { exact: true }).click());
const shot = async (name) => {
  await page.locator('[data-testid=devices-card]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const f = path.join(OUT, `sync-${name}-${eng}-${form}-${theme}-${ts}.png`);
  await page.screenshot({ path: f }); console.log(f);
};
await shot('1-unpaired');
await page.locator('[data-testid=add-device]').click();
await page.locator('[data-testid=pair-offer]').waitFor();
await page.locator('[data-testid=pair-offer]').scrollIntoViewIfNeeded();
await shot('2-add-device');
const code = (await page.locator('[data-testid=pair-code]').innerText()).trim();
await B.page.locator('[data-testid=join-device]').click();
await B.page.locator('[data-testid=join-code]').fill(code);
await B.page.locator('[data-testid=join-go]').click();
await B.page.locator('[data-testid=sync-status][data-phase=synced]').waitFor({ timeout: 20000 });
await page.getByRole('button', { name: 'Done' }).waitFor({ timeout: 10000 });
await page.getByRole('button', { name: 'Done' }).click();
await page.locator('[data-testid=device-list]').waitFor();
await page.waitForFunction(() => document.querySelectorAll('[data-testid=device-list] .ui-row').length >= 2, null, { timeout: 10000 });
await shot('3-paired');
await B.page.screenshot({ path: path.join(OUT, `sync-4-joined-helper-${eng}-${form}-${theme}-${ts}.png`) });
await page.locator('[data-testid=device-remove]').first().click(); await page.locator('[data-testid=device-confirm-yes]').click();
await page.locator('[data-testid=device-leave]').click(); await page.locator('[data-testid=device-confirm-yes]').click();
await browser.close(); await helperBrowser.close();
