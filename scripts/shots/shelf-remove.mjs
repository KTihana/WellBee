// Skin/Hair care product flow e2e + screenshots. HEADLESS ONLY. Usage: [BROWSER=webkit] node scripts/shots/products.mjs [phone|desktop] [light|mono] [skin|hair] [en|hr]
// Walks: Products tab -> Add product (brand list) -> brand -> pick -> shelf row -> product view (ingredients, popover) -> shopping list add -> Got it.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', sec = 'skin', lang = 'en'] = process.argv.slice(2);
const phone = form === 'phone';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
await mkdir(OUT, { recursive: true });
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
const bname = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
let fails = 0;
const check = (name, ok, extra = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

const browser = await (bname === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone && bname !== 'webkit' ? true : phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(String(e)); console.log('PAGEERROR', String(e).slice(0, 300)); });
page.on('framenavigated', (f) => { if (f === page.mainFrame()) console.log('NAV', f.url()); });
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
await page.addInitScript(([l]) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), [lang]);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'mono' ? '?theme=mono' : '';
const shot = async (name) => { const f = path.join(OUT, `shelfrm-${sec}-${form}-${theme}-${bname}-${name}-${ts()}.png`); await page.screenshot({ path: f }); console.log('shot', f); };
await page.goto(`http://localhost:3000/${q}#/${sec === 'skin' ? 'skincare' : 'haircare'}/products`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1500);

const tap = (loc) => (phone ? loc.tap() : loc.click());
await page.waitForSelector(`[data-testid=${sec}-shelf]`);
for (const i of [0, 1, 2]) {
  await tap(page.locator(`[data-testid=${sec}-add]`));
  await page.locator('[data-testid=prod-add]').waitFor();
  await page.waitForTimeout(500);
  await tap(page.locator('[data-testid=prod-brand]').nth(i));
  await page.waitForTimeout(400);
  await tap(page.locator('[data-testid=prod-pick]').first());
  await page.waitForTimeout(900);
}
await page.mouse.move(5, 5);
await shot('1-shelf');
await tap(page.locator(`[data-testid=${sec}-product-edit]`).first());
await page.locator('[data-testid=prod-view]').waitFor();
await page.waitForTimeout(500);
await shot('2-view');
await tap(page.locator('[data-testid=prod-edit]'));
await page.waitForTimeout(600);
await shot('3-edit');
await browser.close();
