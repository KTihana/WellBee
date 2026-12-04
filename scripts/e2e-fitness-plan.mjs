// Fitness > Plan (week strip + day card): select a day, Start from the day card, Move (the strip follows), Skip / Don't skip, rest day "+ Plan a workout", past-day ticks,
// the weekly goal stepper, and no layout shift when switching days. Chromium + WebKit, headless, a fresh profile each. Usage: [DESKTOP=1] node scripts/e2e-fitness-plan.mjs [baseUrl]
// Seeds through the tab itself on Mon 9 Nov 2026 (scripts/shots/fit-plan-seed.mjs), then reopens on Fri 13 Nov 2026.
import { chromium, webkit } from 'playwright';
import { openPlan, seedPlan } from './shots/fit-plan-seed.mjs';
const BASE = process.argv[2] ?? 'http://localhost:3000';
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };
const THU = '2026-11-12', FRI = '2026-11-13', SAT = '2026-11-14', MON = '2026-11-09', TUE = '2026-11-10', WED = '2026-11-11';
for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: process.env.DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 } });
  const errs = [];
  const open = (time) => openPlan(ctx, BASE, time, 'light', (m) => errs.push(m));
  let page = await open('2026-11-09T10:00:00');
  await seedPlan(page);
  await page.close();
  page = await open('2026-11-13T10:00:00');
  const t = (id) => page.locator(`[data-testid=${id}]`);
  const cell = (d) => t('fit-cell').and(page.locator(`[data-day="${d}"]`));
  const mark = (d) => cell(d).getAttribute('data-mark');
  const box = (id) => t(id).boundingBox();

  // strip: 7 days, opens on today (Fri), today underlined and selected, no old week list / month / New routine button
  if (await t('fit-cell').count() !== 7) fail(`${name}: strip needs 7 day cells`);
  if (await cell(FRI).getAttribute('aria-pressed') !== 'true') fail(`${name}: should open on today`);
  if (!(await cell(FRI).getAttribute('class')).includes('cal-cell--today')) fail(`${name}: today not underlined`);
  if ((await t('fit-switch-label').textContent()).trim() !== '9 Nov – 15 Nov' && !/9.*15/.test(await t('fit-switch-label').textContent())) fail(`${name}: week label wrong`);
  for (const gone of ['fit-day-row', 'fit-month', 'fit-new']) if (await t(gone).count()) fail(`${name}: ${gone} should be gone from Plan`);
  if (await page.locator('.fit-newbtn').count()) fail(`${name}: no New routine button on Plan`);
  // marks: Mon/Wed/Thu planned (past, nothing ticked), Tue rest, Fri planned, Sat rest (its walk was moved to Thu)
  const marks = [await mark(MON), await mark(TUE), await mark(WED), await mark(THU), await mark(FRI), await mark(SAT)];
  if (marks.join() !== 'planned,rest,planned,planned,planned,rest') fail(`${name}: marks ${marks}`);
  if (await t('fit-entry').count() !== 1 || await t('fit-entry-start').count() !== 1) fail(`${name}: today (planned) shows one workout with Start`);
  if (!(await t('fit-preview').textContent()).includes('×')) fail(`${name}: preview line should list exercises with sets x reps`);

  // no layout shift: the strip stays put while switching days, and a rest day has the height of a one-workout day
  const stripBox = await box('fit-strip'), cardTop = (await box('fit-daycard')).y;
  const oneH = (await box('fit-daycard')).height;
  const days = [MON, TUE, WED, THU, FRI, SAT];
  for (const d of days) {
    await cell(d).click(); await page.waitForTimeout(150);
    const sb = await box('fit-strip'), cb = await box('fit-daycard');
    if (JSON.stringify(sb) !== JSON.stringify(stripBox)) fail(`${name}: strip moved when selecting ${d}`);
    if (Math.abs(cb.y - cardTop) > 0.5) fail(`${name}: day card top moved when selecting ${d}`);
  }
  await cell(SAT).click(); await page.waitForTimeout(200);
  const restH = (await box('fit-daycard')).height;
  if (Math.abs(restH - oneH) > 4) fail(`${name}: rest day card ${restH}px vs one-workout card ${oneH}px (jump)`);
  if (await cell(SAT).getAttribute('aria-pressed') !== 'true') fail(`${name}: tapping a day should select it`);
  if (!(await t('fit-restday').count()) || !(await t('fit-plan-add').count())) fail(`${name}: a rest day shows "+ Plan a workout"`);

  // Thu holds two workouts, stacked in one card
  await cell(THU).click(); await page.waitForTimeout(300);
  if (await t('fit-entry').count() !== 2) fail(`${name}: Thu should stack two workouts`);
  // past day: ticking afterwards works and the mark turns to done
  const ticks = t('fit-ex-tick');
  if (await ticks.count() < 2) fail(`${name}: a past day lists its exercises with ticks`);
  const first = t('fit-entry').first();
  for (let i = await first.locator('[data-testid=fit-ex-tick]').count(); i > 0; i--) { await first.locator('[data-testid=fit-ex-tick]').nth(i - 1).evaluate((el) => el.click()); await page.waitForTimeout(450); }
  const second = t('fit-entry').nth(1);
  if (await mark(THU) !== 'planned') fail(`${name}: Thu stays planned while the second workout is not done (${await mark(THU)})`);
  for (let i = await second.locator('[data-testid=fit-ex-tick]').count(); i > 0; i--) { await second.locator('[data-testid=fit-ex-tick]').nth(i - 1).evaluate((el) => el.click()); await page.waitForTimeout(450); }
  if (await mark(THU) !== 'done') fail(`${name}: Thu should be done once everything is ticked (${await mark(THU)})`);
  // a past planned day can be skipped: Skipped shows and Don't skip brings it back
  await cell(MON).click(); await page.waitForTimeout(300);
  await t('fit-entry-skip').click(); await page.waitForTimeout(1000);
  if (await mark(MON) !== 'skipped' || !(await t('fit-entry-skipped').count())) fail(`${name}: skipped past day should say Skipped`);
  await t('fit-unskip').click(); await page.waitForTimeout(1000);
  if (await mark(MON) !== 'planned') fail(`${name}: Don't skip should bring it back (${await mark(MON)})`);

  // Start from today's day card goes to the live workout
  await cell(FRI).click(); await page.waitForTimeout(300);
  await t('fit-entry-start').click(); await page.waitForURL(/\/live\//, { timeout: 10000 }).catch(() => fail(`${name}: Start did not open the live workout`));
  await page.evaluate(() => { location.hash = '/fitness/plan'; }); await t('fit-strip').waitFor({ timeout: 15000 }); await page.waitForTimeout(800);

  // Move Friday's workout to Saturday: the strip updates (Fri rest, Sat planned) and Saturday is selected
  await cell(FRI).click(); await page.waitForTimeout(300);
  await t('fit-entry-move').click(); await page.waitForTimeout(400);
  await t('fit-move-to').filter({ hasText: /14/ }).first().click(); await page.waitForTimeout(1500);
  if (await mark(FRI) !== 'rest' || await mark(SAT) !== 'planned') fail(`${name}: after Move Fri=${await mark(FRI)} Sat=${await mark(SAT)}`);
  if (await cell(SAT).getAttribute('aria-pressed') !== 'true' || !(await t('fit-entry').count())) fail(`${name}: Move should follow the workout to Saturday`);
  // Skip on a future day, then Don't skip
  await t('fit-entry-skip').click(); await page.waitForTimeout(1000);
  if (await mark(SAT) !== 'skipped') fail(`${name}: Skip on Saturday -> ${await mark(SAT)}`);
  await t('fit-unskip').click(); await page.waitForTimeout(1000);
  if (await mark(SAT) !== 'planned') fail(`${name}: Don't skip on Saturday -> ${await mark(SAT)}`);
  // Plan a workout on the now-empty Friday (this day only)
  await cell(FRI).click(); await page.waitForTimeout(300);
  await t('fit-plan-add').click(); await page.waitForTimeout(500);
  await t('fit-plan-pick').first().click(); await page.waitForTimeout(1500);
  if (await mark(FRI) !== 'planned' || !(await t('fit-entry-start').count())) fail(`${name}: Plan a workout on Friday -> ${await mark(FRI)}`);

  // week switch keeps the weekday selected and the label changes; nothing in the strip moves
  const before = await t('fit-switch-label').textContent();
  await t('fit-next').click(); await page.waitForTimeout(500);
  if ((await t('fit-switch-label').textContent()) === before) fail(`${name}: next week did not change the label`);
  if (await t('fit-cell').and(page.locator('[aria-pressed=true]')).count() !== 1) fail(`${name}: one selected day after switching week`);
  await t('fit-prev').click(); await page.waitForTimeout(400);

  // weekly goal: stepper changes the value, nothing else
  const g0 = await t('goal-val').textContent();
  await t('goal-plus').click(); await page.waitForTimeout(700);
  if ((await t('goal-val').textContent()) === g0) fail(`${name}: goal + did not change`);
  await t('goal-minus').click(); await page.waitForTimeout(700);
  if ((await t('goal-val').textContent()) !== g0) fail(`${name}: goal - did not return to ${g0}`);
  if (!/\d+ of \d+/.test(await t('fit-week-line').textContent())) fail(`${name}: This week line should read "n of goal"`);
  // goal 0 reads as one line, never "2 times" next to "No goal"
  while (/\d/.test(await t('goal-val').textContent())) { await t('goal-minus').click(); await page.waitForTimeout(400); }
  if (!/done · no weekly goal/.test(await t('fit-week-line').textContent())) fail(`${name}: no goal should read "n done · no weekly goal" (got ${await t('fit-week-line').textContent()})`);
  await t('goal-plus').click(); await page.waitForTimeout(500);

  // routines tab: still has New routine; Today still works
  await page.evaluate(() => { location.hash = '/fitness/routines'; }); await page.waitForTimeout(1200);
  if (await t('fit-new').count() !== 1) fail(`${name}: New routine lives in Routines`);
  await page.evaluate(() => { location.hash = '/fitness/today'; }); await page.waitForTimeout(1000);
  if (!(await t('fit-rest').count()) && !(await t('fit-routine-card').count())) fail(`${name}: Today shows neither a workout nor a rest day`);
  if (errs.length) fail(`${name} errors: ${errs.join(' | ')}`);
  console.log(name, failed ? 'FAILED' : 'ok');
  await browser.close();
}
process.exit(failed ? 1 : 0);
