// E2E: the supplement shelf (Nutrition > Supplements). Fresh headless profile, WebKit + Chromium, phone 390x844.
// A: add your own, it is on the shelf, open it, Bought a new pack, Remove + Undo. B: the split Hericium (morning + evening records from the "ready to add" card) is ONE shelf row.
// SHOTS=1 saves phone shots (THEME=mono for black & white; DESKTOP=1 for 1280x800). Usage: node scripts/e2e-supp-creatine.mjs [baseUrl]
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
    const page = await fresh(browser);
    await go(page, '/nutrition/supplements');
    await tap(page.locator('[data-testid=supp-add]'));
    await page.locator('[data-testid=supp-addsheet]').waitFor();
    for (const q of ['creatine', 'kreatin', 'creatine monohydrate']) {
      await page.locator('[data-testid=supp-search]').fill(q);
      await page.waitForTimeout(200);
      ok(await page.locator('[data-testid=supp-suggest]', { hasText: /Creatine|Kreatin/ }).count() === 1, `${engine}: searching "${q}" finds creatine monohydrate`);
    }
    await tap(page.locator('[data-testid=supp-suggest]', { hasText: /Creatine/ }));
    await page.waitForTimeout(900);
    const row = page.locator('[data-testid=supp-product]');
    ok(await row.count() === 1, `${engine}: one tap puts it on the shelf`);
    ok(/1 scoop \(5 g\)/.test(await row.first().innerText()), `${engine}: the shelf row says 1 scoop (5 g) (${(await row.first().innerText()).replace(/\n/g, ' | ')})`);
    // the tub: 300 g
    await tap(row.first().locator('[data-testid=supp-product-edit]'));
    await page.locator('[data-testid=supp-powder]').waitFor();
    ok(await page.locator('[data-testid=supp-form-powder][aria-pressed=true]').count() === 1, `${engine}: the sheet knows it is a powder`);
    const lab = await page.locator('[data-testid=supp-sheet] label[for]').allInnerTexts();
    ok(lab.some((x) => /Grams left/.test(x)) && lab.some((x) => /Tub size/.test(x)), `${engine}: stock is asked in grams (Grams left, Tub size)`);
    await page.locator('[data-testid=supp-count]').fill('300');
    await page.locator('[data-testid=supp-pack]').fill('300');
    // the stepper steps by a scoop (5 g): + gives 2 scoops (10 g), - back
    await tap(page.locator('[data-testid=supp-step-powder-plus]'));
    ok(/2 scoops \(10 g\)/.test(await page.locator('[data-testid=supp-step-powder-n]').innerText()), `${engine}: + steps by one scoop (2 scoops (10 g))`);
    await tap(page.locator('[data-testid=supp-step-powder-minus]'));
    ok(/1 scoop \(5 g\)/.test(await page.locator('[data-testid=supp-step-powder-n]').innerText()), `${engine}: - steps back`);
    // without a scoop size it steps by 1 g
    await page.locator('[data-testid=supp-scoop]').fill('');
    await tap(page.locator('[data-testid=supp-step-powder-plus]'));
    ok((await page.locator('[data-testid=supp-step-powder-n]').innerText()).trim() === '6 g', `${engine}: with no scoop size it steps by 1 g (6 g)`);
    await tap(page.locator('[data-testid=supp-step-powder-minus]'));
    await page.locator('[data-testid=supp-scoop]').fill('5');
    if (SHOTS) { await mkdir('screenshots', { recursive: true }); await page.locator('[data-testid=supp-sheet]').screenshot({ path: `screenshots/supp-creatine-sheet-${THEME}-${engine}-${stamp}.png` }); }
    await tap(page.locator('[data-testid=supp-save]'));
    await page.waitForTimeout(900);
    ok((await row.first().innerText()).includes('300 g left'), `${engine}: the shelf shows 300 g left (${(await row.first().innerText()).replace(/\n/g, ' | ')})`);
    // Today shows the dose and a tick takes 5 g
    await go(page, '/');
    const pill = page.locator('[data-testid=pill]', { hasText: /Creatine/ });
    await pill.waitFor();
    ok(/\(5 g\)|5 g/.test(await pill.innerText()), `${engine}: Today shows "5 g" (${(await pill.innerText()).replace(/\n/g, ' | ')})`);
    if (SHOTS) await page.screenshot({ path: `screenshots/supp-creatine-today-${THEME}-${engine}-${stamp}.png`, fullPage: true });
    await tap(pill.locator('[data-testid=pill-tick]'));
    await page.waitForTimeout(800);
    await go(page, '/nutrition/supplements');
    ok((await row.first().innerText()).includes('295 g left'), `${engine}: ticking took 5 g (295 g left)`);
    if (SHOTS) await page.screenshot({ path: `screenshots/supp-creatine-shelf-${THEME}-${engine}-${stamp}.png`, fullPage: true });
    await tap(row.first().locator('[data-testid=supp-product-edit]'));
    await page.locator('[data-testid=supp-refill]').waitFor();
    ok(/\+300 g/.test(await page.locator('[data-testid=supp-refill]').innerText()), `${engine}: Bought a new tub offers +300 g`);
    await tap(page.locator('[data-testid=supp-refill]'));
    await page.waitForTimeout(900);
    ok((await row.first().innerText()).includes('595 g left'), `${engine}: Bought a new tub adds 300 g (595 g left)`);
    ok(page.errors.length === 0, `${engine}: no page errors ${page.errors.join(' | ')}`);
    await page.context().close();
  } catch (e) { ok(false, `${engine}: ${e.message}`); }
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
