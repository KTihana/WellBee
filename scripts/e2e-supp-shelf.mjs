// E2E: the supplement shelf (Nutrition > Supplements). Fresh headless profile, WebKit + Chromium, phone 390x844.
// A: add your own, it is on the shelf, open it, Bought a new pack, Remove + Undo. B: the split Hericium (morning + evening records from the "ready to add" card) is ONE shelf row.
// SHOTS=1 saves phone shots (THEME=mono for black & white; DESKTOP=1 for 1280x800). Usage: node scripts/e2e-supp-shelf.mjs [baseUrl]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const SHOTS = process.env.SHOTS === '1';
const THEME = process.env.THEME ?? 'light';
const DESKTOP = process.env.DESKTOP === '1';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1100); };
const fresh = async (browser) => {
  const ctx = await browser.newContext({ viewport: DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 }, hasTouch: !DESKTOP });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(e.message)) page.errors.push(e.message); }); // that one is a harmless WebKit notice (it also appears on other screens)
  await page.goto(`${BASE}/#/${THEME !== 'light' ? `?theme=${THEME}` : ''}`, { waitUntil: 'networkidle' });
  await unlock(page);
  return page;
};
const tap = (loc) => (DESKTOP ? loc.click() : loc.tap());

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  try {
    let page = await fresh(browser);
    await go(page, '/nutrition/supplements');
    ok(await page.locator('[data-card=supp-shelf] [data-testid=supp-empty]').count() === 1 && await page.locator('[data-testid=supp-stack]').count() === 0, `${engine}: an empty shelf says so`);
    await tap(page.locator('[data-testid=supp-add]'));
    await page.locator('[data-testid=supp-addsheet]').waitFor();
    ok(await page.locator('[data-testid=supp-scan]').count() === 1 && await page.locator('[data-testid=supp-search]').count() === 1, `${engine}: the add sheet offers search, scan and Add your own`);
    await page.locator('[data-testid=supp-search]').fill('Zinc');
    await page.waitForTimeout(200);
    ok(await page.locator('[data-testid=supp-suggest]').count() >= 1, `${engine}: searching Zinc finds the guide item`);
    await page.locator('[data-testid=supp-search]').fill('Acme Zinc');
    await tap(page.locator('[data-testid=supp-add-own]'));
    await page.locator('[data-testid=supp-name]').waitFor();
    ok((await page.locator('[data-testid=supp-name]').inputValue()) === 'Acme Zinc', `${engine}: Add your own starts with the searched name`);
    await page.locator('[data-testid=supp-name]').fill('Zinc Test');
    await page.locator('[data-testid=supp-brand]').fill('Acme');
    await tap(page.locator('[data-testid=supp-form-capsule]'));
    await tap(page.locator('[data-testid=supp-slot-morning]'));
    await page.locator('[data-testid=supp-count]').fill('60');
    await page.locator('[data-testid=supp-pack]').fill('60');
    if (SHOTS) { await mkdir('screenshots', { recursive: true }); await page.locator('[data-testid=supp-sheet]').screenshot({ path: `screenshots/supp-shelf-sheet-${THEME}-${engine}-${stamp}.png` }); }
    await tap(page.locator('[data-testid=supp-save]'));
    await page.waitForTimeout(900);
    const rows = page.locator('[data-testid=supp-product]');
    ok(await rows.count() === 1, `${engine}: it shows on the shelf`);
    const rt = await rows.first().innerText();
    ok(rt.includes('Acme Zinc Test') && /1 capsule/.test(rt) && rt.includes('Morning') && rt.includes('60 left'), `${engine}: row has brand + name, amount, time and "60 left" (${rt.replace(/\n/g, ' | ')})`);
    ok(await page.locator('[data-testid=supp-row]').count() === 2, `${engine}: the checklist ticks it in Morning and With food (two times of day)`);
    if (SHOTS) await page.screenshot({ path: `screenshots/supp-shelf-${THEME}-${engine}-${DESKTOP ? 'desktop' : 'phone'}-${stamp}.png`, fullPage: true });
    await tap(rows.first().locator('[data-testid=supp-product-edit]'));
    await page.locator('[data-testid=supp-sheet] [data-testid=supp-refill]').waitFor();
    ok(true, `${engine}: the product sheet offers Bought a new pack`);
    await tap(page.locator('[data-testid=supp-refill]'));
    await page.waitForTimeout(900);
    ok((await rows.first().innerText()).includes('120 left'), `${engine}: Bought a new pack adds the pack (120 left)`);
    await tap(rows.first().locator('[data-testid=supp-product-edit]'));
    await page.locator('[data-testid=supp-remove]').waitFor();
    await tap(page.locator('[data-testid=supp-remove]'));
    await page.waitForTimeout(800);
    ok(await rows.count() === 0, `${engine}: Remove takes it off the shelf`);
    await tap(page.locator('[data-testid=toast] .snack__action'));
    await page.waitForTimeout(900);
    ok(await rows.count() === 1 && (await rows.first().innerText()).includes('120 left'), `${engine}: Undo brings it back with its stock`);
    ok(page.errors.length === 0, `${engine}: no page errors ${page.errors.join(' | ')}`);
    await page.context().close();

    // B: the Hericium of the "ready to add" card: two stack records, ONE shelf row
    page = await fresh(browser);
    await page.locator('[data-testid=pending-card]').waitFor({ timeout: 10000 });
    await tap(page.locator('[data-testid=pending-add]'));
    await page.waitForTimeout(1200);
    await go(page, '/nutrition/supplements');
    ok(await page.locator('[data-testid=supp-row]').count() === 2, `${engine}: the checklist still has the morning and the evening tick`);
    const shelf = page.locator('[data-testid=supp-product]');
    ok(await shelf.count() === 1, `${engine}: the two Hericium records are ONE shelf row`);
    const st = await shelf.first().innerText();
    ok(/Hericium/.test(st) && /2 capsules/.test(st) && /Morning \+ Evening/.test(st), `${engine}: one schedule line (${st.replace(/\n/g, ' | ')})`);
    if (SHOTS) await page.screenshot({ path: `screenshots/supp-shelf-split-${THEME}-${engine}-${DESKTOP ? 'desktop' : 'phone'}-${stamp}.png`, fullPage: true });
    await tap(shelf.first().locator('[data-testid=supp-product-edit]'));
    await page.locator('[data-testid=supp-sheet] [data-testid=supp-name]').waitFor();
    if (SHOTS) await page.locator('[data-testid=supp-sheet]').screenshot({ path: `screenshots/supp-shelf-split-sheet-${THEME}-${engine}-${stamp}.png` });
    ok(await page.locator('[data-testid=supp-slot-morning][aria-pressed=true]').count() === 1 && await page.locator('[data-testid=supp-slot-evening][aria-pressed=true]').count() === 1, `${engine}: the sheet shows both times of day selected`);
    ok(page.errors.length === 0, `${engine}: no page errors (B) ${page.errors.join(' | ')}`);
    await page.context().close();
  } catch (e) { ok(false, `${engine}: ${e.message}`); }
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
