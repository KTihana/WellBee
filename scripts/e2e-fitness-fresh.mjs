// Fitness end to end on a FRESH profile (real PIN/setup flow), Chromium and WebKit, phone size, headless:
//   first open makes the ready routines with no questions; Overview / Routines / Progress tabs; the builder saves a routine and Schedule puts it on the Calendar;
//   Start runs a live workout (tick sets, rest timer, finish); a finished walk counts in This week; Progress shows the strength chart after a workout with weights.
// Fails on page errors, NotFoundError, a missing card or a wrong number. Usage: node scripts/e2e-fitness-fresh.mjs [baseUrl]   (dev server must be running)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };

for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && /NotFoundError|createRoot/.test(m.text())) errs.push(m.text()); });
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  const t = (id) => page.locator(`[data-testid=${id}]`);
  const go = async (hash, wait = 700) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(wait); };
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  if (await t('create-pin').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = t('setup-later');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(500);

  // direct #/fitness, and the tab bar route
  await page.goto(`${BASE}/#/fitness`); await page.reload({ waitUntil: 'networkidle' });
  if (await t('unlock').isVisible().catch(() => false)) await enter();
  await t('fitness-page').waitFor({ timeout: 8000 }).catch(() => fail(`${name}: fitness-page missing`));
  if (!/#\/fitness\/today/.test(page.url())) fail(`${name}: #/fitness did not go to today (${page.url()})`);
  await page.locator('[data-testid=fit-routine-card], [data-testid=fit-rest]').first().waitFor({ timeout: 15000 }).catch(() => fail(`${name}: no ready routine on first open`));
  if (await page.getByText(/questionnaire|Show my plan|Use the usual|Zone 2/i).count()) fail(`${name}: old questionnaire or Zone 2 copy still shown`);
  await page.goto(`${BASE}/#/`); await page.waitForTimeout(600);
  await page.locator('nav a[href*="fitness"]:visible').first().click();
  await t('fitness-page').waitFor({ timeout: 8000 }).catch(() => fail(`${name}: tab route missing`));
  await page.screenshot({ path: path.join(OUT, `fitness-e2e-overview-${name}-${stamp}.png`), fullPage: true });

  // tabs
  await go('/fitness/routines');
  if (await t('fit-routine-card').count() < 3) fail(`${name}: routines tab has no cards`);
  await go('/fitness/progress');
  for (const id of ['fit-strength', 'fit-records']) if (!(await t(id).count())) fail(`${name}: progress card ${id} missing`);
  if (await t('cardio-card').count()) fail(`${name}: Easy cardio card should be gone`);

  // builder: name, two exercises, Save, then Schedule on the new routine
  await go('/fitness/routine/new');
  await t('fit-routine-name').fill('E2E day');
  await t('fit-add-basic').first().click(); await t('fit-add-basic').first().click();
  if (await t('fit-ex').count() !== 2) fail(`${name}: builder should have 2 exercises`);
  await t('fit-ex-open').first().click();
  await t('fit-sets').first().fill('4');
  await t('fit-save').click(); await page.waitForURL(/#\/fitness\/(routines|plan)/, { timeout: 8000 }).catch(() => fail(`${name}: Save routine did not return to Routines`));
  await go('/fitness/routines'); await page.waitForTimeout(600);
  const card = page.locator('[data-testid=fit-routine-card][data-routine="E2E day"]');
  if (!(await card.count())) fail(`${name}: saved routine missing`);
  await card.locator('[data-testid=fit-routine-schedule] [data-testid=atc-toggle]').dispatchEvent('click'); // the toast and the tab bar float over the bottom of the page
   await page.waitForTimeout(400);
  await page.waitForTimeout(800);
  if ((await card.locator('[data-testid=fit-routine-schedule]').first().getAttribute('data-on').catch(() => null)) !== 'yes') fail(`${name}: Schedule did not put the routine on the Calendar`);

  // live workout from the hero: tick sets, rest timer, finish
  await go('/fitness/routines');
  await t('fit-routine-start').first().click(); await page.waitForURL(/\/live\//, { timeout: 8000 }).catch(() => fail(`${name}: Start did not open the live workout`));
  await page.waitForTimeout(700);
  await page.locator('[data-testid=live-kg]').first().fill('40');
  await page.locator('[data-testid=live-tick]').first().click(); await page.waitForTimeout(300);
  if (!(await t('rest-bar').count())) fail(`${name}: no rest timer after ticking a set`);
  await t('rest-skip').click();
  await page.screenshot({ path: path.join(OUT, `fitness-e2e-live-${name}-${stamp}.png`) });
  await t('live-finish').click(); await t('live-summary').waitFor({ timeout: 5000 }).catch(() => fail(`${name}: no finish summary`));
  await t('live-done').click(); await page.waitForTimeout(800);

  // a finished walk is saved as a workout: it shows in This week and Recent workouts
  await go('/fitness/routines');
  await page.locator('[data-testid=fit-routine-card][data-routine*="alk"]').locator('[data-testid=fit-routine-start]').dispatchEvent('click');
  await page.waitForURL(/\/live\//, { timeout: 8000 }).catch(() => fail(`${name}: walk did not start`));
  await t('live-next').click(); await t('live-summary').waitFor({ timeout: 5000 }).catch(() => fail(`${name}: walk summary missing`));
  await t('live-done').click(); await page.waitForTimeout(800);
  await go('/fitness/progress', 1000);
  if (!/Easy walk|walk/i.test((await t('fit-recent').textContent().catch(() => '')) ?? '')) fail(`${name}: the finished walk is missing from Recent workouts`);
  await go('/fitness/today', 1000);
  if (!/[1-9]/.test((await t('fit-week-line').textContent()) ?? '')) fail(`${name}: This week minutes did not count the workouts`);
  if (!(await t('steps-card').count())) fail(`${name}: steps card missing on Today`);
  await go('/fitness/progress', 1000);
  if (!(await t('fit-best').count())) fail(`${name}: strength header missing after a workout with weights`);
  await page.screenshot({ path: path.join(OUT, `fitness-e2e-progress-${name}-${stamp}.png`), fullPage: true });
  await go('/fitness/today', 800);

  if (errs.length) fail(`${name} errors: ${errs.join(' | ')}`);
  console.log(name, failed ? 'FAILED' : 'ok');
  await browser.close();
}
process.exit(failed ? 1 : 0);
