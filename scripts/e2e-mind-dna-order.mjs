// Mind + DNA: every top-level card sits in the shared SortableStack (movable), and a dragged order survives a reload.
// Headless Chromium + WebKit, desktop 1280x800, Sample data (Mind) and the SYNTHETIC DNA demo (?dnaDemo=1; never real DNA). Usage: node scripts/e2e-mind-dna-order.mjs [baseUrl]
import { chromium, webkit } from 'playwright';
import { boot } from './shots/_boot.mjs';
const BASE = process.argv[2] ?? 'http://localhost:3000', PIN = '246810';
let failed = false;
const ok = (c, m) => { if (!c) { failed = true; console.error('FAIL', m); } else console.log('ok  ', m); };
const ROUTES = ['/mind/today', '/mind/journal', '/mind/mood', '/mind/screen', '/mind/doctor', '/mind/calm', '/mind/meditate', '/mind/cold',
  '/dna?dnaDemo=1&view=short', '/dna?dnaDemo=1&view=results', '/dna?dnaDemo=1&view=changes'];
const loose = (page) => page.evaluate(() => [...document.querySelectorAll('main .ui-card, .page .ui-card, .ui-card')].filter((c) => !c.parentElement.closest('.ui-card') && !c.closest('dialog, .sheet, [data-sort-id], .nav, .sidebar') && c.getBoundingClientRect().height > 0 && !c.closest('.sample-strip'))
  .map((c) => (c.dataset.testid ?? c.className).toString().slice(0, 50)));
const unlock = async (page) => { if (await page.locator('.keypad__key--ok').waitFor({ timeout: 3000 }).then(() => true, () => false)) { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); await page.locator('.lock').waitFor({ state: 'detached' }); } };
const go = async (page, r) => { await page.evaluate((h) => { location.hash = `#${h}`; }, r); if (r.startsWith('/dna')) await page.waitForSelector('.dna-views', { timeout: 20000 }); };
const order = (page, sel) => page.evaluate((s) => [...document.querySelectorAll(`${s} > [data-sort-id]`)].filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.dataset.sortId), sel);
for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  const { page } = await boot(browser, { w: 1280, h: 800, sample: true, hash: '/mind/today' });
  await page.evaluate(() => localStorage.setItem('wellbee-dna-demo', '1')); // dev-only synthetic demo flag, this throwaway profile only
  for (const r of ROUTES) {
    await go(page, r); await page.waitForTimeout(1200);
    ok((await loose(page)).length === 0, `${name}: ${r} every card is movable${(await loose(page)).length ? ` (loose: ${(await loose(page)).join(' | ')})` : ''}`);
  }
  // drag the second card below the third, reload, order kept
  for (const [route, sel] of [['/mind/mood', '[data-testid=mind-mood]'], ['/dna?dnaDemo=1&view=changes', '[data-testid=dna-changes]'], ['/dna?dnaDemo=1&view=results', '[data-testid=dna-results]']]) {
    await go(page, route); await page.waitForTimeout(1200);
    const before = await order(page, sel);
    ok(before.length >= 2, `${name}: ${route} has cards to move (${before.join(',')})`);
    const b0 = await page.locator(`${sel} > [data-sort-id]`).nth(1).boundingBox(), b1 = await page.locator(`${sel} > [data-sort-id]`).nth(2).boundingBox();
    await page.mouse.move(b0.x + 6, b0.y + 6); await page.mouse.down(); await page.waitForTimeout(650);
    const tx = b1.x + 6, ty = b1.y + b1.height - 6;
    for (let i = 1; i <= 16; i++) { await page.mouse.move(b0.x + 6 + (tx - b0.x - 6) * i / 16, b0.y + 6 + (ty - b0.y - 6) * i / 16); await page.waitForTimeout(30); }
    await page.waitForTimeout(300); await page.mouse.up(); await page.waitForTimeout(2500);
    const after = await order(page, sel);
    ok(after.join() !== before.join(), `${name}: ${route} drag changed the order (${after.slice(0, 3).join(',')})`);
    await page.reload({ waitUntil: 'networkidle' }); await unlock(page); if (route.startsWith('/dna')) await page.waitForSelector('.dna-views', { timeout: 20000 });
    await page.waitForTimeout(1500);
    ok((await order(page, sel)).join() === after.join(), `${name}: ${route} order kept after reload`);
  }
  await browser.close();
}
process.exit(failed ? 1 : 0);
