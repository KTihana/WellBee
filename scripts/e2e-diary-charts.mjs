// E2E: Diary charts. Foods on 4 days (near, over, under, today) + a workout: history bars (7 / 30 days, stacked P/C/F, goal line, over cap, empty slots),
// no height change when switching 7 / 30, tapping a bar opens that day, ring toggle eaten -> left -> over (no resize, synced pref), per-meal split bars,
// Details sheet, shared number format. WebKit + Chromium, headless. SHOTS=1 also saves phone light / mono + desktop shots.
// Usage: node scripts/e2e-diary-charts.mjs [baseUrl]   (dev server running)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const SHOTS = process.env.SHOTS === '1';
const ONLY = process.env.ENGINE;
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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); };
const HR = process.env.HR === '1'; // Croatian shots (text checks are English, so only the shots matter)
const stamp = (HR ? 'hr-' : '') + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const cards = async (page, name) => { for (const id of ['summary', 'history']) { await page.locator(`[data-testid=${id}]`).evaluate((el) => el.scrollIntoView({ block: 'center' })); await page.waitForTimeout(200); await page.locator(`[data-testid=${id}]`).screenshot({ path: `screenshots/diary-charts-${name}-${id}-${stamp}.png` }); } };
const num = (s) => Number(String(s).replace(/\D/g, ''));

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  if (ONLY && ONLY !== engine) continue;
  const browser = await launcher.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: SHOTS ? 3 : 1 });
  const page = await ctx.newPage();
  const errors = [];
  if (HR) await page.addInitScript(() => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'hr' }, version: 3 })));
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(`${BASE}/#/nutrition`, { waitUntil: 'networkidle' });
    await unlock(page); await page.waitForTimeout(1000);
    await go(page, '/nutrition');
    // seed: goal 2,000; today -1 near (1,895), -2 over (2,600), -3 under (1,200, workout +150), today 500
    const days = await page.evaluate(async () => {
      const log = await import('/src/lib/log/index.ts');
      const { dayKeyOf, shiftDay } = await import('/src/features/nutrition/diary.ts');
      const today = dayKeyOf();
      const mk = (date, meal, kcal, p, c, f) => log.logService('foodLog').create({ date, meal, time: '12:00', name: `Test ${meal}`, grams: 100, kcal, source: 'custom', nutrients: { kcal, protein: p, carbs: c, fat: f, fibre: 5 } });
      const d1 = shiftDay(today, -1), d2 = shiftDay(today, -2), d3 = shiftDay(today, -3);
      await mk(d1, 'breakfast', 500, 30, 60, 15); await mk(d1, 'lunch', 800, 40, 100, 20); await mk(d1, 'dinner', 595, 30, 90, 10);
      await mk(d2, 'lunch', 1300, 60, 150, 50); await mk(d2, 'dinner', 1300, 70, 150, 50);
      await mk(d3, 'lunch', 1200, 70, 130, 45);
      await mk(today, 'breakfast', 500, 30, 60, 15);
      await log.logService('workouts').create({ date: d3, durationMin: 60, kind: 'strength', title: 'Lift', exercises: [], kcalBurned: 300 });
      return { today, d1, d2, d3 };
    });
    await page.waitForTimeout(800);
    await page.locator('[data-testid=cal-row]').tap(); await page.locator('[data-testid=cal-sheet]').waitFor();
    await page.locator('[data-testid=cal-input]').fill('2000'); await page.locator('[data-testid=cal-save]').tap(); await page.waitForTimeout(800);
    const hist = page.locator('[data-testid=history]');
    await hist.waitFor({ timeout: 8000 });
    const slots = page.locator('[data-testid=hist-day]');
    ok(await slots.count() === 7, `${engine}: 7 bars in the week`);
    ok(await page.locator('[data-testid=hist-day][data-logged]').count() === 4, `${engine}: 4 days have food, the rest are empty slots`);
    ok(await page.locator('[data-testid=hist-day]:not([data-logged]) .mbar__seg').count() === 0 && await page.locator('[data-testid=hist-day]:not([data-logged]) .mbar__track').evaluateAll((els) => els.every((e) => getComputedStyle(e).borderTopWidth === '0px')), `${engine}: empty days draw no bar, only their label`);
    const ticks = await page.locator('.hist__ytick').allInnerTexts();
    ok(ticks.length >= 3 && ticks[0] === '0' && ticks.every((x) => /^\d[\d,]*$/.test(x)), `${engine}: y axis has round kcal ticks (${ticks.join(' ')})`);
    ok((await page.locator('[data-testid=hist-goal-label]').innerText()) === 'Goal 2,000', `${engine}: the goal line is labelled (${await page.locator('[data-testid=hist-goal-label]').innerText()})`);
    ok(await page.locator('.hist__x').count() === 7 && /^[A-Za-z]{2} \d+$/.test((await page.locator('.hist__x').first().innerText()).trim()), `${engine}: x labels have weekday and date (${(await page.locator('.hist__x').first().innerText()).trim()})`);
    const px = await page.locator('.hist__plot').evaluate((e) => getComputedStyle(e).borderBottomWidth);
    ok(px === '2px', `${engine}: solid baseline in the outline thickness`);
    const bar = (d) => page.locator(`[data-testid=hist-day][data-date="${d.date ?? d}"]`);
    ok(await bar(days.d2).locator('.mbar__cap').count() === 1 && await bar(days.d2).getAttribute('data-over') !== null, `${engine}: the over day has the cap`);
    ok(await bar(days.d1).locator('.mbar__cap').count() === 0 && await bar(days.d3).locator('.mbar__cap').count() === 0, `${engine}: near and under days have no cap`);
    ok(await bar(days.d1).locator('.mbar__seg').count() === 3, `${engine}: a day is split in 3 (protein, carbs, fat)`);
    // proportions: day d1 macros 100 g P / 250 g C / 45 g F => 400 / 1000 / 405 kcal
    const hs = await bar(days.d1).locator('.mbar__seg').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    ok(Math.abs(hs[1] / hs[0] - 2.5) < 0.2 && Math.abs(hs[2] / hs[0] - 405 / 400) < 0.15, `${engine}: segment heights follow the kcal (${hs.map((h) => h.toFixed(1)).join(' / ')})`);
    // goal line at the day's own budget: d3 has the +150 workout
    const goalY = async (d) => bar(d).locator('.mbar__goal').evaluate((e) => e.getBoundingClientRect().top);
    const colBottom = async (d) => bar(d).locator('.hist__col').evaluate((e) => e.getBoundingClientRect().bottom);
    const gh = async (d) => (await colBottom(d)) - (await goalY(d));
    ok((await gh(days.d3)) > (await gh(days.d1)) + 2, `${engine}: the workout day's goal line sits higher (own budget)`);
    const avgText = await page.locator('[data-testid=hist-avg]').innerText();
    ok(/Avg 1,?\d{3} kcal/.test(avgText) && /1 of 4 days near goal/.test(avgText), `${engine}: averages line (${avgText.replace(/\n/g, ' | ')})`);
    // 7 -> 30 : card height and chart height do not change
    const h7 = (await hist.boundingBox()).height;
    await page.locator('[data-testid=hist-30]').tap(); await page.waitForTimeout(400);
    ok(await slots.count() === 30, `${engine}: 30 bars in the month`);
    ok(Math.abs((await hist.boundingBox()).height - h7) < 1, `${engine}: switching 7 / 30 does not change the card height`);
    await page.locator('[data-testid=hist-7]').tap(); await page.waitForTimeout(300);
    ok(Math.abs((await hist.boundingBox()).height - h7) < 1, `${engine}: and back`);
    if (SHOTS) { await mkdir('screenshots', { recursive: true }); await cards(page, `${engine}-phone-light`); }
    if (SHOTS) for (const [id, nm] of [['split-bar', 'split'], ['meal-split', 'meal'], ['hist-day', 'col'], ['hist-chart', 'chart']]) { const l = page.locator(`[data-testid=${id}]`).nth(id === 'hist-day' ? 4 : 0); await l.evaluate((el) => el.scrollIntoView({ block: 'center' })); await page.waitForTimeout(200); await l.screenshot({ path: `screenshots/diary-charts-zoom-${nm}-${engine}-${stamp}.png` }); }
    // tap a bar -> that day opens
    const tip = page.locator('[data-testid=hist-tip]'); const tipH = (await tip.boundingBox()).height; const chartH = (await hist.boundingBox()).height;
    await bar(days.d2).tap(); await page.waitForTimeout(400);
    ok(await bar(days.d2).getAttribute('aria-pressed') === 'true' && await tip.getAttribute('data-date') === days.d2 && /2,600 kcal/.test(await tip.innerText()) && /P 130 g/.test(await tip.innerText()), `${engine}: tapping a bar shows that day in the tooltip line (${(await tip.innerText()).replace(/\n/g, ' ')})`);
    ok(Math.abs((await tip.boundingBox()).height - tipH) < 1 && Math.abs((await hist.boundingBox()).height - chartH) < 1, `${engine}: the tooltip does not move anything`);
    ok(num(await page.locator('[data-testid=ring-toggle]').innerText()) !== 2600, `${engine}: a tap alone does not leave the day`);
    await page.locator('[data-testid=hist-open]').tap(); await page.waitForTimeout(600);
    const ringTxt = async () => (await page.locator('[data-testid=ring-toggle]').innerText()).trim();
    ok(num(await ringTxt()) === 2600, `${engine}: the summary shows that day (${await ringTxt()})`);
    ok(await page.locator('[data-testid=meal-split]').count() === 2, `${engine}: meal headers have a thin split bar (lunch, dinner)`);
    // ring toggle on the over day: eaten -> over by 600
    const sum = page.locator('[data-testid=summary]');
    const b0 = await sum.boundingBox(); const e0 = await page.locator('.summary__energy').boundingBox(); const bars0 = await page.locator('.summary__bars').boundingBox();
    ok(await page.locator('[data-testid=ring-toggle]').getAttribute('data-mode') === 'eaten' && (await page.locator('[data-testid=ring-caption]').innerText()).includes('2,000'), `${engine}: ring starts as eaten ("of 2,000 kcal")`);
    await page.locator('[data-testid=ring-toggle]').tap(); await page.waitForTimeout(300);
    ok(await page.locator('[data-testid=ring-toggle]').getAttribute('data-mode') === 'over' && num(await ringTxt()) === 600 && /over/.test(await page.locator('[data-testid=ring-caption]').innerText()), `${engine}: tap shows "over" by 600`);
    ok(/over by \d+ g|g left/.test(await page.locator('[data-testid=bar-protein]').innerText()), `${engine}: macro bars switch to grams left (${(await page.locator('[data-testid=bar-protein]').innerText()).replace(/\n/g, ' ')})`);
    const b1 = await sum.boundingBox(); const e1 = await page.locator('.summary__energy').boundingBox(); const bars1 = await page.locator('.summary__bars').boundingBox();
    ok(Math.abs(b1.height - b0.height) < 1 && Math.abs(e1.width - e0.width) < 1 && Math.abs(bars1.width - bars0.width) < 1 && Math.abs(bars1.x - bars0.x) < 1, `${engine}: no resize on tap (card ${b0.height}->${b1.height}, ring col ${e0.width}->${e1.width})`);
    await go(page, '/'); await go(page, '/nutrition');
    ok(await page.locator('[data-testid=ring-toggle]').getAttribute('data-mode') === 'left', `${engine}: the choice is remembered (still "left" after leaving the tab)`);
    // today: left
    await bar(days.today).tap(); await page.waitForTimeout(600);
    ok(await page.locator('[data-testid=ring-toggle]').getAttribute('data-mode') === 'left' && num(await ringTxt()) === 1500 && /left/.test(await page.locator('[data-testid=ring-caption]').innerText()), `${engine}: today shows "1,500 kcal left"`);
    if (SHOTS) await cards(page, `${engine}-phone-left`);
    await page.locator('[data-testid=ring-toggle]').tap(); await page.waitForTimeout(300);
    ok(await page.locator('[data-testid=ring-toggle]').getAttribute('data-mode') === 'eaten', `${engine}: another tap goes back to eaten`);
    // split bar in the summary
    ok(await page.locator('[data-testid=split-bar] .mbar__seg').count() === 3 && await page.locator('[data-testid=split-bar] .mbar__goal').count() === 1, `${engine}: summary split bar has P/C/F and a goal mark`);
    ok(await page.locator('[data-testid=split-bar][data-over]').count() === 0, `${engine}: not over today`);
    // Details
    await page.locator('[data-testid=hist-details]').tap(); await page.locator('[data-testid=hist-sheet]').waitFor();
    ok(await page.locator('[data-testid=hist-sheet] [data-testid=nutrient-fibre]').count() === 1, `${engine}: Details lists the nutrient averages`);
    if (SHOTS) await page.screenshot({ path: `screenshots/diary-charts-${engine}-phone-details-${stamp}.png` });
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    // shared number format in the calorie sheet
    await page.locator('[data-testid=cal-row]').tap(); await page.locator('[data-testid=cal-sheet]').waitFor();
    await page.locator('[data-testid=cal-plus]').tap(); await page.waitForTimeout(200);
    ok(/^2,050$/.test(await page.locator('[data-testid=cal-input]').inputValue()), `${engine}: the calorie sheet groups thousands (${await page.locator('[data-testid=cal-input]').inputValue()})`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    if (SHOTS) {
      await page.evaluate(() => { document.documentElement.dataset.theme = 'mono'; }); await page.waitForTimeout(500);
      await page.locator('[data-testid=hist-30]').tap(); await page.waitForTimeout(300);
      await cards(page, `${engine}-phone-mono30`);
      await page.locator('[data-testid=hist-7]').tap(); await page.waitForTimeout(300);
      await bar(days.d2).tap(); await page.locator('[data-testid=hist-open]').tap(); await page.waitForTimeout(500);
      await cards(page, `${engine}-phone-mono-over`);
      await page.locator('[data-testid=meals]').screenshot({ path: `screenshots/diary-charts-${engine}-phone-mono-meals-${stamp}.png` });
      await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
      await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(600);
      await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: `screenshots/diary-charts-${engine}-desktop-${stamp}.png` });
    }
    ok(errors.length === 0, `${engine}: no page errors ${errors.join('|')}`);
  } catch (e) { ok(false, `${engine}: ${e.message.split('\n')[0]}`); }
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
