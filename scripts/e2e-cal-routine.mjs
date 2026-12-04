// E2E: the routine sheet in the Calendar. A skincare item shows its steps for that date, a tick there is a tick in Skincare Today;
// a workout item shows its exercises. WebKit + Chromium, phone, headless.
// Usage: node scripts/e2e-cal-routine.mjs [baseUrl]   (dev server running)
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

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  { const n = new Date(); await page.clock.install({ time: new Date(n.getFullYear(), n.getMonth(), n.getDate(), 8, 0, 0) }); } // 08:00 today: Skincare Today shows the Morning routine whatever time the test runs
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(`${BASE}/#/calendar`, { waitUntil: 'networkidle' });
    await unlock(page); await page.waitForTimeout(800);
    const today = await page.evaluate(async () => {
      const log = await import('/src/lib/log/index.ts');
      const { putOnToday } = await import('/src/features/skincare/actions.ts');
      const { itemFromRoutine } = await import('/src/lib/routines.ts');
      const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      await log.logService('skinShelf').create({ name: 'Gentle cleanser', type: 'cleanser' });
      await log.logService('skinShelf').create({ name: 'Daily moisturiser', type: 'moisturiser' });
      await putOnToday(true);
      const r = (await log.logService('routines').create({ kind: 'workout', name: 'Leg day', steps: [{ id: 'e1', title: 'Squat', sets: 3, reps: 8 }, { id: 'e2', title: 'Lunge', sets: 3, reps: 10 }] })).record;
      await log.logService('calendarItems').create({ ...itemFromRoutine(r, day), time: '18:00' });
      return day;
    });
    await go(page, `/calendar?view=day&date=${today}`);
    // skincare: Morning opens its steps
    await page.locator('[data-testid=cal-occ]', { hasText: /Morning|Jutro/ }).first().locator('[data-testid=cal-open]').tap();
    await page.locator('[data-testid=cal-routine]').waitFor({ timeout: 6000 });
    const steps = page.locator('[data-testid=cal-routine-steps] [data-testid=cal-routine-step]');
    await steps.first().waitFor({ timeout: 6000 });
    ok((await steps.count()) >= 2, `${engine}: the Morning sheet lists its steps (${await steps.count()})`);
    ok((await page.locator('[data-testid=cal-routine-edit]').count()) === 1, `${engine}: "Edit this day" is there`);
    ok((await page.locator('[data-testid=cal-routine-open]').count()) === 1, `${engine}: "Open in Skincare" is there`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-skin.png` });
    const first = steps.first(); const id = await first.getAttribute('data-id');
    await first.tap(); await page.waitForTimeout(600);
    ok((await first.getAttribute('aria-checked')) === 'true', `${engine}: the step is ticked in the sheet`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    await go(page, '/skincare/today');
    const same = page.locator(`[data-testid=skin-step][data-id="${id}"]`).first();
    await same.waitFor({ timeout: 6000 });
    ok((await same.getAttribute('aria-checked')) === 'true', `${engine}: and it is ticked in Skincare Today`);
    // workout: the exercises show
    await go(page, `/calendar?view=day&date=${today}`);
    await page.locator('[data-testid=cal-occ]', { hasText: 'Leg day' }).locator('[data-testid=cal-open]').tap();
    await page.locator('[data-testid=cal-routine][data-kind=fitness]').waitFor({ timeout: 6000 });
    const names = await page.locator('[data-testid=cal-routine] .fit-ex__name').allInnerTexts();
    ok(names.some((n) => /Squat|Čučanj/.test(n)) && names.length === 2, `${engine}: the workout sheet lists its exercises (${names.join(', ')})`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}-${engine}-fit.png` });
  } catch (e) { ok(false, `${engine}: ${e.message.split('\n')[0]}`); }
  ok(errors.length === 0, `${engine}: no page errors ${errors.join(' ')}`);
  await browser.close();
}
console.log(fails ? `${fails} failed` : 'e2e cal-routine: all ok');
process.exit(fails ? 1 : 0);
