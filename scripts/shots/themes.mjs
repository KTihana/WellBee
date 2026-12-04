// Theme matrix. HEADLESS ONLY. Usage: node scripts/shots/themes.mjs [chromium|webkit] [phone|desktop] [light|lavender|meadow|mono] [en|hr]  (defaults: all combos, en)
// Seeds a cycle (day 19), moods and 14 nights, then saves screenshots/theme-<theme>-<page>-<form>-<browser>-<lang>-<ts>.png for
// Today, Sleep, Calendar (Mood on), Calendar (Period on), Cycle, Nutrition Diary and Settings.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [bArg, fArg, tArg, lang = 'en'] = process.argv.slice(2);
const browsers = bArg ? [bArg] : ['chromium', 'webkit'], forms = fArg ? [fArg] : ['phone', 'desktop'], themes = tArg ? [tArg] : ['light', 'lavender', 'meadow', 'mono'];
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
const PAGES = [
  ['today', '#/'], ['sleep', '#/sleep'], ['calendar-mood', '#/calendar?view=month&mood=1'], ['calendar-period', '#/calendar?view=month', 'period'],
  ['cycle', '#/cycle'], ['diary', '#/nutrition/diary'], ['fitness', '#/fitness'], ['settings', '#/settings/settings'],
];
for (const bn of browsers) for (const form of forms) for (const theme of themes) {
  const phone = form === 'phone';
  const browser = await (bn === 'webkit' ? webkit : chromium).launch({ headless: true });
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone && bn !== 'webkit' ? true : false, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
  const q = `?theme=${theme}`;
  await page.goto(`http://localhost:3000/${q}#/`, { waitUntil: 'networkidle' });
  const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(2000);
  await page.evaluate(async () => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const { nightMinutes } = await import('/src/lib/sleep.ts');
    const today = dayKey();
    let off = 18; const starts = [off];
    for (const g of [28, 29, 27, 28]) { off += g; starts.push(off); }
    for (const o of starts) { const start = addDays(today, -o); await logService('periods').create({ start, end: addDays(start, 4) }); }
    const prev = addDays(today, -starts[1]);
    await logService('cycleDays').create({ date: prev, flow: 3, symptoms: ['cramps'] });
    const lv = ['great', 'good', 'okay', 'low', 'rough'];
    for (let i = -12; i <= 2; i++) await logService('moodLog').create({ date: addDays(today, i), time: '20:00', mood: lv[(i + 12) % 5], colour: '#ffd66b', tags: [], ...(i === 0 ? { stress: 3 } : {}) });
    const rows = [['23:10', '07:00', 4], ['23:40', '07:20', 3], ['00:30', '07:30', 2], ['23:00', '06:50', 5], ['23:20', '07:10', 4], ['22:50', '06:40', 1], ['23:30', '07:00', 3]];
    for (const [i, [bed, wake, quality]] of rows.entries()) { const date = addDays(today, -(rows.length - 1 - i)); await logService('sleepLog').create({ date, bedTime: bed, wakeTime: wake, durationMin: nightMinutes(date, bed, wake), quality }); }
  });
  await page.waitForTimeout(900);
  for (const [name, hash, extra] of PAGES) {
    await page.evaluate(([on]) => { try { localStorage.removeItem('wellbee-calendar-mood'); on ? localStorage.setItem('wellbee-calendar-cycle', '1') : localStorage.removeItem('wellbee-calendar-cycle'); } catch {} }, [extra === 'period']);
    await page.evaluate(() => { location.hash = '#/cycle/history'; }); await page.waitForTimeout(300); // no reload (it would lock the app): leave and come back so the page remounts
    await page.evaluate((h) => { location.hash = h; }, hash);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1500);
    if (name === 'calendar-period') { // the logged period must be visible in every theme (mono: a filled grey/black, never white), and the legend dot must match
      const r = await page.evaluate(() => {
        const bg = (el) => el ? getComputedStyle(el).backgroundColor : null;
        const cell = [...document.querySelectorAll('.cal-cell[data-cycle="period"]')].find((c) => !c.classList.contains('cal-cell--sel'));
        const key = document.querySelector('.cycle-key__dot[data-cycle="period"], .cycle-key__dot[data-cyc="menstrual"]');
        return { cell: bg(cell), key: bg(key), n: document.querySelectorAll('.cal-cell[data-cycle="period"]').length };
      });
      const white = (c) => !c || c === 'rgba(0, 0, 0, 0)' || /^rgb\(25[0-5], 25[0-5], 25[0-5]\)$/.test(c);
      const ok = r.n > 0 && !white(r.cell) && (theme !== 'mono' || (r.key === r.cell));
      console.log(`${ok ? 'PASS' : 'FAIL'} period visible in ${theme}`, JSON.stringify(r)); if (!ok) process.exitCode = 1;
    }
    const f = path.join(OUT, `theme-${theme}-${name}-${form}-${bn}-${lang}-${ts()}.png`);
    await page.screenshot({ path: f, fullPage: true });
    console.log('SHOT', f);
  }
  if (errors.length) console.log('PAGE ERRORS', bn, form, theme, errors.slice(0, 3));
  await browser.close();
}
