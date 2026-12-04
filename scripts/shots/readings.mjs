// Home readings (Health > Check-ups): add a BP and a sugar reading through the sheet, seed history, shots of the cards and sheets. HEADLESS ONLY.
// Usage: node scripts/shots/readings.mjs [light|mono] [webkit|chromium] [phone|desktop]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [theme = 'light', eng = 'webkit', form = 'phone'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = 0; const check = (n, ok, x = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const page = await (await browser.newContext({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/health/checkups`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);
const shot = async (n) => { const f = path.join(OUT, `readings-${n}-${theme}-${eng}-${form}-${stamp}.png`); await page.screenshot({ path: f }); console.log(f); };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
// 1) add through the real sheet
await tid('reading-add-bp').click(); await page.waitForTimeout(500);
check('sheet opens on blood pressure with the top number focused', await tid('reading-sys').evaluate((e) => document.activeElement === e) && (await tid('reading-sys').getAttribute('inputmode')) === 'numeric');
await shot('bp-sheet');
await tid('reading-sys').fill('128'); await tid('reading-dia').fill('82'); await tid('reading-pulse').fill('68');
await tid('reading-save').click(); await page.waitForTimeout(700);
check('BP reading saved and shown', (await tid('reading-latest').first().textContent()) === '128/82');
check('category shown', ((await tid('reading-cat').first().textContent()) ?? '').length > 0, await tid('reading-cat').first().textContent());
await tid('reading-add-glucose').click(); await page.waitForTimeout(500);
check('the Add card opens straight on sugar with the field focused', await tid('reading-mmol').evaluate((e) => document.activeElement === e));
await tid('reading-mmol').fill('5,4'); await shot('sugar-sheet'); await tid('reading-save').click(); await page.waitForTimeout(700);
// 2) seed history through the app's modules, then shoot
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts'); const { addDays } = await import('/src/lib/recurrence.ts'); const d = new Date(); const p = (n) => String(n).padStart(2, '0'); const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const bp = [[1, 126, 80, 70], [2, 131, 84, 72], [4, 138, 88, 75], [5, 122, 78, 66], [7, 135, 86, 71], [9, 142, 91, 78], [12, 124, 79, 69], [15, 129, 83, 70], [19, 133, 85, 74], [24, 127, 81, 68]];
  for (const [b, s, di, pu] of bp) await log.logService('homeReadings').create({ date: addDays(today, -b), time: '08:15', kind: 'bp', sys: s, dia: di, pulse: pu });
  const gl = [[1, 5.2, 'fasting'], [2, 5.6, 'fasting'], [3, 5.1, 'fasting'], [5, 5.8, 'fasting'], [6, 5.3, 'fasting'], [8, 6.1, 'fasting'], [11, 5.4, 'fasting'], [14, 5.0, 'fasting'], [2, 7.9, 'after'], [9, 6.8, 'after']];
  for (const [b, m, c] of gl) await log.logService('homeReadings').create({ date: addDays(today, -b), time: c === 'fasting' ? '07:30' : '14:10', kind: 'glucose', mmol: m, context: c });
});
await page.waitForTimeout(900);
await tid('reading-bp').evaluate((e) => e.scrollIntoView({ block: 'start' })); await page.waitForTimeout(400); await shot('bp-card');
await tid('reading-bp-why').click(); await page.waitForTimeout(300);
await tid('reading-glucose').evaluate((e) => e.scrollIntoView({ block: 'start' })); await page.waitForTimeout(400); await shot('sugar-card');
check('average rows shown', (await tid('reading-avg').count()) >= 2);
check('a chart per type', (await tid('reading-bp-chart').count()) === 1 && (await tid('reading-glucose-chart').count()) === 1);
// 3) a very high reading shows the calm doctor line; edit sheet has Remove
await tid('reading-bp-add').click(); await page.waitForTimeout(400); await tid('reading-sys').fill('185'); await tid('reading-dia').fill('110'); await tid('reading-save').click(); await page.waitForTimeout(700);
check('very high shows the doctor line', (await tid('reading-doctor').count()) === 1, await tid('reading-doctor').first().textContent().catch(() => ''));
await tid('reading-bp').evaluate((e) => e.scrollIntoView({ block: 'start' })); await page.waitForTimeout(300); await shot('bp-high');
await tid('reading-bp').locator('[data-testid=reading-row]').first().click(); await page.waitForTimeout(500); await shot('edit-sheet');
await tid('reading-remove').click(); await page.waitForTimeout(600);
check('removed: doctor line gone', (await tid('reading-doctor').count()) === 0);
await tid('reading-add-temp').click(); await page.waitForTimeout(400); await tid('reading-value').fill('36,8'); await tid('reading-save').click(); await page.waitForTimeout(700);
check('a temperature card appears', (await tid('reading-temp').count()) === 1 && ((await tid('reading-temp').locator('[data-testid=reading-latest]').textContent()) ?? '').includes('36.8'), await tid('reading-temp').locator('[data-testid=reading-latest]').textContent().catch(() => ''));
check('a type with readings shows + in its card, not in the Add card', (await tid('reading-add-temp').count()) === 0 && (await tid('reading-temp-add').count()) === 1);
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await browser.close(); console.log(failed ? 'FAILED' : 'ALL PASS'); process.exit(failed ? 1 : 0);
