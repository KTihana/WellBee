// Search "Try" chips: seeded logs, search opened, screenshot + chip-row measurement. HEADLESS ONLY.
// Usage: [BROWSER=webkit] node scripts/shots/try.mjs [phone|desktop] [light|mono] [en|hr]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en'] = process.argv.slice(2);
const phone = form === 'phone';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
await mkdir(OUT, { recursive: true });

const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(([l]) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), [lang]);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'mono' ? '?theme=mono' : '';
await page.goto(`http://localhost:3000/${q}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);

// Seed: a few days of food, two workouts, calm moments, three weigh-ins; water and mood are not logged today.
await page.evaluate(async () => {
  const { logService } = await import('/src/lib/log/index.ts');
  const { addDays } = await import('/src/lib/recurrence.ts');
  const { dayKey } = await import('/src/features/water/water.ts');
  const today = dayKey();
  const ago = (n) => addDays(today, -n);
  const foods = [['Rolled oats', 'oats'], ['Greek yogurt', 'yogurt'], ['Egg', 'egg']];
  for (let d = 1; d <= 9; d += 1) {
    await logService('foodLog').create({ date: ago(d), time: '08:10', meal: 'breakfast', name: 'Rolled oats', grams: 60, nutrients: {}, kcal: 220, source: 'manual', foodRef: { kind: 'custom' } });
    if (d % 2) await logService('foodLog').create({ date: ago(d), time: '13:05', meal: 'lunch', name: 'Greek yogurt', grams: 150, nutrients: {}, kcal: 90, source: 'manual', foodRef: { kind: 'custom' } });
    if (d % 3 === 0) await logService('foodLog').create({ date: ago(d), time: '19:30', meal: 'dinner', name: 'Egg', grams: 50, nutrients: {}, kcal: 70, source: 'manual', foodRef: { kind: 'custom' } });
  }
  void foods;
  for (const d of [2, 5, 9]) await logService('workouts').create({ date: ago(d), startTime: '07:00', durationMin: 45, kind: 'strength', title: 'Push day', exercises: [] });
  await logService('workouts').create({ date: ago(12), durationMin: 30, kind: 'walk', title: 'Evening walk', exercises: [] });
  for (const d of [1, 3, 4]) await logService('calmLog').create({ date: ago(d), time: '21:00', kind: 'breathing', durationSec: 120 });
  for (const [d, kg] of [[1, 81.2], [4, 81.0], [8, 80.7]]) await logService('bodyLog').create({ date: ago(d), weightKg: kg, source: 'manual' });
});
await page.reload({ waitUntil: 'networkidle' });
if (await page.locator('[data-testid=unlock]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await pin(); await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 }); }
await page.waitForTimeout(1500);

// Open the search (phone: the header search button; desktop: the sidebar search or Ctrl/Cmd+K).
const btn = page.locator('button.search-btn, button.sidebar__search').first();
if (await btn.isVisible().catch(() => false)) await btn.click(); else await page.keyboard.press('Control+k');
try { await page.locator('dialog.search[open]').waitFor({ timeout: 8000 }); } catch (e) { console.log('NO SEARCH', await btn.count(), await btn.isVisible().catch(() => 'n/a'), errors); await page.screenshot({ path: path.join(OUT, 'debug-try.png') }); throw e; }
await page.waitForTimeout(600);

const chips = page.locator('.search__chip');
const labels = await chips.allInnerTexts();
const rowTops = await chips.evaluateAll((els) => [...new Set(els.map((e) => Math.round(e.getBoundingClientRect().top)))]);
console.log(JSON.stringify({ chips: labels, lines: rowTops.length, tops: rowTops }));
const outFile = path.join(OUT, `search-try-${form}-${theme}-${lang}${process.env.BROWSER === 'webkit' ? '-webkit' : ''}-${ts()}.png`);
await page.screenshot({ path: outFile });
console.log(outFile);
if (errors.length) console.log('PAGE ERRORS', errors);
await browser.close();
