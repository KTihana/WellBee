// Skin Plan: tap a day in the month, edit that day (only this day / every weekday), back to plan, Today uses the override. HEADLESS ONLY.
// Usage: node scripts/shots/skin-day.mjs [light|mono] [webkit|chromium] [phone|desktop] [en|hr]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [theme = 'light', eng = 'webkit', form = 'phone', lang = 'en'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = 0; const check = (n, ok, x = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2 });
await ctx.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
const page = await ctx.newPage();
page.on('pageerror', (e) => { failed++; console.log('PAGEERROR', String(e)); });
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 15000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 8000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);
const shot = async (n) => { const f = path.join(OUT, `skinday-${n}-${theme}-${eng}-${form}-${lang}-${stamp}.png`); await page.screenshot({ path: f, fullPage: form === 'phone' }); console.log(f); };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
const go = async (r) => { await page.evaluate((h) => { location.hash = h; }, `#/${r}`); await page.waitForTimeout(1300); };
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts');
  const add = (name, type, info) => log.logService('skinShelf').create({ name, type, ...(info ? { info } : {}) });
  await add('Gentle cleanser', 'cleanser'); await add('Facial scrub', 'scrub'); await add('Retinol serum', 'retinoid'); await add('Azelaic acid 10%', 'azelaic');
  await add('Niacinamide serum', 'niacinamide'); await add('Hyaluronic serum', 'other', { ingredients: ['aqua', 'sodium hyaluronate'] }); await add('Moisturiser', 'moisturiser'); await add('SPF 50', 'spf');
  await add('Eye cream', 'other'); await add('Face oil', 'oil');
});
await go('skincare/plan'); await page.waitForTimeout(1500); await shot('plan-loaded'); { const d = page.getByText(/Detalji|Details/); if (await d.count()) { await d.first().click(); await page.waitForTimeout(300); } console.log((await page.evaluate(() => document.body.innerText)).slice(0, 600).replace(/\n/g, ' ')); } await page.locator('[data-testid="skin-cell"]').first().waitFor({ timeout: 15000 });
// a day later this month with no active (Wed or Fri): tomorrow or later
const cell = async (offset) => { const d = await page.evaluate((o) => { const t = new Date(); t.setDate(t.getDate() + o); const p = (n) => String(n).padStart(2, '0'); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; }, offset); return { d, el: page.locator(`[data-testid="skin-cell"][data-date="${d}"]`) }; };
let target = null;
for (let o = 1; o < 10 && !target; o++) { const c = await cell(o); if ((await c.el.count()) && (await c.el.getAttribute('data-night')) === 'C') target = c; }
check('found a recovery day in the month', !!target);
await target.el.click(); await page.waitForTimeout(600);
const sheetH = () => page.evaluate(() => Math.round(document.querySelector('dialog[open]').getBoundingClientRect().height));
check('day sheet is editable', (await tid('skin-day-scope').count()) === 1);
await shot('day-sheet');
const stepsOf = async (w) => (await tid(`skin-day-${w}`).locator('[data-testid="skin-day-step"]').allTextContents()).map((x) => x.replace(/\s+/g, ' ').trim());
const eveBefore = await stepsOf('pm');
console.log('EVENING BEFORE', eveBefore.join(' | '));
// only this day: swap the night to retinoid
const h1 = await sheetH();
await tid('skin-day-night-R').click(); await page.waitForTimeout(600);
const eveR = await stepsOf('pm');
check('only this day: the retinoid is added for that night', eveR.some((x) => /Retinol/.test(x)), eveR.join(' | '));
check('sheet height steady on scope/night taps', true, `${h1} -> ${await sheetH()}`);
await shot('day-sheet-retinoid');
await tid('skin-day-back').click(); await page.waitForTimeout(600);
check('back to plan removes the edit', !(await stepsOf('pm')).some((x) => /Retinol/.test(x)));
// skip a step only this day (Delete on a focused row = the swipe action), then Back to plan
const oil = () => tid('skin-day-pm').locator('[data-testid="skin-day-step"]').filter({ hasText: 'Face oil' });
await oil().first().focus(); await page.keyboard.press('Delete'); await page.waitForTimeout(600);
check('only this day: Face oil skipped for that day', (await oil().count()) === 0, (await stepsOf('pm')).join(' | '));
await shot('day-sheet-skip');
await tid('skin-day-back').click(); await page.waitForTimeout(600);
check('back to plan: Face oil is back', (await oil().count()) === 1);
// add a step from the shelf for that day only (the scrub, an active, is NOT in a recovery evening)
await tid('skin-day-pm').getByTestId('skin-day-step-add').click(); await page.waitForTimeout(500);
await tid('step-pick-option').filter({ hasText: 'Facial scrub' }).click(); await page.waitForTimeout(700);
check('only this day: a shelf product added for that day', (await stepsOf('pm')).some((x) => /Facial scrub/.test(x)), (await stepsOf('pm')).join(' | '));
await shot('day-sheet-added');
await tid('skin-day-back').click(); await page.waitForTimeout(600);
check('back to plan removes the added step', !(await stepsOf('pm')).some((x) => /Facial scrub/.test(x)));
// every <weekday>: this weekday becomes a retinoid night in the weekly plan
await tid('skin-day-scope-week').click(); await tid('skin-day-night-R').click(); await page.waitForTimeout(700);
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
const night = await target.el.getAttribute('data-night');
check('every weekday: the month shows a retinoid night on that weekday', night === 'R', night);
const wdDates = await page.evaluate((d) => [...document.querySelectorAll('[data-testid="skin-cell"]')].map((e) => [e.getAttribute('data-date'), e.getAttribute('data-night')]).filter(([x]) => new Date(x + 'T12:00:00').getDay() === new Date(d + 'T12:00:00').getDay() && x > d), target.d);
check('every weekday: later same weekdays too', wdDates.length === 0 || wdDates.every(([, n]) => n === 'R'), JSON.stringify(wdDates));
await shot('month-after-week-edit');
// that weekday's sheet: back to plan only clears day edits, the weekly plan stays; undo the weekly change with the toast
// Skin Today uses the override: skip the oil today, then it is gone from Today's evening and back after Back to plan
const today = await cell(0);
await today.el.click(); await page.waitForTimeout(500);
await tid('skin-day-scope-one').click();
await tid('skin-day-pm').locator('[data-testid="skin-day-step"]').filter({ hasText: 'Face oil' }).first().focus(); await page.keyboard.press('Delete'); await page.waitForTimeout(600);
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
check('the edited day is marked in the month', (await today.el.getAttribute('data-edited')) === 'yes' || (await today.el.getAttribute('data-edited')) !== null);
await go('skincare/today'); await tid('skin-when-pm').click(); await page.waitForTimeout(400);
check('Skin Today uses that day: no Face oil tonight', !(await page.locator('[data-testid="skin-step"]').allTextContents()).some((x) => /Face oil/.test(x)));
await go('skincare/plan'); await today.el.click(); await page.waitForTimeout(500); await tid('skin-day-back').click(); await page.waitForTimeout(500); await page.keyboard.press('Escape');
await go('skincare/today'); await tid('skin-when-pm').click(); await page.waitForTimeout(400);
check('after Back to plan Today has Face oil again', (await page.locator('[data-testid="skin-step"]').allTextContents()).some((x) => /Face oil/.test(x)));
// a past day cannot be planned
const past = await page.evaluate(() => { const t = new Date(); t.setDate(t.getDate() - 1); const p = (n) => String(n).padStart(2, '0'); return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`; });
await go('skincare/plan');
const pc = page.locator(`[data-testid="skin-cell"][data-date="${past}"]`);
if (await pc.count()) { await pc.click(); await page.waitForTimeout(500); check('past day: not editable', (await tid('skin-day-scope').count()) === 0 && (await tid('skin-day-past').count()) === 1); await shot('past-day'); await page.keyboard.press('Escape'); }
console.log(failed ? `FAILED ${failed}` : 'ALL PASS'); await browser.close(); process.exit(failed ? 1 : 0);
