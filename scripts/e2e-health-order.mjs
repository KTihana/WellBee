// Every Teeth sub-tab and Health sub-tab (Check-ups, Symptoms, My history, Labs, Review, Experiments) keeps a dragged card order across a reload. WebKit + Chromium, sample data,
// HEADLESS ONLY, own profile. Desktop 1280: real mouse drag of the first card below the second; phone 390: keyboard Alt+Down on the first card (touch drag is covered by shots/drag.mjs).
// Usage: node scripts/e2e-health-order.mjs [baseUrl]   (dev server running)
import { chromium, webkit } from 'playwright';
const BASE = process.argv[2] ?? 'http://localhost:3000';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const ROUTES = ['teeth/today', 'teeth/plan', 'teeth/products', 'teeth/gums', 'teeth/guide', 'health/checkups', 'health/symptoms', 'health/history', 'health/labs', 'health/review', 'health/experiments'];
const ids = (page) => page.evaluate(() => { const c = document.querySelector('.sortable'); return c ? [...c.querySelectorAll(':scope > [data-sort-id]')].filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.dataset.sortId) : []; });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  for (const [view, w, h] of [['desktop', 1280, 800], ['phone', 390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: view === 'phone' });
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('e2e.seeded')) { sessionStorage.setItem('e2e.seeded', '1'); sessionStorage.setItem('wellbee.sample', '1'); } localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'en' }, version: 0 })); } catch { /* */ } });
    const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => { if (!/ResizeObserver/.test(String(e))) errs.push(String(e)); });
    for (const route of ROUTES) {
      const tag = `${engine}/${view} ${route}`;
      try {
        await page.goto(`${BASE}/#/${route}`, { waitUntil: 'load' });
        await page.locator('[data-testid=sample-banner]').waitFor({ timeout: 90000 }); await page.waitForTimeout(1500);
        const before = await ids(page);
        if (before.length < 2) { ok(before.length >= 1, `${tag}: only ${before.length} card(s) here, nothing to reorder (${before.join(',')})`); continue; }
        if (view === 'desktop') {
          const first = page.locator(`.sortable > [data-sort-id="${before[0]}"]`), second = page.locator(`.sortable > [data-sort-id="${before[1]}"]`);
          const head = first.locator('.ui-card__title, h2, h3').first();
          const hb = (await head.count()) ? await head.boundingBox() : null, cb = await first.boundingBox(), tb = await second.boundingBox();
          const from = hb ? { x: hb.x + Math.min(hb.width / 2, 40), y: hb.y + hb.height / 2 } : { x: cb.x + 8, y: cb.y + 8 };
          const to = { x: tb.x + tb.width / 2, y: Math.min(tb.y + tb.height - 6, h - 40) };
          await page.mouse.move(from.x, from.y); await page.mouse.down();
          for (let i = 1; i <= 24; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / 24, from.y + (to.y - from.y) * i / 24); await sleep(16); }
          await sleep(250); await page.mouse.up(); await sleep(700);
        } else {
          const f = page.locator(`.sortable > [data-sort-id="${before[0]}"]`).locator('button, a, input, [tabindex]').first();
          await f.focus(); await page.keyboard.press('Alt+ArrowDown'); await sleep(700);
        }
        const after = await ids(page);
        ok(after.join() !== before.join() && after.length === before.length, `${tag}: a card moved (${before.join(',')} -> ${after.join(',')})`);
        await page.reload({ waitUntil: 'load' });
        await page.locator('[data-testid=sample-banner]').waitFor({ timeout: 90000 }); await page.waitForTimeout(1800);
        const kept = await ids(page);
        ok(kept.join() === after.join(), `${tag}: order kept after a reload (${kept.join(',')})`);
        // put it back so the next engine starts from the default
        const back = page.locator(`.sortable > [data-sort-id="${before[0]}"]`).locator('button, a, input, [tabindex]').first();
        if (await back.count()) { await back.focus(); await page.keyboard.press('Alt+ArrowUp'); await sleep(400); }
      } catch (e) { ok(false, `${tag}: ${String(e.message).split('\n')[0]}`); }
    }
    ok(errs.length === 0, `${engine}/${view}: no page errors ${errs.join('|')}`);
    await ctx.close();
  }
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'e2e health order: all ok'); process.exit(fails ? 1 : 0);
