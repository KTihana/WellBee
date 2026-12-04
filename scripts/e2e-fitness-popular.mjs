// Routine builder quick picks (Quick starts + popular exercise groups), fresh profile, Chromium and WebKit, headless.
// Usage: [MONO=1] [DESKTOP=1] node scripts/e2e-fitness-popular.mjs [baseUrl]   (shots in screenshots/)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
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

for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: process.env.DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 } })).newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  const t = (id) => page.locator(`[data-testid=${id}]`);
  const shot = (n) => page.screenshot({ path: path.join(OUT, `popular-${n}-${process.env.DESKTOP ? 'desktop-' : ''}${process.env.MONO ? 'mono-' : ''}${name}-${stamp}.png`), fullPage: true });
  await page.goto(`${BASE}/${th}#/`, { waitUntil: 'networkidle' });
  if (await t('create-pin').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = t('setup-later');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(500);
  await page.goto(`${BASE}/${th}#/fitness`); await page.reload({ waitUntil: 'networkidle' });
  if (await t('unlock').isVisible().catch(() => false)) await enter();
  await t('fitness-page').waitFor({ timeout: 8000 });
  await page.evaluate(() => { location.hash = '/fitness/routine/new'; }); await page.waitForTimeout(800);
  await shot('empty');
  const before = await t('fit-ex').count();
  await t('fit-add-starter').filter({ hasText: /Full body|Cijelo/ }).click();
  const n = await t('fit-ex').count();
  if (n < 5) fail(`${name}: Full body starter added ${n - before} rows`);
  if (!/Full body|Cijelo/.test(await t('fit-routine-name').inputValue())) fail(`${name}: routine not named after the starter`);
  const c = await t('fit-add-basic').count();
  if (c < 3) fail(`${name}: suggestions show ${c} chips`);
  await t('fit-add-basic').first().click();
  if (await t('fit-ex').count() !== n + 1) fail(`${name}: chip did not add one row`);
  await shot('filled');
  await t('fit-save').click(); await page.waitForURL(/#\/fitness(\/routines)?/, { timeout: 8000 }).catch(() => fail(`${name}: save`));
  if (errs.length) fail(`${name} errors: ${errs.join(' | ')}`);
  console.log(name, failed ? 'FAILED' : 'ok');
  await browser.close();
}
process.exit(failed ? 1 : 0);
