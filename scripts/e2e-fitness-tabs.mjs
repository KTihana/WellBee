// Fitness pill tabs (Today | Plan | Routines | Progress | Body, photos live in Body) end to end on a fresh profile, Chromium and WebKit, headless:
// adds body photos and measurements, compares photos, checks each tab once and shoots them. [MONO=1] [DESKTOP=1] node scripts/e2e-fitness-tabs.mjs [baseUrl]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const th = process.env.MONO ? '?theme=mono' : '';
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };

const crc = (b) => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
/** A small gradient PNG (w x h) so photos look different. */
const png = (w, h, r, g, b) => {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 3 + 1)] = 0; for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = (r + x) % 256; raw[o + 1] = (g + y) % 256; raw[o + 2] = b; } }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
};

for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: process.env.DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 } })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  const t = (id) => page.locator(`[data-testid=${id}]`);
  const shot = (n) => page.screenshot({ path: path.join(OUT, `fittabs-${n}-${process.env.DESKTOP ? 'desktop-' : ''}${process.env.MONO ? 'mono-' : ''}${name}-${stamp}.png`), fullPage: !!process.env.DESKTOP });
  const go = async (tab, wait = 800) => { await page.evaluate((h) => { location.hash = h; }, `/fitness/${tab}`); await page.waitForTimeout(wait); };
  await page.goto(`${BASE}/${th}#/`, { waitUntil: 'networkidle' });
  if (await t('create-pin').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = t('setup-later');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(500);
  await page.goto(`${BASE}/${th}#/fitness`); await page.reload({ waitUntil: 'networkidle' });
  if (await t('unlock').isVisible().catch(() => false)) await enter();
  await t('fitness-page').waitFor({ timeout: 8000 }).catch(() => fail(`${name}: fitness-page`));
  if (!/#\/fitness\/today/.test(page.url())) fail(`${name}: #/fitness did not land on today (${page.url()})`);
  await page.locator('[data-testid=fit-routine-card], [data-testid=fit-rest]').first().waitFor({ timeout: 15000 }).catch(() => fail(`${name}: no workout or rest day on Today`));
  if (await page.locator('.subtabs a').count() !== 5) fail(`${name}: expected 5 pills`);
  if (await t('fit-new-top').count()) fail(`${name}: corner New routine button still there`);
  await shot('today');
  if (await t('fit-wk-bar').count()) fail(`${name}: the This week bars are gone from Today`);
  if (!/\d+ (of \d+ )?this week|\d+ (of \d+|done) /i.test((await t('fit-week-line').textContent()) ?? '')) fail(`${name}: Today needs the one-line "n of goal this week"`);
  if (await t('fit-week-line').evaluate((el) => el.getAttribute('href') ?? '') === '') fail(`${name}: the week line should link to Plan`);
  if (await t('fit-hero').count() && await t('fit-routine-card').count()) fail(`${name}: no-routine state next to routines`);

  if (await page.locator('.day-switcher').count()) fail(`${name}: Fitness Today must have no day switcher`);
  await go('plan', 1200);
  if (await t('fit-cell').count() !== 7) fail(`${name}: plan should show the week strip with seven days`);
  if (!(await t('fit-daycard').count())) fail(`${name}: plan should show the day card under the strip`);
  if (await t('fit-new').count() || await t('fit-month').count() || await t('fit-day-row').count()) fail(`${name}: plan has no New routine button, month grid or week list any more`);
  await shot('plan');
  await go('routines', 1200); if (await t('fit-new').count() !== 1) fail(`${name}: Routines needs the one in-flow New routine button`);
  if (await t('fit-routine-card').first().locator('[data-testid=atc-toggle]').count() !== 1) fail(`${name}: routine card needs the shared add-to-calendar toggle`);
  if (await t('fit-routine-schedule').filter({ hasText: /^Schedule$/ }).count()) fail(`${name}: old Schedule button still there`);
  if (await t('fit-recommended').count()) fail(`${name}: the Recommended row should be gone`);
  await shot('routines');
  await go('progress', 1200); await shot('progress');

  // builder: the shared toggle saves a new routine and schedules it; saving afterwards never makes a second copy
  await page.evaluate(() => { location.hash = '/fitness/routine/new'; }); await page.waitForTimeout(800);
  await t('fit-routine-name').fill('Toggle day'); await t('fit-add-basic').first().click();
  await t('fit-schedule').locator('[data-testid=atc-toggle]').click(); await page.waitForTimeout(900);
  if (await t('fit-schedule').getAttribute('data-on') !== 'yes') fail(`${name}: builder toggle did not add to the calendar`);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await page.addStyleTag({ content: '.toast-host { display: none !important; }' }); await shot('builder-atc');
  await t('fit-save').dispatchEvent('click'); await page.waitForTimeout(900);
  await go('routines', 1000);
  if (await page.locator('[data-testid=fit-routine-card][data-routine="Toggle day"]').count() !== 1) fail(`${name}: routine missing or duplicated after toggle + save`);
  // body: add today (weight + waist), then a second day by the More date
  await go('body');
  await t('body-add').click(); await t('body-in-weight').fill('62.4'); await t('body-in-waist').fill('70');
  await shot('body-sheet');
  await t('body-save').click(); await page.waitForTimeout(600);
  await t('body-add').click();
  if ((await t('body-in-weight').inputValue()) !== '62.4') fail(`${name}: weight not prefilled from last time`);
  await t('body-more').click(); await t('body-day').fill('2026-10-20'); await t('body-in-weight').fill('64'); await t('body-in-hips').fill('95'); await t('body-save').click(); await page.waitForTimeout(600);
  if (await t('body-weight').count() !== 1 || await t('body-waist').count() !== 1 || await t('body-hips').count() !== 1 || await t('body-arm').count()) fail(`${name}: measurement cards should exist only for entered values`);
  await shot('body');
  if (await t('body-waist').evaluate((el) => el.tagName) !== 'DIV') fail(`${name}: a single entry should not be tappable`);
  if (await t('body-waist').locator('svg').count()) fail(`${name}: single data point must show no sparkline`);
  if (await t('body-weight').locator('svg').count() !== 1) fail(`${name}: weight row needs a sparkline`);
  if (/Weekly average/.test((await t('body-weight').textContent()) ?? '')) fail(`${name}: average in a row`);
  await t('body-weight').click(); await t('body-chart-sheet').waitFor(); await page.waitForTimeout(400); await shot('body-chart');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);

  // photos: add three, open one, compare
  await page.evaluate(() => { location.hash = '/fitness/photos'; }); await page.waitForTimeout(900);
  if (!/fitness\/body/.test(page.url())) fail(`${name}: old #/fitness/photos did not redirect to Body (${page.url()})`);
  if (await t('fit-photo').count()) fail(`${name}: photos shown before any is added`);
  if (!(await t('fit-photo-card').count())) fail(`${name}: Body needs the Photos card with Add photo`);
  await shot('body-photos-empty');
  for (const [i, c] of [[40, 80, 120], [200, 90, 60], [30, 160, 90]].entries()) {
    await t('fit-photo-file').setInputFiles({ name: `p${i}.png`, mimeType: 'image/png', buffer: png(90, 120, ...c) });
    await page.waitForTimeout(900);
  }
  if (await t('fit-photo').count() !== 3) fail(`${name}: expected 3 photos, got ${await t('fit-photo').count()}`);
  await shot('photos');
  await t('fit-photo-compare').click(); await t('fit-compare').waitFor();
  await page.waitForTimeout(500); await shot('photos-compare');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await t('fit-photo').first().click(); await t('fit-photo-view').waitFor();
  await t('fit-photo-delete').click(); await page.waitForTimeout(600);
  if (await t('fit-photo').count() !== 2) fail(`${name}: delete did not remove the photo`);

  // old links still work
  await page.evaluate(() => { location.hash = '/fitness/routine/starter-leg'; }); await page.waitForTimeout(600);
  if (!/fitness\/plan/.test(page.url())) fail(`${name}: old edit link did not open Plan`);
  if (errs.length) fail(`${name} errors: ${errs.join(' | ')}`);
  console.log(name, failed ? 'FAILED' : 'ok');
  await browser.close();
}
process.exit(failed ? 1 : 0);
