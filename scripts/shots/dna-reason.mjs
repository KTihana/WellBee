// The shared DNA reason block (DnaReason) inside every Why? with the synthetic demo DNA; opens each "Why?" and shoots. HEADLESS.
// Usage: node scripts/shots/dna-reason.mjs [phone|desktop] [light|mono] [chromium|webkit] [en|hr]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [form = 'phone', theme = 'light', eng = 'chromium', lang = 'en'] = process.argv.slice(2);
const phone = form === 'phone';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const PIN = '246810';
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const page = await (await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2 })).newPage();
await page.addInitScript((l) => { try { localStorage.setItem('wellbee-dna-demo', '1'); localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })); } catch { /* ignore */ } }, lang);
const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const unlock = async () => { if (await page.locator('.lock').isVisible().catch(() => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); } };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = tid('setup-later'); if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
const go = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(1500); await unlock(); await page.waitForTimeout(1500); await unlock(); await page.waitForTimeout(500); };
// seed what makes the remaining Why? blocks appear: irregular + heavy-ish periods (cycle flags / phase tips) and lab results with DNA watch values
await page.evaluate(async () => {
  const { logService } = await import('/src/lib/log/index.ts');
  const { addDays } = await import('/src/lib/recurrence.ts');
  const { dayKey } = await import('/src/features/water/water.ts');
  const today = dayKey(); let off = 14; const starts = [off];
  for (const g of [21, 40, 24, 45]) { off += g; starts.push(off); }
  for (const o of starts) { const start = addDays(today, -o); await logService('periods').create({ start, end: addDays(start, 8) }); }
  for (const [analyte, value, unit, refLow, refHigh] of [['ferritin', 18, 'µg/L', 12, 150], ['vitamin_d', 40, 'nmol/L', 50, 125], ['b12', 300, 'pmol/L', 148, 664], ['tsh', 2, 'mIU/L', 0.4, 4], ['glucose', 5, 'mmol/L', 3.9, 5.5], ['crp', 2, 'mg/L', undefined, 10], ['ldl', 3, 'mmol/L', undefined, 3.4]])
    await logService('labs').create({ date: today, results: [{ analyte, value, unit, refLow, refHigh, flag: 'normal' }], attachmentPhotoIds: [] });
});
await page.waitForTimeout(800);
const SCREENS = [['nutrition', '#/nutrition/diary?dnaDemo=1'], ['supplements', '#/nutrition/supplements?dnaDemo=1'], ['cycle', '#/cycle?dnaDemo=1'], ['fitness', '#/fitness?dnaDemo=1'],
  ['labs', '#/health/labs?dnaDemo=1'], ['sleep', '#/sleep?dnaDemo=1'], ['skin', '#/skincare/today?dnaDemo=1'], ['today', '#/?dnaDemo=1']];
for (const [name, hash] of SCREENS) {
  await go(hash);
  // open every Why? that is closed (top-down, re-query because the page shifts)
  for (let i = 0; i < 12; i++) {
    const b = page.locator('button.sheet__more[aria-expanded=false], button[aria-expanded=false]').filter({ hasText: /^(Why[^?]*\?|Zašto[^?]*\?)$/ });
    if (!(await b.count())) break;
    await b.first().click().catch(() => {});
    await page.waitForTimeout(150);
  }
  if (name === 'sleep') for (const r of ['caffeine', 'lastMeal', 'lightsOut']) { await tid(`win-${r}`).click().catch(() => {}); await page.waitForTimeout(250); await tid(`win-${r}`).scrollIntoViewIfNeeded().catch(() => {}); }
  if (name === 'supplements') { await tid('supp-recommended').click().catch(() => {}); await page.waitForTimeout(200); await tid('supp-dna-why-toggle').click().catch(() => {}); }
  if (name === 'cycle') { for (const k of ['irregular', 'missed', 'heavy', 'pain']) await tid(`flag-why-${k}`).click().catch(() => {}); await tid('tip-row-food').click().catch(() => {}); await tid('tip-why-food').click().catch(() => {}); }
  if (name === 'labs') { for (let i = 0; i < 4; i++) { await tid('lab-why').nth(i).click({ timeout: 4000 }).catch((e) => console.log('labs click', String(e).slice(0, 160))); await page.waitForTimeout(300); } }
  await page.waitForTimeout(300);
  const n = await tid('dna-reason').count();
  const over = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  console.log(name, 'reason blocks:', n, over ? 'HORIZONTAL OVERFLOW' : '');
  if (over) fail(`${name} overflows horizontally`);
  const f = path.join(OUT, `dnareason-${name}-${form}-${theme}-${eng}-${lang}-${stamp}.png`);
  await page.screenshot({ path: f, fullPage: true });
  console.log(f);
}
await browser.close();
if (failed) process.exit(1);
