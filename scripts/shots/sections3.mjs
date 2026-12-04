// Health, DNA and Settings sections + old /me redirects + nav. HEADLESS ONLY. Usage: [BROWSER=webkit] node scripts/shots/sections3.mjs [phone|desktop] [light|mono] [en|hr]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const bname = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let fails = 0;
const check = (n, ok, x = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const browser = await (bname === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => { fails++; console.log('PAGEERROR', String(e).slice(0, 300)); });
await page.addInitScript(([l]) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), [lang]);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const shot = async (name, clip) => { const f = path.join(OUT, `sections3-${name}-${form}-${theme}-${lang}-${bname}-${stamp}.png`); await page.screenshot({ path: f, ...(clip ? { clip } : { fullPage: true }) }); console.log('shot', f); };
const go = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(900); };
await page.goto(`http://localhost:3000/${theme === 'mono' ? '?theme=mono' : ''}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
if (await page.locator('[data-testid=setup-later]').waitFor({ timeout: 2500 }).then(() => true, () => false)) await page.locator('[data-testid=setup-later]').click();
await page.waitForTimeout(1200);
const hash = () => page.evaluate(() => location.hash);
for (const [from, to] of [['#/me/labs', '#/health/labs'], ['#/me/dna?m=abc', '#/dna?m=abc'], ['#/me/settings#backup', '#/settings/settings#backup'], ['#/me/review?span=month', '#/health/review?span=month'], ['#/me', '#/settings/settings'], ['#/me/customize', '#/settings/settings']]) {
  await go(from); const h = await hash(); check(`${from} -> ${to}`, h === to, h);
}
const links = await page.locator('.tabbar__row a, .sidebar__nav a').allInnerTexts();
console.log('nav:', links.map((s) => s.trim()).join(' | '));
for (const [name, h] of [['health-labs', '#/health/labs'], ['health-checkups', '#/health/checkups'], ['health-review', '#/health/review'], ['health-experiments', '#/health/experiments'], ['dna', '#/dna'], ['settings-customize', '#/settings/settings'], ['settings-settings', '#/settings/settings']]) {
  await go(h); await shot(name);
}
if (phone) { // bar at the far end shows Health, DNA, Settings
  await go('#/settings/settings');
  await page.evaluate(() => { const r = document.querySelector('.tabbar__row'); r.scrollLeft = r.scrollWidth; }); await page.waitForTimeout(300);
  await shot('navbar-end', { x: 0, y: 844 - 130, width: 390, height: 130 });
}
await go('#/settings/settings');
check('Health and DNA are toggleable, Settings is fixed', (await page.locator('[data-testid=section-health]').count()) === 1 && (await page.locator('[data-testid=section-dna]').count()) === 1 && (await page.locator('[data-testid=section-fixed-settings]').count()) === 1);
await page.locator('[data-testid=section-dna]').click({ force: true }); await page.waitForTimeout(400);
const bar = (await page.locator('.tabbar__row a, .sidebar__nav a').allInnerTexts()).join('|');
check('DNA toggled off leaves the nav', !/DNA|DNK/.test(bar), bar);
await page.locator('[data-testid=section-dna]').click({ force: true }); await page.waitForTimeout(300);
await shot('customize-sections');
await browser.close();
console.log(fails ? `FAILED ${fails}` : 'ALL OK'); process.exit(fails ? 1 : 0);
