// Sleep page e2e + screenshots. HEADLESS ONLY. Usage: node scripts/shots/sleep.mjs [phone|desktop] [light|night] [en|hr] [stage]
// stages: page (default) | why | night (edit sheet, More open) | nap | dream | today (Today check-in, More open) | routines | empty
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

if (stage !== 'empty') {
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
const shot = async (name) => { const f = path.join(OUT, `sleep-${name}-${form}-${theme}-${lang}${process.env.BROWSER === 'webkit' ? '-webkit' : ''}-${ts()}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('SHOT', f); };
const overflow = async (name) => check(`no horizontal scroll (${name})`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

if (stage === 'routines') { await page.goto(`http://localhost:3000/${q}#/calendar/routines`); await page.waitForTimeout(900); await shot('routines'); await overflow('routines'); }
else if (stage === 'mood') {
  await page.goto(`http://localhost:3000/${q}${at}#/`); await page.waitForTimeout(900);
  await page.getByRole('button',{name:/Awful/}).first().click(); await page.waitForTimeout(400);
  await page.getByRole('button',{name:/Rough/}).first().click(); await page.waitForTimeout(500);
  await page.evaluate(()=>window.scrollTo(0,0)); await shot('mood');
}
else if (stage === 'today') {
  await page.goto(`http://localhost:3000/${q}${at}#/`); await page.waitForTimeout(900);
  await page.evaluate(() => document.querySelector('[data-testid=checkin-sleep]')?.scrollIntoView());
  await shot('today-more');
}
else {
  if (stage === 'empty') { await shot('empty'); }
  else {
    await shot('page');
    await overflow('page');
    const bars = await page.locator('[data-testid=sleep-bar]').count();
    check('7 bars', bars === 7, String(bars));
    check('last night length', (await page.locator('[data-testid=night-len]').textContent()) === (lang === 'hr' ? '7 h 45 min' : '7 h 45 min'), await page.locator('[data-testid=night-len]').textContent());
    if (stage === 'why') {
      await page.locator('[data-testid=win-caffeine]').click(); await page.locator('[data-testid=win-lightsOut]').click(); await page.locator('[data-testid=stats-why-toggle]').click();
      await page.waitForTimeout(300); await shot('why');
    }
    if (stage === 'night') { await page.locator('[data-testid=night-edit]').click(); await page.locator('[data-testid=night-more]').click(); await page.waitForTimeout(400); await shot('night-sheet'); }
    if (stage === 'nap') { await page.locator('[data-testid=nap-add]').click(); await page.waitForTimeout(400); await shot('nap-sheet'); }
    if (stage === 'use') {
      await page.locator('[data-testid=wd-atc] [data-testid=atc-toggle]').click(); await page.waitForTimeout(800);
      check('wind-down on calendar', await page.locator('[data-testid=wd-atc][data-on=yes]').count() === 1);
      await shot('winddown-on');
    }
  }
}
console.log('page errors:', errors.length ? errors : 'none');
await browser.close();
process.exit(checks.every(Boolean) && !errors.length ? 0 : 1);
