// Sleep time entry (tiles + shared stepper) e2e + screenshots. HEADLESS ONLY. Usage: node scripts/shots/sleep-times.mjs [phone|desktop] [light|night] [en|hr] [stage]
// Prefill from usual, tap, hold-to-repeat, midnight wrap, no layout shift, nap sheet. BROWSER=webkit for Safari.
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

await page.evaluate(async () => {
  const { logService } = await import('/src/lib/log/index.ts');
  const { addDays } = await import('/src/lib/recurrence.ts');
  const { dayKey } = await import('/src/features/water/water.ts');
  const { nightMinutes } = await import('/src/lib/sleep.ts');
  const svc = logService('sleepLog');
  const today = dayKey();
  const rows = [['23:10', '07:00'], ['23:40', '07:20'], ['00:30', '07:30'], ['23:00', '06:50'], ['23:20', '07:10'], ['22:50', '06:40'], ['23:30', '07:00']];
  for (let i = 0; i < rows.length; i++) { const date = addDays(today, i - 7); await svc.create({ date, bedTime: rows[i][0], wakeTime: rows[i][1], durationMin: nightMinutes(date, rows[i][0], rows[i][1]), quality: 3 }); }
});
await page.waitForTimeout(900);
const shot = async (name) => { const f = path.join(OUT, `sleep-times-${name}-${form}-${theme}-${lang}${process.env.BROWSER === 'webkit' ? '-webkit' : ''}-${ts()}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('SHOT', f); };
await page.locator('[data-testid=night-log]').click(); await page.waitForTimeout(500);
const box = page.locator('[data-testid=sleep-times] [data-testid=time-input]');
const sheet = page.locator('.sheet__body').first();
const h = async () => (await sheet.boundingBox()).height;
const rd = async () => { await page.waitForTimeout(120); return box.inputValue(); };
const h0 = await h();
const v0 = await box.inputValue();
check('pre-filled with usual bed', /^\d\d:\d\d$/.test(v0), v0);
await shot('1-open');
await page.locator('[data-testid=time-plus]').click();
const v1 = await rd();
check('plus snaps to the next quarter', ['23:30', '23:15', '23:45', '00:00'].includes(v1) && v1 !== v0, `${v0} -> ${v1}`);
await page.locator('[data-testid=time-minus]').click(); await page.locator('[data-testid=time-minus]').click();
const lenBefore = await page.locator('[data-testid=sleep-len]').textContent();
// hold to repeat
const plus = await page.locator('[data-testid=time-plus]').boundingBox();
await page.mouse.move(plus.x + plus.width / 2, plus.y + plus.height / 2); await page.mouse.down(); await page.waitForTimeout(1400); await page.mouse.up();
const v2 = await rd();
check('hold repeats (several steps)', v2 !== v1 && v2 !== v0, `${v1} -> ${v2}`);
check('length follows live', (await page.locator('[data-testid=sleep-len]').textContent()) !== lenBefore);
await page.locator('[data-testid=sleep-wake]').click();
await page.locator('[data-testid=time-plus]').click();
check('wake plus', /^\d\d:\d\d$/.test(await box.inputValue()), await box.inputValue());
check('sheet height unchanged by taps and tile switch', Math.abs((await h()) - h0) < 1, `${h0} -> ${await h()}`);
check('night is named', /\(.*→.*\)/.test((await page.locator('[data-testid=sleep-night-label]').textContent()) ?? ''), await page.locator('[data-testid=sleep-night-label]').textContent());
await shot('2-wake');
await page.locator('[data-testid=sleep-bed]').click();
await box.click(); await page.keyboard.type('2350'); await page.keyboard.press('Enter');
await page.locator('[data-testid=time-plus]').click();
check('midnight wrap 23:50 + -> 00:00', (await rd()) === '00:00', await box.inputValue());
await page.locator('[data-testid=time-minus]').click();
check('00:00 - -> 23:45', (await rd()) === '23:45', await box.inputValue());
await page.locator('[data-testid=night-save]').click(); await page.waitForTimeout(700);
check('saved', await page.locator('[data-testid=night-len]').count() === 1);
await shot('3-saved');
await page.locator('[data-testid=nap-add]').click().catch(() => {});
await page.waitForTimeout(500);
if (await page.locator('[data-testid=nap-start]').count()) { check('nap uses the stepper', await page.locator('[data-testid=nap-start] [data-testid=time-plus]').count() === 1); await shot('4-nap'); }
console.log(errors.length ? `ERRORS ${errors.join('|')}` : 'no page errors');
await browser.close();
process.exit(checks.every(Boolean) && !errors.length ? 0 : 1);
