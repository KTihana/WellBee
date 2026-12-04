// Mind / Sleep / Cold pass shots (sample data, WebKit). HEADLESS ONLY. Usage: node scripts/shots/mind-sleep-pass.mjs [phone|desktop] [light|mono] [en|hr] [engine]
import { webkit, chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [form = 'phone', theme = 'light', lang = 'en', engine = 'webkit'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots', 'mind-sleep-pass');
await mkdir(OUT, { recursive: true });
const browser = await (engine === 'chromium' ? chromium : webkit).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
await page.addInitScript((l) => { localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })); sessionStorage.setItem('wellbee.sample', '1'); }, lang);
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'mono' ? '?theme=mono' : '';
await page.goto(`http://localhost:3000/${q}#/mind/today`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.waitForTimeout(800); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(800);
const shot = async (name) => { await page.addStyleTag({ content: '.snack,.snack-host{visibility:hidden!important}' }).catch(() => null); await page.waitForTimeout(300); const f = path.join(OUT, `${engine}-${form}-${theme}-${lang}-${name}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('SHOT', f); };
const go = async (h) => { await page.evaluate((x) => { location.hash = `#/${x}`; }, h); await page.waitForTimeout(1100); };
for (const [name, h] of [['mind_today', 'mind/today'], ['mind_screen', 'mind/screen'], ['mind_cold', 'mind/cold'], ['sleep', 'sleep'], ['cycle', 'cycle'], ['mind_mood', 'mind/mood']]) { await go(h); await shot(name); }
await go('mind/cold'); await page.locator('[data-testid=preset-custom]').click(); await page.waitForTimeout(300); await shot('mind_cold_custom');
await page.locator('.mind-timer .ui-disclosure, .mind-timer button:has-text("More"), .mind-timer button:has-text("Više")').first().click().catch(() => {}); await page.waitForTimeout(300); await shot('mind_cold_more');
await go('sleep'); await page.locator('[data-testid=dream-open]').click(); await page.waitForTimeout(700); await page.screenshot({ path: path.join(OUT, `${engine}-${form}-${theme}-${lang}-sleep_dream_sheet.png`) });
await browser.close();
