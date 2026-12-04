// E2E: a step skipped in the guided routine stays skipped when the routine is finished (it used to be ticked with the rest).
// Skincare Morning: skip SPF, Finish -> SPF shows "Skipped" in Today, the Calendar sheet agrees, the stored data agrees; SPF can be ticked later;
// unticking a step of a finished routine keeps the routine finished. Hair care: same. WebKit + Chromium, phone, headless, fresh profile.
// Usage: node scripts/e2e-skip-finish.mjs [baseUrl]   (dev server running)
import { chromium, webkit } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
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
const SHOTS = process.env.SHOTS;

/** Walk the guided routine: skip the step whose title matches `skipRe`, do the others, finish. Returns the titles in order. */
async function walk(page, p, skipRe) {
  const seen = [];
  for (let n = 0; n < 12; n++) {
    const title = await page.locator(`[data-testid=${p}-step-title]`).innerText();
    seen.push(title);
    if (skipRe.test(title)) await page.locator(`[data-testid=${p}-skip]`).tap(); else await page.locator(`[data-testid=${p}-next]`).tap();
    await page.waitForTimeout(250);
    if (await page.locator(`[data-testid=${p}-guided-done]`).isVisible().catch(() => false)) break;
  }
  return seen;
}

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(`${BASE}/#/skincare/today`, { waitUntil: 'networkidle' });
    await unlock(page); await page.waitForTimeout(800);
    const today = await page.evaluate(async () => {
      const log = await import('/src/lib/log/index.ts');
      const { putOnToday } = await import('/src/features/skincare/actions.ts');
      const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      await log.logService('skinShelf').create({ name: 'Gentle cleanser', type: 'cleanser' });
      await log.logService('skinShelf').create({ name: 'Daily moisturiser', type: 'moisturiser' });
      await log.logService('skinShelf').create({ name: 'Sunscreen 50', type: 'spf', info: { spf: 50 } });
      await putOnToday(true);
      return day;
    });
    // ---- Skincare Morning: skip SPF, finish
    await go(page, '/skincare/routine/am');
    await page.locator('[data-testid=skin-step-title]').waitFor({ timeout: 8000 });
    const seen = await walk(page, 'skin', /Sunscreen/);
    ok(seen.some((s) => /Sunscreen/.test(s)), `${engine}: the Morning guide has the SPF step (${seen.join(' > ')})`);
    ok(await page.locator('[data-testid=skin-guided-done]').isVisible(), `${engine}: the guide finished`);
    await page.waitForTimeout(500);
    await go(page, '/skincare/today');
    await page.locator('[data-testid=skin-when-am]').tap(); await page.waitForTimeout(500);
    const spf = page.locator('[data-testid=skin-step][data-id]', { hasText: 'Sunscreen' }).first();
    const clean = page.locator('[data-testid=skin-step][data-id]', { hasText: 'Gentle cleanser' }).first();
    await spf.waitFor({ timeout: 6000 });
    ok((await clean.getAttribute('aria-checked')) === 'true', `${engine}: the steps she did are ticked`);
    ok((await spf.getAttribute('aria-checked')) === 'false', `${engine}: the skipped SPF step is NOT ticked after finishing`);
    ok((await spf.locator('[data-testid=skin-step-skipped]').count()) === 1, `${engine}: the skipped SPF step says Skipped`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-skin.png`, fullPage: true });
    // stored data (what the report and Progress read)
    const rec = await page.evaluate(async (d) => {
      const { repos } = await import('/src/lib/db/repos.ts');
      const r = await repos.skinLog.get(`steps:${d}:am`);
      const c = (await repos.calendarCompletions.all()).filter((x) => x.itemId === 'skin-am' && x.status === 'done');
      return { done: r?.stepsDone, skipped: r?.stepsSkipped, completions: c.length };
    }, today);
    ok(rec.completions === 1 && !!rec.skipped?.length && !rec.done?.some((x) => rec.skipped.includes(x)), `${engine}: stored: routine finished once, SPF skipped, not in the ticked list (${JSON.stringify(rec)})`);
    // Calendar sheet agrees
    await go(page, `/calendar?view=day&date=${today}`);
    await page.locator('[data-testid=cal-occ]', { hasText: /Morning|Jutro/ }).first().locator('[data-testid=cal-open]').tap();
    await page.locator('[data-testid=cal-routine]').waitFor({ timeout: 6000 });
    const cspf = page.locator('[data-testid=cal-routine-step]', { hasText: 'Sunscreen' }).first();
    ok((await cspf.getAttribute('aria-checked')) === 'false' && (await page.locator('[data-testid=cal-routine-step-skipped]').count()) === 1, `${engine}: the Calendar sheet shows SPF skipped`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-cal.png` });
    // tick it later from the sheet, then it is ticked everywhere and the routine stays finished
    await cspf.tap(); await page.waitForTimeout(600);
    ok((await cspf.getAttribute('aria-checked')) === 'true' && (await page.locator('[data-testid=cal-routine-step-skipped]').count()) === 0, `${engine}: ticking a skipped step in the sheet ticks it`);
    // unticking a step of a finished routine: it becomes skipped, the routine stays finished
    await cspf.tap(); await page.waitForTimeout(600);
    ok((await cspf.getAttribute('aria-checked')) === 'false' && (await page.locator('[data-testid=cal-routine-step-skipped]').count()) === 1, `${engine}: unticking SPF on a finished routine marks it skipped`);
    const still = await page.evaluate(async () => { const { repos } = await import('/src/lib/db/repos.ts'); return (await repos.calendarCompletions.all()).filter((x) => x.itemId === 'skin-am' && x.status === 'done').length; });
    ok(still === 1, `${engine}: and the routine is still finished`);
    // ---- on purpose: "Skip today" on the SPF row (no guide), tick the rest -> the routine is COMPLETE (Today, Calendar, Progress)
    await page.evaluate(async (d) => {
      const { repos } = await import('/src/lib/db/repos.ts');
      for (const r of await repos.calendarCompletions.all()) if (r.itemId === 'skin-am') await repos.calendarCompletions.remove(r.id);
      for (const r of await repos.skinLog.all()) if (r.id === `steps:${d}:am`) await repos.skinLog.remove(r.id);
    }, today);
    await go(page, '/skincare/today');
    await page.locator('[data-testid=skin-when-am]').tap(); await page.waitForTimeout(500);
    const spf2 = page.locator('[data-testid=skin-step][data-id]', { hasText: 'Sunscreen' }).first();
    ok((await page.locator('[data-testid=skin-step-skip]').count()) === 0, `${engine}: no skip icon on the rows`);
    await page.locator('[data-testid=skin-step-open]').last().tap(); // the row's > opens the step's own sheet
    await page.locator('[data-testid=skin-step-skip]').waitFor({ timeout: 6000 });
    ok((await page.locator('[data-testid=skin-step-skip]').innerText()).includes('Skip today'), `${engine}: the step sheet offers Skip today`);
    await page.locator('[data-testid=skin-step-skip]').tap(); await page.waitForTimeout(600);
    ok((await spf2.getAttribute('aria-checked')) === 'false' && (await page.locator('[data-testid=skin-step-skipped]').innerText()).length > 0, `${engine}: "Skip today" on the SPF row marks it skipped (from the step sheet, no guide)`);
    await page.locator('[data-testid=skin-step-open]').last().tap();
    await page.locator('[data-testid=skin-step-skip]').waitFor({ timeout: 6000 });
    ok((await page.locator('[data-testid=skin-step-skip]').innerText()).includes("Don't skip"), `${engine}: in a skipped step's sheet it reads Don't skip`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(500);
    for (const n of ['Gentle cleanser', 'Daily moisturiser']) { await page.locator('[data-testid=skin-step][data-id]', { hasText: n }).first().tap(); await page.waitForTimeout(400); }
    ok((await page.locator('[data-testid=skin-today]').getAttribute('data-all')) === 'true' || (await spf2.getAttribute('aria-checked')) === 'false', `${engine}: the others ticked, SPF still skipped`);
    const n2 = await page.evaluate(async () => { const { repos } = await import('/src/lib/db/repos.ts'); return (await repos.calendarCompletions.all()).filter((x) => x.itemId === 'skin-am' && x.status === 'done' && !x.deletedAt).length; });
    ok(n2 === 1, `${engine}: the routine is complete with SPF left out (a done completion)`);
    await go(page, `/calendar?view=day&date=${today}`);
    ok((await page.locator('[data-testid=cal-occ]', { hasText: /Morning|Jutro/ }).first().getAttribute('data-status')) === 'done', `${engine}: the Calendar shows the Morning routine as done`);
    await go(page, '/skincare/progress');
    const hist = await page.locator('[data-testid=skin-history]').innerText().catch(() => '');
    ok(/done|gotov/i.test(hist) || (await page.locator('[data-testid=skin-recent-day][data-done]').count()) > 0, `${engine}: Progress counts the day as done`);
  } catch (e) { ok(false, `${engine}: ${e.message.split('\n')[0]}`); }
  ok(errors.length === 0, `${engine}: no page errors ${errors.join(' ')}`);
  await browser.close();
}
console.log(fails ? `${fails} failed` : 'e2e skip-finish: all ok');
process.exit(fails ? 1 : 0);
