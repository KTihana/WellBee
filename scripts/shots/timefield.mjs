// Sleep page e2e + screenshots. HEADLESS ONLY. Usage: node scripts/shots/timefield.mjs [phone|desktop] [light|night] [en|hr] [stage]
// Sleep time field: empty, typing, invalid, saved. BROWSER=webkit for Safari.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en', stage = 'page'] = process.argv.slice(2);
const phone = form === 'phone';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
await mkdir(OUT, { recursive: true });
const checks = [];
const check = (name, ok, extra = '') => { checks.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'lavender' ? '?theme=lavender' : theme === 'mono' ? '?theme=mono' : '';
const at = (stage === 'today' || stage === 'mood') ? (q ? '&at=08:00' : '?at=08:00') : '';
await page.goto(`http://localhost:3000/${q}${at}#/sleep`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);

if (false) {
  await page.evaluate(async (skipToday) => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const { nightMinutes, napEntry } = await import('/src/lib/sleep.ts');
    const svc = logService('sleepLog');
    const today = dayKey();
    // 14 nights, oldest first: [bed, wake, quality, extras]
    const rows = [
      ['23:10', '07:00', 4], ['23:40', '07:20', 3], ['00:30', '07:30', 2], ['23:00', '06:50', 5], ['23:20', '07:10', 4], [null, null, 3],
      ['22:50', '06:40', 4], ['23:30', '07:00', 3], ['01:10', '07:00', 1], ['23:15', '07:05', 4], ['23:00', '06:45', 5], ['23:45', '07:15', 3],
      ['23:20', '07:00', 4], ['23:20', '07:05', 3, { awakenings: 2, rested: false, disturbances: ['heat', 'noise'] }],
    ];
    if (skipToday) rows.pop();
    for (let i = 0; i < rows.length; i++) {
      const [bed, wake, quality, extra] = rows[i];
      const date = addDays(today, i - 13);
      await svc.create(bed ? { date, bedTime: bed, wakeTime: wake, durationMin: nightMinutes(date, bed, wake), quality, ...(extra ?? {}) } : { date, quality });
    }
    await svc.create(napEntry(today, '14:10', 20));
    await logService('dreams').create({ date: today, text: 'Flying over the sea', lucid: true, vividness: 4, tags: [] });
    await logService('routines').create({ kind: 'skincare', name: document.documentElement.lang === 'hr' ? 'Večernja njega' : 'Evening skincare', period: 'pm', steps: [], defaultTime: '21:30' });
  }, stage === 'today' || stage === 'mood');
  await page.waitForTimeout(900);
}
const shot = async (name) => { const f = path.join(OUT, `timefield-${name}-${form}-${theme}-${lang}${process.env.BROWSER === 'webkit' ? '-webkit' : ''}-${ts()}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('SHOT', f); };
const overflow = async (name) => check(`no horizontal scroll (${name})`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

if (stage === 'routines') { await page.goto(`http://localhost:3000/${q}#/calendar/routines`); await page.waitForTimeout(900); await shot('routines'); await overflow('routines'); }
await page.locator('[data-testid=night-log]').click();
await page.waitForTimeout(500);
const bedTile = page.locator('[data-testid=sleep-bed]'); const wakeTile = page.locator('[data-testid=sleep-wake]');
const box = page.locator('[data-testid=sleep-times] [data-testid=time-input]');
const len = page.locator('[data-testid=sleep-len]');
await shot('1-empty');
check('prefilled bed', /^\d\d:\d\d$/.test(await box.inputValue()), await box.inputValue());
await box.click(); await page.keyboard.type('2330'); await page.keyboard.press('Enter');
check('2330 -> 23:30', (await box.inputValue()) === '23:30', await box.inputValue());
await shot('2-typing-bed');
await wakeTile.click();
await box.click(); await page.keyboard.type('715'); await page.keyboard.press('Enter');
check('wake 715 -> 07:15', (await box.inputValue()) === '07:15', await box.inputValue());
check('live length', /7 h 45 min/.test((await len.textContent()) ?? ''), await len.textContent());
await shot('3-typing-wake');
await bedTile.click();
await box.click(); await page.keyboard.type('2500');
check('invalid flagged', await page.locator('[data-testid=time-bad]').count() === 1);
await shot('4-invalid');
await page.locator('.sheet__head h2').click(); await page.waitForTimeout(300);
check('invalid reverts to last valid', (await box.inputValue()) === '23:30', await box.inputValue());
await overflow('sheet');
await page.locator('[data-testid=night-save]').click(); await page.waitForTimeout(700);
check('saved 7 h 45 min', /7 h 45 min/.test((await page.locator('[data-testid=night-len]').textContent()) ?? ''), await page.locator('[data-testid=night-len]').textContent());
await shot('5-saved');
console.log(errors.length ? `ERRORS ${errors.join('|')}` : 'no page errors');
await browser.close();
process.exit(checks.every(Boolean) && !errors.length ? 0 : 1);
