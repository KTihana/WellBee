// Habits: Today card (one tap logs, second tap opens the sheet), sheet, Review patterns. HEADLESS ONLY.
// Usage: node scripts/shots/habits.mjs [light|mono] [webkit|chromium] [phone|desktop]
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
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 15000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 8000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);
const shot = async (n) => { const f = path.join(OUT, `habits-${n}-${theme}-${eng}-${form}-${stamp}.png`); await page.screenshot({ path: f }); console.log(f); };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
await tid('habits-card').scrollIntoViewIfNeeded(); await page.waitForTimeout(400);
const box = async (k) => tid(`habit-${k}`).boundingBox();
const cardBefore = await tid('habits-card').boundingBox(), chipBefore = await box('cannabis');
await shot('card-empty');
await tid('habit-cannabis').click(); await page.waitForTimeout(600);
const cardAfter = await tid('habits-card').boundingBox(), chipAfter = await box('cannabis');
check('one tap logs cannabis (count 1)', (await tid('habit-cannabis').getAttribute('data-count')) === '1');
check('no resize on tap', cardBefore.height === cardAfter.height && chipBefore.width === chipAfter.width && chipBefore.x === chipAfter.x, JSON.stringify([cardBefore.height, cardAfter.height, chipBefore.width, chipAfter.width]));
await tid('habit-alcohol').click(); await page.waitForTimeout(500);
await tid('habit-caffeine').click(); await page.waitForTimeout(500);
await tid('habit-screens').click(); await page.waitForTimeout(500);
await shot('card-logged');
await tid('habit-cannabis').click(); await page.waitForTimeout(500);
check('second tap opens the sheet', await tid('habit-sheet').isVisible());
await tid('habit-sub-vape').click(); await tid('habit-amount-little').click(); await page.waitForTimeout(500);
await shot('sheet-cannabis');
await tid('habit-another').click(); await page.waitForTimeout(500);
await tid('habit-done').click(); await page.waitForTimeout(500);
check('another adds a second entry (count 2)', (await tid('habit-cannabis').getAttribute('data-count')) === '2');
await tid('habit-cannabis').click(); await page.waitForTimeout(400);
check('last choice is remembered for the next entry', (await tid('habit-sub-vape').getAttribute('aria-pressed')) === 'true');
await tid('habit-remove').click(); await page.waitForTimeout(500);
check('remove goes down to 1', (await tid('habit-cannabis').getAttribute('data-count')) === '1');
await tid('habit-alcohol').click(); await page.waitForTimeout(400); await tid('habit-drinks-3').click(); await tid('habit-done').click(); await page.waitForTimeout(500);
check('alcohol shows drinks', (await tid('habit-alcohol').getAttribute('data-count')) === '3');
await tid('habit-tag').click(); await page.waitForTimeout(400); await tid('habit-tag-sick').click(); await shot('sheet-tag'); await tid('habit-tags-save').click(); await page.waitForTimeout(500);
check('tag shows 1', (await tid('habit-tag').getAttribute('data-count')) === '1');
await tid('habit-caffeine').click(); await page.waitForTimeout(400); await shot('sheet-coffee'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// patterns: seed 90 days, open the month review
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts'); const { addDays } = await import('/src/lib/recurrence.ts'); const d = new Date(); const p = (n) => String(n).padStart(2, '0'); const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  for (let i = 0; i < 7; i++) { await log.logService('habitLog').create({ date: addDays(today, -(i * 3 + 3)), time: '21:30', kind: 'cannabis', category: 'private', sub: 'smoke', amount: 'usual' }); await log.logService('sleepLog').create({ date: addDays(today, -(i * 3 + 2)), durationMin: 340 }); }
  for (let i = 0; i < 8; i++) await log.logService('sleepLog').create({ date: addDays(today, -(i * 3 + 4)), durationMin: 450 });
});
await page.goto(`http://localhost:3000/?theme=${theme}#/health/review`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1000);
const month = page.getByRole('button', { name: /month|mjesec/i }).first(); if (await month.count()) await month.click().catch(() => {}); await page.waitForTimeout(700);
check('patterns card shows with plain counts', (await tid('review-patterns').count()) === 1, (await tid('review-patterns').textContent().catch(() => '')) ?? '');
await tid('review-patterns').scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(300); await shot('review-patterns');
await browser.close(); console.log(failed ? 'FAILED' : 'ALL PASS'); process.exit(failed ? 1 : 0);
