// Today "Do you remember what you dreamt?" card shots. HEADLESS ONLY. Usage: node scripts/shots/dream-prompt.mjs [phone|desktop] [light|night|mono] [card|yes|no|saved|hr]
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', stage = 'card'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), stage === 'hr' ? 'hr' : 'en');
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'lavender' ? '?theme=lavender' : theme === 'mono' ? '?theme=mono' : '?theme=light';
await page.goto(`http://localhost:3000/${q}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);
await page.evaluate(() => localStorage.removeItem('wellbee.dreamPrompt.dismissed'));
if (stage === 'saved') {
  await page.evaluate(async () => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    await logService('dreams').create({ date: dayKey(), lucid: false, tags: [], title: 'Test dream', text: 'x' });
  });
  await page.waitForTimeout(500);
}
await page.evaluate(() => { location.hash = '#/calendar'; }); await page.waitForTimeout(400); await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(800); // remount Today (a reload would lock)
const card = page.locator('[data-testid=checkin-dream]');
console.log('card visible:', await card.isVisible().catch(() => false));
if (stage === 'yes') { await page.locator('[data-testid=dream-prompt-yes]').click(); await page.waitForTimeout(900); console.log('focused:', await page.evaluate(() => document.activeElement?.getAttribute('data-testid')), 'url', page.url()); }
if (stage === 'no') { await page.locator('[data-testid=dream-prompt-no]').click(); await page.waitForTimeout(500); console.log('card stays (No is now a pressed state):', await card.isVisible().catch(() => false)); }
const name = `dreamprompt-${form}-${theme}-${stage}`;
await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: stage !== 'yes' });
console.log(path.join(OUT, `${name}.png`));
await browser.close();
