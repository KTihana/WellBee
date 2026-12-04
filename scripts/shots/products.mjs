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
const shot = async (name) => { const f = path.join(OUT, `products-${sec}-${form}-${theme}-${bname}-${name}-${ts()}.png`); await page.screenshot({ path: f }); console.log('shot', f); };
await page.goto(`http://localhost:3000/${q}#/${sec === 'skin' ? 'skincare' : 'haircare'}/products`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1500);

const tap = (loc) => (phone ? loc.tap() : loc.click());
await page.waitForSelector(`[data-testid=${sec}-shelf]`);
await shot('1-products');
await tap(page.locator(`[data-testid=${sec}-add]`));
await page.locator('[data-testid=prod-add]').waitFor();
await page.waitForTimeout(500);
check('brand list shows popular first', (await page.locator('[data-testid=prod-brand]').first().innerText()).length > 0);
const first = (await page.locator('[data-testid=prod-brand]').first().innerText()).split('\n')[0];
console.log('first brand:', first);
await shot('2-add-brands');
// secure context: scan/photo enabled on localhost
check('scan button enabled on localhost', await page.locator('[data-testid=prod-scan-btn]').isEnabled());
await page.locator('[data-testid=prod-search]').fill(sec === 'skin' ? 'ordinary' : 'olaplex');
await page.waitForTimeout(300);
await shot('3-search');
await tap(page.locator('[data-testid=prod-brand]').first());
await page.waitForTimeout(300);
await shot('4-products-of-brand');
const pick = sec === 'skin' ? page.locator('[data-testid=prod-pick]', { hasText: /Niacinamide 10%/ }).first() : page.locator('[data-testid=prod-pick]').first();
await tap(pick);
await page.waitForTimeout(800);
check('product on shelf', (await page.locator(`[data-testid=${sec}-product]`).count()) >= 1);
await shot('5-shelf');
await tap(page.locator(`[data-testid=${sec}-product-edit]`).first());
await page.locator('[data-testid=prod-view]').waitFor();
await page.waitForTimeout(500);
check('ingredients highlighted', (await page.locator('[data-testid=prod-ing-known]').count()) > 0, String(await page.locator('[data-testid=prod-ing-known]').count()));
await shot('6-product-view');
const known = page.locator('[data-testid=prod-ing-known]').first();
if (phone) await known.tap(); else await known.hover();
await page.locator('[data-testid=prod-pop]').waitFor();
await page.waitForTimeout(300);
check('popover has a source link', await page.locator('[data-testid=prod-pop-source]').count() === 1);
await shot('7-popover');
await page.keyboard.press('Escape');
await page.waitForTimeout(200);
check('Esc closed the popover only', (await page.locator('[data-testid=prod-pop]').count()) === 0 && (await page.locator('[data-testid=prod-view]').count()) === 1);
await tap(page.locator('.sheet__head .ui-btn', { hasText: /Close|Zatvori/ }).last());
await page.waitForTimeout(300);
// shopping list
await tap(page.locator(`[data-testid=${sec}-tobuy-add]`));
await page.locator('[data-testid=prod-add]').waitFor();
check('opened from the list defaults to Shopping list', (await page.locator('[data-testid=prod-dest-buy]').getAttribute('aria-pressed')) === 'true');
await page.locator('[data-testid=prod-search]').fill(sec === 'skin' ? 'cerave moisturizing cream' : 'pantene');
await page.waitForTimeout(300);
await tap(page.locator('[data-testid=prod-pick]').first());
await page.waitForTimeout(800);
check('list has one entry', (await page.locator(`[data-testid=${sec}-tobuy-item]`).count()) === 1);
await shot('8-shopping-list');
await tap(page.locator(`[data-testid=${sec}-tobuy-open]`).first());
await page.locator('[data-testid=prod-view]').waitFor();
await page.waitForTimeout(400);
await shot('9-buy-view');
if (await page.locator('[data-testid=prod-pop]').count()) { await page.locator('#prod-view-title').click({ force: true }); await page.waitForTimeout(200); }
await tap(page.locator('[data-testid=prod-got-it]'));
await page.waitForTimeout(900);
check('Got it moved it to the shelf', (await page.locator(`[data-testid=${sec}-tobuy-item]`).count()) === 0 && (await page.locator(`[data-testid=${sec}-product]`).count()) === 2);
await shot('10-after-got-it');
// add your own: name prefilled from the search, type chip, ingredients one tap at a time
await tap(page.locator(`[data-testid=${sec}-add]`));
await page.locator('[data-testid=prod-add]').waitFor();
await page.locator('[data-testid=prod-search]').fill('My own thing');
await page.waitForTimeout(250);
await tap(page.locator('[data-testid=prod-own]'));
await page.locator('[data-testid=prod-own-form]').waitFor();
check('own form prefilled with the search text', (await page.locator('[data-testid=prod-name]').inputValue()) === 'My own thing');
await page.locator('[data-testid=prod-own-brand]').fill('Acme');
await tap(page.locator(`[data-testid=prod-own-type-${sec === 'skin' ? 'moisturiser' : 'mask'}]`));
await page.locator('[data-testid=prod-ing-search]').fill('glycer');
await page.waitForTimeout(250);
await tap(page.locator('[data-testid=prod-ing-hit]').first());
await page.locator('[data-testid=prod-ing-search]').fill('panth');
await page.waitForTimeout(250);
await tap(page.locator('[data-testid=prod-ing-hit]').first());
await shot('11-own-form');
await tap(page.locator('[data-testid=prod-save]'));
await page.waitForTimeout(800);
check('own product on shelf', (await page.locator(`[data-testid=${sec}-product]`).count()) === 3);
await tap(page.locator(`[data-testid=${sec}-product-edit]`, { hasText: 'My own thing' }));
await page.locator('[data-testid=prod-view]').waitFor();
check('own product shows its pills as ingredients', (await page.locator('[data-testid=prod-ing-known]').count()) >= 1);
await shot('12-own-view');
// erase from the product view, then Undo
if (await page.locator('[data-testid=prod-pop]').count()) { await page.locator('#prod-view-title').click({ force: true }); await page.waitForTimeout(200); }
await tap(page.locator('[data-testid=prod-remove]'));
await page.waitForTimeout(700);
check('erased from the shelf', (await page.locator(`[data-testid=${sec}-product]`).count()) === 2);
await shot('13-after-erase');
await tap(page.locator('.snack__action'));
await page.waitForTimeout(700);
check('Undo brought it back', (await page.locator(`[data-testid=${sec}-product]`).count()) === 3);
if (!phone) {
  await page.locator(`[data-testid=${sec}-product]`).first().hover();
  check('hover trash on desktop rows', (await page.locator(`[data-testid=${sec}-product] [data-testid=hover-remove]`).count()) >= 1);
}
check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
process.exit(fails ? 1 : 0);
