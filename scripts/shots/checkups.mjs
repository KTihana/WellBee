// Health > Check-ups walk (readings on top): shots of the tab and the add sheet. HEADLESS ONLY. WebKit.
// Usage: [MONO=1] [DESKTOP=1] node scripts/shots/checkups.mjs [tag]
import { webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const BASE = 'http://localhost:3000', PIN = '246810';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const tag = process.argv[2] ?? 'checkups';
const th = process.env.MONO ? '?theme=mono' : '';
const browser = await webkit.launch({ headless: true });
const page = await (await browser.newContext({ viewport: process.env.DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 } })).newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const t = (id) => page.locator(`[data-testid=${id}]`);
const shot = (n) => page.screenshot({ path: path.join(OUT, `${tag}-${n}-${process.env.DESKTOP ? 'desktop-' : 'phone-'}${process.env.MONO ? 'mono-' : 'light-'}${stamp}.png`), fullPage: true }).then(() => console.log(n));
await page.goto(`${BASE}/${th}#/`, { waitUntil: 'networkidle' });
if (await t('create-pin').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = t('setup-later');
if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);
await page.evaluate(() => { location.hash = '/health/checkups'; }); await page.waitForTimeout(1200);
await shot('1-empty');
if (process.env.SEED) {
  await page.evaluate(async () => {
    const log = await import('/src/lib/log/index.ts'); const { addDays } = await import('/src/lib/recurrence.ts'); const d = new Date(); const p = (n) => String(n).padStart(2, '0'); const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    for (const [b, s, di, pu] of [[1, 126, 80, 70], [2, 131, 84, 72], [4, 138, 88, 75], [7, 135, 86, 71], [12, 124, 79, 69], [19, 133, 85, 74]]) await log.logService('homeReadings').create({ date: addDays(today, -b), time: '08:15', kind: 'bp', sys: s, dia: di, pulse: pu });
    for (const [b, m, c] of [[1, 5.2, 'fasting'], [2, 5.6, 'fasting'], [5, 5.8, 'fasting'], [8, 6.1, 'fasting'], [2, 7.9, 'after']]) await log.logService('homeReadings').create({ date: addDays(today, -b), time: '07:30', kind: 'glucose', mmol: m, context: c });
  });
  await page.waitForTimeout(900); await shot('2-seeded');
}
await t('reading-bp-add').click(); await page.waitForTimeout(600); await shot('3-sheet'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await t('reading-glucose-add').click(); await page.waitForTimeout(600); await shot('4-sheet-sugar');
await browser.close();
