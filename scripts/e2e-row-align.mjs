// E2E: rows keep their slots in every state. Today "Your plan", the Calendar day agenda and the Teeth evening card, mixed ticked / unticked:
// the x of the time, the title and the trailing control (play slot / grip) is identical on every row, before and after a tick, and no row changes height.
// Fresh headless profile, WebKit + Chromium, phone. SHOTS=1 saves shots (THEME=mono for black & white, DESKTOP=1 for 1280x800).
// Usage: node scripts/e2e-row-align.mjs [baseUrl]   (dev server running)
import { chromium, webkit } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const SHOTS = process.env.SHOTS === '1';
const THEME = process.env.THEME ?? 'light';
const DESKTOP = process.env.DESKTOP === '1';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1000); };
const tap = (loc) => (DESKTOP ? loc.click() : loc.tap());
const r1 = (n) => Math.round(n * 10) / 10;
/** x positions (left / right edges) of the named parts of every matching row, plus the row height. */
const measure = (page, rowSel, parts) => page.evaluate(([rowSel, parts]) => [...document.querySelectorAll(rowSel)].map((row) => {
  const o = { h: row.getBoundingClientRect().height };
  for (const [k, [sel, edge]] of Object.entries(parts)) { const el = row.querySelector(sel); o[k] = el ? el.getBoundingClientRect()[edge] : null; }
  return o;
}), [rowSel, parts]);
const same = (rows, k) => rows.length > 0 && rows.every((r) => r[k] !== null && Math.abs(r[k] - rows[0][k]) < 0.6);
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 }, hasTouch: !DESKTOP });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(e.message)) errors.push(e.message); });
  const shot = async (n) => { if (SHOTS) await page.screenshot({ path: `screenshots/rowalign-${n}-${DESKTOP ? 'desk' : 'phone'}-${THEME}-${engine}-${stamp}.png`, fullPage: true }); };
  try {
    await page.goto(`${BASE}/#/${THEME !== 'light' ? `?theme=${THEME}` : ''}`, { waitUntil: 'networkidle' });
    await unlock(page); await page.waitForTimeout(800);
    const today = await page.evaluate(async () => {
      const log = await import('/src/lib/log/index.ts');
      const { itemFromRoutine } = await import('/src/lib/routines.ts');
      const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const mk = async (name, time) => (await log.logService('routines').create({ kind: 'workout', name, defaultTime: time, steps: [{ id: 'e1', title: 'Squat', sets: 3, reps: 8 }] })).record;
      for (const [n, tm] of [['Leg day', '07:30'], ['Core', '18:00']]) await log.logService('calendarItems').create({ ...itemFromRoutine(await mk(n, tm), day), time: tm });
      await log.logService('calendarItems').create({ title: 'Call the dentist', type: 'custom', time: '12:15', recurrence: { kind: 'once', startDate: day } });
      await log.logService('calendarItems').create({ title: 'Stretch', type: 'custom', time: '09:05', recurrence: { kind: 'once', startDate: day } });
      return day;
    });

    // Today: Your plan
    await go(page, '/');
    const planParts = { time: ['.plan__time', 'right'], title: ['.plan__title', 'left'], slot: ['.row-slot', 'left'], tick: ['.cal-occ__tick', 'left'] };
    const P = '[data-testid=your-plan] .plan__item';
    await page.locator(P).first().waitFor({ timeout: 8000 });
    const n = await page.locator(P).count();
    ok(n >= 4, `${engine}: Your plan shows ${n} rows`);
    const before = await measure(page, P, planParts);
    for (const k of ['time', 'title', 'slot', 'tick']) ok(same(before, k), `${engine}: plan, all unticked: ${k} x equal on every row`);
    await shot('plan-unticked');
    await tap(page.locator(`${P} [data-testid=plan-tick]`).nth(1)); await page.waitForTimeout(500);
    await tap(page.locator(`${P} [data-testid=plan-tick]`).nth(3)); await page.waitForTimeout(500);
    const after = await measure(page, P, planParts);
    ok(await page.locator(`${P} [data-done]`).count() === 2, `${engine}: plan, two rows ticked`);
    for (const k of ['time', 'title', 'slot', 'tick']) ok(same(after, k), `${engine}: plan, mixed ticked/unticked: ${k} x equal on every row`);
    ok(after.every((r, i) => Math.abs(r.h - before[i].h) < 0.6), `${engine}: plan, ticking changes no row height`);
    ok(after.every((r, i) => Math.abs(r.title - before[i].title) < 0.6 && Math.abs(r.time - before[i].time) < 0.6), `${engine}: plan, ticking moves neither the time nor the title`);
    await shot('plan-mixed');

    // Calendar day agenda
    await go(page, `/calendar?view=day&date=${today}`);
    const calParts = { title: ['.cal-occ__title', 'left'], grip: ['.cal-occ__grip', 'left'], slot: ['.row-slot', 'left'], tick: ['.cal-occ__tick', 'left'] };
    const C = '[data-testid=cal-occ]';
    await page.locator(C).first().waitFor({ timeout: 8000 });
    const cb = await measure(page, C, calParts);
    for (const k of ['title', 'grip', 'slot', 'tick']) ok(same(cb, k), `${engine}: calendar, ${k} x equal on every row (some ticked from Today)`);
    await tap(page.locator(`${C} [data-testid=cal-tick]`).nth(0)); await page.waitForTimeout(500);
    const ca = await measure(page, C, calParts);
    for (const k of ['title', 'grip', 'slot', 'tick']) ok(same(ca, k), `${engine}: calendar, mixed states: ${k} x equal on every row`);
    ok(ca.every((r, i) => Math.abs(r.h - cb[i].h) < 0.6), `${engine}: calendar, ticking changes no row height`);
    await shot('calendar-mixed');

    // Teeth evening: the Bleeding? chips are there (muted) before the step is ticked; ticking changes nothing in size or position
    await go(page, '/teeth/today');
    const T = '[data-testid=teeth-slot-pm] .rt-steprow';
    await page.locator(T).first().waitFor({ timeout: 8000 });
    const tp = { name: ['.rt-step__name', 'left'], chip: ['.teeth-bleed .seg', 'left'], open: ['.rt-step__open', 'left'] };
    const tb = await measure(page, T, tp);
    const bleedVisible = await page.locator('[data-testid=teeth-slot-pm] [data-testid=teeth-bleed]').first().evaluate((e) => { const r = e.getBoundingClientRect(); return r.height > 20 && getComputedStyle(e).visibility === 'visible'; });
    ok(bleedVisible, `${engine}: teeth evening shows Bleeding? before the step is ticked (no hole)`);
    ok(await page.locator('[data-testid=teeth-slot-pm] [data-testid=teeth-bleed-answer]').first().isDisabled(), `${engine}: teeth evening chips are disabled until ticked`);
    await shot('teeth-unticked');
    await tap(page.locator('[data-testid=teeth-pm-step]').nth(0)); await page.waitForTimeout(500);
    const ta = await measure(page, T, tp);
    ok(await page.locator('[data-testid=teeth-slot-pm] [data-testid=teeth-bleed-answer]').first().isEnabled(), `${engine}: teeth evening chips enable once ticked`);
    ok(ta.every((r, i) => Math.abs(r.h - tb[i].h) < 0.6), `${engine}: teeth evening, ticking changes no row height`);
    for (const k of ['name', 'chip', 'open']) ok(ta.every((r, i) => (r[k] === null && tb[i][k] === null) || (r[k] !== null && tb[i][k] !== null && Math.abs(r[k] - tb[i][k]) < 0.6)), `${engine}: teeth evening, ${k} x unchanged by ticking`);
    await shot('teeth-mixed');
    ok(errors.length === 0, `${engine}: no page errors ${errors.slice(0, 2).join(' | ')}`);
  } catch (e) { console.log(`FAIL ${engine}: ${e.message}`); fails++; }
  await browser.close();
}
console.log(fails ? `\n${fails} FAILED` : '\nall ok');
process.exit(fails ? 1 : 0);
