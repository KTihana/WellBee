// Real-mouse card drag on desktop (1280x800), WebKit + Chromium. HEADLESS ONLY. Needs the dev server (default http://localhost:3000).
// Usage: node scripts/e2e-card-drag.mjs [chromium|webkit|both] [base-url]
// Asserts: an immediate press-and-drag (no hold) on the card's heading text reorders; a slow trackpad-like drag reorders;
// the order survives a reload; a click on a button inside a card still works; the cursor is "grab"; Reset order restores the default.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [which = 'both', BASE = 'http://localhost:3000'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
let failed = 0;
const check = (n, ok, x = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const HYST_PX = 18;
const ROUTES = (process.env.ROUTES ?? 'fitness/today,fitness/plan,fitness/routines,fitness/progress,fitness/body,skincare/today,skincare/plan,skincare/progress,skincare/massage,skincare/treatments,haircare/today,haircare/plan,haircare/progress,settings/settings,health/labs,health/checkups,health/review,health/experiments,nutrition/diary,nutrition/recipes,nutrition/inventory,nutrition/supplements,health/gut,health/symptoms,health/history').split(',');
const stamp = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const pin = async (page) => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const unlock = async (page) => { if (await page.locator('.keypad__key--ok').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(page); await page.locator('.lock').waitFor({ state: 'detached' }); } };
const below = (page, id, n) => page.evaluate(({ id, n }) => { // the n-th card under `id` in its own column (falls back to the n-th in order)
  const all = [...document.querySelectorAll('.sortable > [data-sort-id]')].filter((e) => e.getBoundingClientRect().height > 0 && !['notes', 'backup'].includes(e.dataset.sortId));
  const me = all.find((e) => e.dataset.sortId === id).getBoundingClientRect();
  const col = all.filter((e) => { const r = e.getBoundingClientRect(); return Math.abs(r.left - me.left) < 24 && r.top > me.top + 1; }).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
  return (col[n - 1] ?? all[n])?.dataset.sortId;
}, { id, n });
const ids = (page) => page.evaluate(() => [...document.querySelectorAll('.sortable > [data-sort-id]')].filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.dataset.sortId));

async function run(name, type) {
  const browser = await type.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
  await page.clock.setFixedTime(new Date(2026, 10, 10, 9, 0, 0));
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(page); await page.waitForTimeout(150); await pin(page); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(1200);
  const reset = async () => { await page.evaluate(() => { location.hash = '#/settings/settings'; }); await sleep(600); await page.locator('[data-testid=order-reset-all]').click().catch(() => {}); await page.evaluate(() => { location.hash = '#/'; }); await sleep(900); };
  await reset();
  const start = await ids(page);
  const movable = start.filter((i) => i !== 'notes' && i !== 'backup' && i !== 'pending');
  check(`${name}: Today has sortable cards`, movable.length >= 3, start.join(','));

  // first full-width-ish pair: drag card A (by its heading text, no hold) below card B
  const dragByHeading = async (id, toId, { steps, delay, below = true }) => {
    const head = page.locator(`[data-sort-id="${id}"] .ui-card__title, [data-sort-id="${id}"] h2, [data-sort-id="${id}"] h3`).first();
    const hb = (await head.count()) ? await head.boundingBox() : null;
    const cb = await page.locator(`[data-sort-id="${id}"]`).boundingBox();
    const from = hb ? { x: hb.x + Math.min(hb.width / 2, 40), y: hb.y + hb.height / 2 } : { x: cb.x + 8, y: cb.y + 8 };
    const tb = await page.locator(`[data-sort-id="${toId}"]`).boundingBox();
    const to = { x: from.x, y: below ? Math.min(tb.y + tb.height - 6, 690) : tb.y + 6 };
    await page.mouse.move(from.x, from.y); await page.mouse.down(); // no hold: move straight away
    for (let i = 1; i <= steps; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps); await sleep(delay); }
    await sleep(250);
    return { to, cursor: await page.evaluate(() => getComputedStyle(document.body).cursor) };
  };
  const cursor = await page.locator(`[data-sort-id="${movable[0]}"]`).evaluate((e) => getComputedStyle(e).cursor);
  check(`${name}: card shows a grab cursor`, cursor === 'grab', cursor);

  for (const [label, steps, delay] of [['fast mouse', 12, 16], ['slow trackpad-like', 40, 45]]) {
    await page.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollTop) e.scrollTop = 0; window.scrollTo(0, 0); }); await sleep(200);
    const before = await ids(page); const mv = before.filter((i) => i !== 'notes' && i !== 'backup' && i !== 'pending');
    const { to } = await dragByHeading(mv[0], await below(page, mv[0], 2), { steps, delay });
    const lifted = await page.locator('.sortable-item.is-lifted').count();
    check(`${name}/${label}: card lifts while dragging with no hold`, lifted === 1);
    if (label === 'fast mouse') await page.screenshot({ path: path.join(OUT, `card-drag-${name}-desktop-lifted-${stamp()}.png`) });
    await page.mouse.up(); await sleep(500);
    const after = await ids(page);
    check(`${name}/${label}: drop reorders (${mv[0]} moved down)`, after.indexOf(mv[0]) > before.indexOf(mv[0]), after.join(','));
    if (label === 'fast mouse') {
      await page.screenshot({ path: path.join(OUT, `card-drag-${name}-desktop-dropped-${stamp()}.png`) });
      await page.reload({ waitUntil: 'networkidle' }); await unlock(page); await sleep(1200);
      const kept = await ids(page);
      check(`${name}: order survives a reload`, kept.join() === after.join(), kept.join(','));
    }
  }
  // smoothness: no layout reads per move, no jump under the cursor, no oscillation at a swap boundary
  { await reset();
    const before = await ids(page); const mv = before.filter((i) => i !== 'notes' && i !== 'backup' && i !== 'pending');
    await page.evaluate(() => {
      const w = (window.__m = { rects: 0, orders: [] });
      const o = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { w.rects++; return o.call(this); };
      const g = document.querySelector('.today-grid'); new MutationObserver(() => w.orders.push([...g.children].map((e) => e.dataset.sortId).join())).observe(g, { childList: true });
    });
    const head = page.locator(`[data-sort-id="${mv[0]}"] .ui-card__title, [data-sort-id="${mv[0]}"] h2, [data-sort-id="${mv[0]}"] h3`).first();
    const hb = (await head.count()) ? await head.boundingBox() : null; const cb0 = await page.locator(`[data-sort-id="${mv[0]}"]`).boundingBox();
    const from = hb ? { x: hb.x + 20, y: hb.y + hb.height / 2 } : { x: cb0.x + 8, y: cb0.y + 8 };
    await page.mouse.move(from.x, from.y); await page.mouse.down();
    for (let i = 1; i <= 6; i++) { await page.mouse.move(from.x + 2, from.y + i * 3); await sleep(20); }
    await sleep(100);
    const card = page.locator(`[data-sort-id="${mv[0]}"]`);
    const off = async (y) => { const b = await card.boundingBox(); return { dx: b.x + b.width / 2, dy: b.y + b.height / 2 - y }; };
    const o0 = await off(from.y + 18);
    const r0 = await page.evaluate(() => window.__m.rects); const sw0 = await page.evaluate(() => window.__m.orders.length);
    // wiggle inside the card's own slot: no swap, no layout reads, the card keeps its offset from the cursor
    let maxJump = 0;
    for (let i = 0; i < 30; i++) { const y = from.y + 18 + (i % 2 ? 4 : -4); await page.mouse.move(from.x + 2, y); await sleep(16); const o = await off(y); maxJump = Math.max(maxJump, Math.abs(o.dy - o0.dy)); }
    const r1 = await page.evaluate(() => window.__m.rects); const sw1 = await page.evaluate(() => window.__m.orders.length);
    check(`${name}: no layout reads while moving inside a slot (30 moves)`, r1 - r0 <= 8, `${r1 - r0} reads`);
    check(`${name}: card keeps its grab offset (no jump), max drift ${maxJump.toFixed(1)}px`, maxJump < 6);
    check(`${name}: no swaps while wiggling in place`, sw1 === sw0, `${sw1 - sw0}`);
    // drag down across the stack, then jitter on the boundary: orders must not flip back and forth
    const tb = await page.locator(`[data-sort-id="${await below(page, mv[0], 1)}"]`).boundingBox();
    const by = tb.y + tb.height / 2 + HYST_PX, bx = tb.x + tb.width / 2 + HYST_PX;
    for (let i = 1; i <= 25; i++) { await page.mouse.move(from.x + (bx - from.x) * i / 25, from.y + 18 + (by - from.y - 18) * i / 25); await sleep(16); }
    await sleep(300);
    const sw2 = await page.evaluate(() => window.__m.orders.length);
    for (let i = 0; i < 20; i++) { await page.mouse.move(bx, by + (i % 2 ? 3 : -3)); await sleep(20); }
    await sleep(300);
    const seq = await page.evaluate(() => window.__m.orders);
    check(`${name}: no sibling oscillation on a boundary (swaps ${sw2 - sw0} then ${seq.length - sw2} while jittering)`, sw2 > sw0 && seq.length - sw2 === 0 && new Set(seq).size === seq.length, seq.length + ' reorders');
    await page.screenshot({ path: path.join(OUT, `card-drag-${name}-desktop-mid-${stamp()}.png`) });
    await page.mouse.up(); await sleep(400);
    await reset(); }
  // regression: fast drags that cross the two columns and wobble around the target must never crash the page (a swap in a layout effect used to loop: "Maximum update depth")
  { await reset();
    const errs = []; const onErr = (e) => errs.push(String(e).slice(0, 120)); page.on('pageerror', onErr);
    let crashed = false;
    for (let round = 0; round < 6 && !crashed; round++) {
      const c = (await page.evaluate(() => [...document.querySelectorAll('.sortable > [data-sort-id]')].filter((e) => e.getBoundingClientRect().height > 0 && !['notes', 'backup'].includes(e.dataset.sortId)).map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })));
      if (c.length < 3) break;
      const from = c[round % c.length], to = c[(round * 3 + 1) % c.length];
      const f = { x: from.x + 8, y: from.y + 8 }, t = { x: to.x + to.w / 2 + (round % 2 ? 30 : -30), y: Math.min(to.y + to.h * 0.6, 700) };
      await page.mouse.move(f.x, f.y); await page.mouse.down();
      for (let i = 1; i <= 4; i++) { await page.mouse.move(f.x + (t.x - f.x) * i / 4, f.y + (t.y - f.y) * i / 4); await sleep(4); }
      for (let j = 0; j < 14; j++) { await page.mouse.move(t.x + (j % 2 ? 40 : -40), t.y + (j % 3) * 9 - 9); await sleep(3); }
      await sleep(250); await page.mouse.up(); await sleep(400);
      crashed = (await page.locator('text=Something went wrong').count()) > 0;
    }
    page.off('pageerror', onErr);
    check(`${name}: fast drags across the columns never crash the page`, !crashed && errs.length === 0, errs.join(' | ')); }
  // a click (no movement) on a button inside a card is not a drag
  const btn = page.locator('.today-grid .emoji-btn').first();
  if (await btn.count()) { await btn.scrollIntoViewIfNeeded(); await btn.click(); await sleep(250); check(`${name}: click on a button still works`, (await page.locator('.emoji-btn[aria-pressed=true]').count()) > 0 && (await page.locator('.sortable-item.is-lifted').count()) === 0); }
  await reset();
  check(`${name}: Reset order restores the default`, (await ids(page)).join() === start.join());
  // synthetic data so every page has 2+ cards (through the app's own modules on the dev server; headless, throwaway browser profile)
  await page.evaluate(async () => {
    const log = await import('/src/lib/log/index.ts'); const { repos } = await import('/src/lib/db/repos.ts'); const { addDays } = await import('/src/lib/recurrence.ts');
    const d = await import('/src/features/nutrition/diary.ts'); const fe = await import('/src/features/nutrition/foodEntry.ts'); const foods = await import('/src/lib/foods/index.ts');
    const day = (back) => d.shiftDay(d.dayKeyOf(), -back); const today = day(0);
    // Gut needs earlier entries (its second card); Supplements needs one item (its checklist card)
    for (const back of [1, 2, 3]) await log.logService('healthLog').create({ kind: 'stool', date: day(back), time: '07:30', bristol: 4 });
    await log.logService('supplements').create({ name: 'Vitamin D3', dose: 2000, doseUnit: 'IU', schedule: { kind: 'everyNDays', startDate: today, interval: 1 }, timesOfDay: ['morning'], startedOn: today, ownedOn: today });
    for (const [back, w, c] of [[0, 62, 70], [5, 62.5, 71], [10, 63, 71.5]]) await log.logService('bodyLog').create({ date: day(back), weightKg: w, waistCm: c, source: 'manual' });
    for (const [back, a, v, u] of [[0, 'ferritin', 40, 'µg/L'], [0, 'vitamin_d', 70, 'nmol/L'], [20, 'ferritin', 35, 'µg/L']]) await log.logService('labs').create({ date: day(back), results: [{ analyte: a, value: v, unit: u }], attachmentPhotoIds: [] });
    for (const back of [0, 1, 2, 3, 8, 9, 10]) for (const [id, g, meal, time] of [['u-2346396', 40, 'breakfast', '08:10'], ['u-330137', 156, 'lunch', '13:00']]) { const f = await foods.getFood(id); await log.logService('foodLog').create(fe.entryFromFood(f, g, meal, day(back), time, fe.foodName(f, 'en'), undefined, 'manual')); }
    for (const [back, min, q] of [[0, 430, 4], [1, 455, 4], [2, 400, 3], [3, 470, 5], [8, 380, 3], [9, 390, 3], [10, 360, 2]]) await log.logService('sleepLog').create({ date: day(back), durationMin: min, quality: q });
    for (const [back, m] of [[0, 'good'], [1, 'good'], [2, 'okay'], [3, 'good']]) await log.logService('moodLog').create({ date: day(back), mood: m, colour: '#888888', tags: [] });
    for (const [back, min] of [[1, 40], [3, 30]]) await log.logService('workouts').create({ date: day(back), durationMin: min, kind: 'strength', title: 'Full body', exercises: [] });
    const start = addDays(today, -14);
    for (const [preset, watch] of [['magnesium', ['sleep']], ['noScreens', ['mood']]]) await repos.experiments.put({ kind: 'experiment', preset, startDate: start, weeks: 2, watch });
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    const { addBodyPhoto } = await import('/src/features/fitness/photoStore.ts');
    for (const col of ['#c88', '#8c8']) { g.fillStyle = col; g.fillRect(0, 0, 64, 64); await addBodyPhoto(await new Promise((r) => c.toBlob(r, 'image/jpeg')), today); }
  });
  await page.evaluate(() => { location.hash = '#/health/checkups'; }); await sleep(1200);
  for (let i = 0; i < 2; i++) { await page.locator('[data-testid=checkup-add]').first().click().catch(() => {}); await sleep(500); }
  // every converted page / sub-tab: a real-mouse drag of the first card onto the second reorders and survives a reload
  const stackIds = () => page.evaluate(() => {
    const vis = (e) => e.getBoundingClientRect().height > 0;
    const st = [...document.querySelectorAll('.sortable')].find((c) => [...c.children].filter((e) => e.dataset.sortId && vis(e)).length >= 2);
    return st ? [...st.children].filter((e) => e.dataset.sortId && vis(e)).map((e) => e.dataset.sortId) : [];
  });
  const settle = async () => { for (let i = 0; i < 25; i++) { const n = (await stackIds()).length; if (n >= 2) return; await sleep(250); } };
  for (const route of ROUTES) {
    await page.evaluate((h) => { location.hash = h; }, `#/${route}`); await sleep(1100); await unlock(page); await settle(); await sleep(300);
    await page.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollTop) e.scrollTop = 0; window.scrollTo(0, 0); }); await sleep(200);
    const all = await stackIds();
    // cards whose top-left corner is a control (a lone button, a switch) cannot be grabbed there: use the ones with a quiet corner
    const grabbable = await page.evaluate((ids) => ids.filter((id) => { const r = document.querySelector(`.sortable > [data-sort-id="${id}"]`).getBoundingClientRect(); const e = document.elementFromPoint(r.x + 8, r.y + 8); return e && !e.closest('button, a, input, select, textarea, label, [role=button], [role=tab], [role=switch], [data-no-drag]'); }), all);
    const before = all.filter((i) => grabbable.includes(i));
    if (before.length < 2) { console.log(`SKIP ${name} ${route}: fewer than 2 cards (${before.join(',')}) page: ${(await page.evaluate(() => document.querySelector('main, .shell__main')?.innerText.slice(0, 120).replace(/\n/g, ' | '))) ?? ''}`); continue; }
    const sel = (id) => `.sortable > [data-sort-id="${id}"]`;
    // grab the first card by its own padding (top-left corner), drop onto the second card's lower middle
    const cb = await page.locator(sel(before[0])).first().boundingBox();
    // the target: the next card whose lower middle is on screen (a tall card such as Nutrition's chart would sit below the viewport)
    let tb = await page.locator(sel(before[1])).first().boundingBox();
    for (const id of before.slice(1)) { const b = await page.locator(sel(id)).first().boundingBox(); if (b.y + b.height / 2 + 24 <= 720) { tb = b; break; } }
    const from = { x: cb.x + 8, y: cb.y + 8 }, to = { x: tb.x + tb.width / 2 + 20, y: Math.min(tb.y + tb.height / 2 + 24, 700) };
    await page.mouse.move(from.x, from.y); await page.mouse.down();
    for (let i = 1; i <= 25; i++) { await page.mouse.move(from.x + (to.x - from.x) * i / 25, from.y + (to.y - from.y) * i / 25); await sleep(20); }
    await sleep(300); await page.mouse.up(); await sleep(500);
    const after = await stackIds();
    check(`${name} ${route}: drag reorders`, after.join() !== all.join() && after.indexOf(before[0]) > all.indexOf(before[0]), `${all.join(',')} -> ${after.join(',')}`);
    await page.reload({ waitUntil: 'networkidle' }); await unlock(page); await settle(); await sleep(400);
    const kept = await stackIds();
    check(`${name} ${route}: order survives a reload`, kept.join() === after.join(), kept.join(','));
  }
  await page.evaluate(() => { location.hash = '#/settings/settings'; }); await sleep(700);
  await page.locator('[data-testid=order-reset-all]').evaluate((e) => e.click()).catch(() => {}); await sleep(300);
  await browser.close();
}
if (which !== 'webkit') await run('chromium', chromium);
if (which !== 'chromium') await run('webkit', webkit);
console.log(failed ? `FAILED ${failed}` : 'ALL PASS');
process.exit(failed ? 1 : 0);
