// E2E: the "ready to add" card on Today (a photo batch bundled with the app). Fresh headless profile, WebKit + Chromium, phone 390x844.
// Card shows 11 rows (all ticked), untick one, Add all -> 10 records on the right shelves, Hericium 2 + 2 on Supplements, Undo brings the card back.
// Also: "Not now" hides it and a reload keeps it hidden; SHOTS=1 saves phone shots (THEME=mono for black & white). Usage: node scripts/e2e-pending.mjs [baseUrl]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const SHOTS = process.env.SHOTS === '1';
const THEME = process.env.THEME ?? 'light';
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
const text = (page) => page.locator('body').innerText();


const fresh = async (browser, engine) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.goto(`${BASE}/#/${THEME !== 'light' ? `?theme=${THEME}` : ''}`, { waitUntil: 'networkidle' });
  await unlock(page);
  return page;
};
const reopen = async (page) => { await page.reload({ waitUntil: 'networkidle' }); await unlock(page); await page.waitForTimeout(1500); };

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  try {
    // A: untick one, Add all, check the shelves and the schedule
    let page = await fresh(browser, engine);
    const card = page.locator('[data-testid=pending-card]');
    await card.waitFor({ timeout: 10000 });
    ok((await page.locator('[data-testid=pending-title]').innerText()) === '11 products ready', `${engine}: the card says 11 products ready`);
    await page.locator('[data-testid=pending-review]').tap(); await page.locator('[data-testid=pending-sheet]').waitFor();
    ok(await page.locator('[data-testid=pending-group]').count() === 5 && await page.locator('[data-testid=pending-row]').count() === 11 && await page.locator('[data-testid=pending-row][data-on="1"]').count() === 11, `${engine}: 11 rows, all ticked`);
    const h0 = (await card.boundingBox()).height;
    await page.locator('[data-testid=pending-row]', { hasText: 'Aloe Vera' }).locator('label.supp-row__main').tap();
    await page.waitForTimeout(300);
    ok(await page.locator('[data-testid=pending-row][data-on="0"]').count() === 1, `${engine}: unticked one`);
    ok(Math.abs((await card.boundingBox()).height - h0) < 1, `${engine}: unticking does not resize the card`);
    ok((await page.locator('[data-testid=pending-sheet-add]').innerText()) === 'Add 10' && (await page.locator('[data-testid=pending-add]').innerText()) === 'Add 10', `${engine}: the buttons say Add 10`);
    if (SHOTS) { await mkdir('screenshots', { recursive: true }); await card.screenshot({ path: `screenshots/pending-${THEME}-${engine}-${stamp}.png` }); }
    await page.locator('[data-testid=pending-sheet-add]').tap();
    await page.waitForTimeout(1200);
    ok(await card.count() === 0, `${engine}: the card is gone after Add`);
    ok((await page.locator('[data-testid=toast]').innerText()).includes('10 products added'), `${engine}: toast says 10 products added (with Undo)`);
    await go(page, '/haircare/products');
    let t = await text(page);
    ok(['Argan Infused Oil', 'Elseve Full Resist', 'Hydration Recharge'].every((x) => t.includes(x)), `${engine}: 3 hair products on the Hair care shelf`);
    await go(page, '/skincare/products');
    t = await page.locator('[data-testid=skin-shelf]').innerText();
    ok(t.includes('Scrub viso esfoliante') && !['Hydro Hyaluron', 'Vital Anti-Falten', 'Bye Bye Dry Skin'].some((x) => t.includes(x)), `${engine}: the scrub is a routine product on the Skin care shelf, the masks are not`);
    t = await page.locator('[data-testid=skin-mask-shelf]').innerText();
    ok(['Hydro Hyaluron', 'Vital Anti-Falten', 'Bye Bye Dry Skin'].every((x) => t.includes(x)) && !t.includes('Aloe Vera sheet mask'), `${engine}: 3 masks under Face masks in Skin care > Products, the unticked one not`);
    await go(page, '/teeth/products');
    t = await text(page);
    ok(['Triple Action', 'Collutorio Menta Fredda'].every((x) => t.includes(x)), `${engine}: 2 teeth products on the Teeth shelf`);
    await go(page, '/nutrition/supplements');
    const supp = page.locator('[data-testid=supp-row]');
    ok(await supp.count() === 2, `${engine}: Hericium is two rows on Supplements`);
    t = await text(page);
    ok(/Morning/.test(t) && /Evening/.test(t) && (t.match(/2 capsules/g) ?? []).length >= 2 && (t.match(/Hericium/g) ?? []).length >= 2, `${engine}: 2 capsules in the morning and 2 in the evening`);
    await go(page, '/');
    ok(!(await card.count()) || (await page.locator('[data-testid=pending-title]').innerText()) === '3 products ready', `${engine}: back on Today the first batch does not come back (only the second one may)`);
    await reopen(page);
    ok(await card.count() === 1 && (await page.locator('[data-testid=pending-title]').innerText()) === '3 products ready', `${engine}: after a reload the first batch is done and the second batch's card (3 products) comes up`);
    ok(page.errors.length === 0, `${engine}: no page errors ${page.errors.join(' | ')}`);
    await page.context().close();

    // B: Add all 11, then Undo straight away: shelves empty and the card is offered again
    page = await fresh(browser, engine);
    await page.locator('[data-testid=pending-card]').waitFor({ timeout: 10000 });
    ok((await page.locator('[data-testid=pending-add]').innerText()) === 'Add all', `${engine}: all ticked says Add all`);
    await page.locator('[data-testid=pending-add]').tap(); await page.waitForTimeout(1200);
    await page.locator('[data-testid=toast] .snack__action').tap(); await page.waitForTimeout(1200);
    await go(page, '/nutrition/supplements');
    ok(await page.locator('[data-testid=supp-row]').count() === 0, `${engine}: Undo took the Hericium rows back`);
    await go(page, '/haircare/products');
    ok(!(await text(page)).includes('Argan Infused Oil'), `${engine}: Undo took the shelf products back`);
    await reopen(page);
    await go(page, '/');
    ok(await page.locator('[data-testid=pending-card]').count() === 1, `${engine}: after Undo the card is offered again`);
    ok(page.errors.length === 0, `${engine}: no page errors (B) ${page.errors.join(' | ')}`);
    await page.context().close();

    // C: "Not now" hides it for today (also after a reload); Dismiss hides it for good
    page = await fresh(browser, engine);
    await page.locator('[data-testid=pending-card]').waitFor({ timeout: 10000 });
    await page.locator('[data-testid=pending-review]').tap(); await page.locator('[data-testid=pending-sheet]').waitFor();
    await page.locator('[data-testid=pending-later]').tap(); await page.waitForTimeout(800);
    ok(await page.locator('[data-testid=pending-card]').count() === 0, `${engine}: Not now takes the card away`);
    await reopen(page);
    ok(await page.locator('[data-testid=pending-card]').count() === 0, `${engine}: still away after a reload (today)`);
    await page.context().close();
    page = await fresh(browser, engine);
    await page.locator('[data-testid=pending-card]').waitFor({ timeout: 10000 });
    await page.locator('[data-testid=pending-review]').tap(); await page.locator('[data-testid=pending-sheet]').waitFor();
    await page.locator('[data-testid=pending-dismiss]').tap(); await page.waitForTimeout(800);
    ok(await page.locator('[data-testid=pending-card]').count() === 0, `${engine}: Dismiss takes the card away`);
    await reopen(page);
    // D: the second batch (a new batch id) is a new card: 3 products, grouped Hair care + Supplements
    const c2 = page.locator('[data-testid=pending-card]');
    await c2.waitFor({ timeout: 10000 });
    ok((await page.locator('[data-testid=pending-title]').innerText()) === '3 products ready', `${engine}: a new batch shows a new card: 3 products ready`);
    await page.locator('[data-testid=pending-review]').tap(); await page.locator('[data-testid=pending-sheet]').waitFor();
    ok(await page.locator('[data-testid=pending-row]').count() === 3 && await page.locator('[data-testid=pending-group]').count() === 2, `${engine}: 3 rows in 2 groups`);
    t = await text(page);
    ok(/Hair care/.test(t) && /Supplements/.test(t) && t.includes('Pantene Grow Abundant Anti Hair-Loss Scalp Serum') && t.includes('Mivolis Zink + C') && t.includes('Encian B-kompleks'), `${engine}: serum under Hair care, Zink + C and B-kompleks under Supplements`);
    if (SHOTS) await page.screenshot({ path: `screenshots/pending2-${THEME}-${engine}-${stamp}.png` });
    await page.locator('[data-testid=pending-sheet-add]').tap(); await page.waitForTimeout(1200);
    ok((await page.locator('[data-testid=toast]').innerText()).includes('3 products added'), `${engine}: toast says 3 products added`);
    await go(page, '/haircare/products');
    ok((await text(page)).includes('Grow Abundant'), `${engine}: the serum is on the Hair care shelf`);
    await go(page, '/nutrition/supplements');
    t = await text(page);
    ok(['Zink + C', 'B-kompleks'].every((x) => t.includes(x)) && /1 capsule/.test(t), `${engine}: Zink + C and B-kompleks are on the supplement shelf (1 capsule each)`);
    await reopen(page);
    ok(await c2.count() === 0, `${engine}: both batches done: no card after a reload`);
    await page.context().close();
  } catch (e) { ok(false, `${engine}: ${e.message}`); }
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
