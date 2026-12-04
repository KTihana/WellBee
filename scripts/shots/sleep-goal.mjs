// Sleep goal e2e + screenshots. HEADLESS ONLY.
// The goal is set only in Me > Customize > My goals; the Sleep week chart shows it as a read-only "Goal X h" key.
// Usage: BROWSER=webkit node scripts/shots/sleep-goal.mjs [phone|desktop] [light|night] [en|hr] [goalMin=540]
// Dev server must be running on localhost:3000. Shots go to screenshots/sleep-goal-*.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en', goalArg = '540'] = process.argv.slice(2);
const phone = form === 'phone';
const goalMin = Number(goalArg);
const engineName = process.env.BROWSER === 'webkit' ? 'webkit' : 'chromium';
const engine = engineName === 'webkit' ? webkit : chromium;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
await mkdir(OUT, { recursive: true });
let bad = 0;
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };
// "8 h 30 m", "9 h", "45 min" -> minutes
const toMin = (s) => { const h = s.match(/(\d+)\s*h/); const m = s.match(/(\d+)\s*m\b/); return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0); };

const browser = await engine.launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
// Test profile: no auto-lock while the run is in progress (the lock-on-hidden grace can fire mid-run in WebKit).
await page.addInitScript(() => localStorage.setItem("wellbee-lock-prefs", JSON.stringify({ inactivityMinutes: 0, lockOnHidden: false, hiddenGraceSeconds: 30 })));
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'lavender' ? '?theme=lavender' : theme === 'mono' ? '?theme=mono' : '';
const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); if (await page.locator('.keypad__key--ok').isVisible().catch(() => false)) { await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForTimeout(400); } };

try {
  await page.goto(`http://localhost:3000/${q}#/`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(500);

  // Seed 14 nights so the week chart has data (same shape as sleep.mjs).
  await page.evaluate(async () => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const { nightMinutes } = await import('/src/lib/sleep.ts');
    const svc = logService('sleepLog');
    const today = dayKey();
    const rows = [
      ['23:10', '07:00', 4], ['23:40', '07:20', 3], ['00:30', '07:30', 2], ['23:00', '06:50', 5], ['23:20', '07:10', 4], [null, null, 3],
      ['22:50', '06:40', 4], ['23:30', '07:00', 3], ['01:10', '07:00', 1], ['23:15', '07:05', 4], ['23:00', '06:45', 5], ['23:45', '07:15', 3],
      ['23:20', '07:00', 4], ['23:20', '07:05', 3],
    ];
    for (let i = 0; i < rows.length; i++) {
      const [bed, wake, quality] = rows[i];
      const date = addDays(today, i - 13);
      await svc.create(bed ? { date, bedTime: bed, wakeTime: wake, durationMin: nightMinutes(date, bed, wake), quality } : { date, quality });
    }
  });
  await page.waitForTimeout(900);

  // 1. Set the goal in Me > Customize > My goals (one step is 15 min).
  await go('/settings/settings');
  const sleepVal = async () => toMin(await page.locator('[data-testid=sleep-goal]').innerText());
  const start = await sleepVal();
  const steps = (goalMin - start) / 15;
  const btn = steps > 0 ? 'sleep-goal-plus' : 'sleep-goal-minus';
  for (let i = 0; i < Math.abs(steps); i++) await page.locator(`[data-testid=${btn}]`).click();
  await page.waitForTimeout(300);
  const set = await sleepVal();
  check(`customize goal set to ${goalMin} min`, set === goalMin, `(start ${start}, now ${set})`);
  await page.locator('[data-testid=customize-goals]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: path.join(OUT, `sleep-goal-customize-${engineName}-${form}-${theme}-${lang}-${ts()}.png`) });

  // 2. The Sleep page key reflects it; the chart has no stepper any more.
  await go('/sleep');
  const key = await page.locator('[data-testid=week-goal-key]').innerText();
  check(`sleep key shows goal ${goalMin} min`, toMin(key) === goalMin, `"${key.trim()}"`);
  check('sleep key has no stepper', (await page.locator('[data-testid=week-goal-plus], [data-testid=week-goal-minus]').count()) === 0);
  await page.locator('[data-testid=sleep-week]').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  check('no horizontal scroll on Sleep', overflow);
  await page.screenshot({ path: path.join(OUT, `sleep-goal-${engineName}-${form}-${theme}-${lang}-${ts()}.png`), fullPage: true });

  check('no page errors', errors.length === 0, errors.join(' | '));
} catch (e) {
  bad++;
  console.log(`FAIL exception: ${e.message.split('\n')[0]}`);
} finally {
  await browser.close();
}
console.log(bad ? `sleep-goal: FAILED ${bad}` : 'sleep-goal: ALL PASS');
process.exit(bad ? 1 : 0);
