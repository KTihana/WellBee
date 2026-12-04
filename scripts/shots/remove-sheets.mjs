// The shared RemoveButton in sheets: Calendar detail, Fitness routine builder (existing routine), Hair Plan editor (extra routine), Live workout swap panel. HEADLESS. Usage: node scripts/shots/remove-sheets.mjs [light|mono] [chromium|webkit]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [theme = 'light', eng = 'chromium'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const PIN = '246810';
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })).newPage();
const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const unlock = async () => { if (await page.locator('.lock').isVisible().catch(() => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); } };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
const shot = async (n) => { const f = path.join(OUT, `removesheet-${n}-${theme}-${eng}-${stamp}.png`); await page.screenshot({ path: f }); console.log(f); };
const go = async (h) => { await page.evaluate((x) => { location.hash = x; }, h); await page.waitForTimeout(1000); await unlock(); await page.waitForTimeout(600); };
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = tid('setup-later'); if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(800);
let step = 'start';
try {
  step = 'calendar';
  await go('#/calendar');
  await tid('cal-add').click(); await tid('cal-title').fill('Dentist'); await tid('cal-save').click(); await page.waitForTimeout(600);
  await page.keyboard.press('Escape').catch(() => {});
  await tid('cal-open').first().click(); await page.waitForTimeout(500);
  await tid('detail-delete').waitFor({ timeout: 8000 });
  if ((await tid('detail-delete').evaluate((e) => e.tagName)) !== 'BUTTON') fail('calendar remove not a button');
  await shot('calendar-detail');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  step = 'fitness';
  await go('#/fitness/routines'); // routines are edited in place on their cards in the Routines tab (no edit button, no separate editor)
  await page.waitForTimeout(800);
  await tid('fit-delete').first().waitFor({ timeout: 8000 }).catch(() => fail('no fit-delete on a ready routine'));
  await tid('fit-delete').first().scrollIntoViewIfNeeded().catch(() => {});
  await shot('fitness-builder');
  step = 'workout';
  await go('#/fitness/routines');
  await tid('fit-routine-start').first().click(); await page.waitForURL(/\/live\//, { timeout: 10000 }); await page.waitForTimeout(800);
  await tid('live-swap').click(); await page.waitForTimeout(500);
  await tid('live-remove-ex').scrollIntoViewIfNeeded();
  await shot('workout-swap');
  step = 'hair';
  await go('#/haircare/plan');
  await tid('hair-plan-add').click().catch(() => {});
  await page.waitForTimeout(700);
  await shot('hair-editor');
} catch (e) { fail(`stopped at ${step}: ${e.message.split('\n')[0]}`); try { await shot('FAILED'); } catch { /* ignore */ } }
await browser.close();
if (failed) process.exit(1);
console.log('remove-sheets: ok');
