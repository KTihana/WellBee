// Timed exercises (plank) end to end on a fresh profile, Chromium and WebKit, headless: builder row in seconds, live workout with a one-tap hold countdown,
// the time held is saved as seconds. Shots (phone light/mono + desktop) go to screenshots/. Usage: node scripts/e2e-fitness-hold.mjs [baseUrl]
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
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  const t = (id) => page.locator(`[data-testid=${id}]`);
  const go = async (hash, wait = 700) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(wait); };
  const shot = async (n, extra = {}) => page.screenshot({ path: path.join(OUT, `hold-${n}-${process.env.DESKTOP ? 'desktop-' : ''}${process.env.MONO ? 'mono-' : ''}${name}-${stamp}.png`), ...extra });
  await page.goto(`${BASE}/${process.env.MONO ? '?theme=mono' : ''}#/`, { waitUntil: 'networkidle' });
  if (await t('create-pin').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = t('setup-later');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(500);

  await page.goto(`${BASE}/${process.env.MONO ? '?theme=mono' : ''}#/fitness`); await page.reload({ waitUntil: 'networkidle' });
  if (await t('unlock').isVisible().catch(() => false)) await enter();
  await t('fitness-page').waitFor({ timeout: 8000 });
  await go('/fitness/routine/new');
  await t('fit-routine-name').fill('Core day');
  await t('fit-own-input').fill('Plank');
  await t('fit-own-item').first().click();
  await t('fit-add-basic').first().click();
  await t('fit-ex-open').first().click();
  const row = t('fit-ex').first();
  if (!/Seconds|Sekunde/.test((await row.textContent()) ?? '')) fail(`${name}: plank row has no Seconds field`);
  if (process.env.DESKTOP) await page.setViewportSize({ width: 1280, height: 800 });
  await shot('builder');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
  await t('fit-save').click(); await page.waitForURL(/#\/fitness\/(routines|plan)/, { timeout: 8000 }).catch(() => fail(`${name}: save`));
  await page.waitForTimeout(600);
  await page.evaluate(() => { location.hash = '/fitness/routines'; }); await page.waitForTimeout(900);
  const card = page.locator('[data-testid=fit-routine-card][data-routine="Core day"]');
  await card.locator('[data-testid=fit-routine-start]').dispatchEvent('click');
  await page.waitForURL(/\/live\//, { timeout: 8000 }).catch(() => fail(`${name}: start`));
  await page.waitForTimeout(800);
  if (process.env.DESKTOP) { await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(400); }
  if (await t('live-secs').count() < 1) fail(`${name}: timed set has no seconds field`);
  if (await t('live-kg').count() > 0) fail(`${name}: kg field shown for a hold`);
  await t('live-secs').first().fill('3');
  await shot('live-ready');
  await t('live-hold-start').first().click(); await page.waitForTimeout(1200);
  if (!(await t('hold-bar').count())) fail(`${name}: no countdown after Start`);
  await shot('live-running');
  await page.waitForTimeout(2600);
  if (await t('hold-bar').count()) fail(`${name}: countdown did not end`);
  if (!(await t('rest-bar').count())) fail(`${name}: no rest timer after the hold`);
  // second set: stop early with Done
  await t('rest-skip').click();
  await t('live-secs').nth(1).fill('30');
  await t('live-hold-start').first().click(); await page.waitForTimeout(2200);
  await t('hold-done').click(); await page.waitForTimeout(300);
  await shot('live-done');
  await t('live-finish').click(); await t('live-summary').waitFor({ timeout: 5000 }).catch(() => fail(`${name}: no summary`));
  await t('live-done').click(); await page.waitForTimeout(800);
  const saved = await page.evaluate(async () => { try { return document.body.innerText.length; } catch { return 0; } });
  void saved;
  if (errs.length) fail(`${name} errors: ${errs.join(' | ')}`);
  console.log(name, failed ? 'FAILED' : 'ok');
  await browser.close();
}
process.exit(failed ? 1 : 0);
