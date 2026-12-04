// Croatian phone shots. HEADLESS ONLY. Usage: node scripts/shots/hr.mjs [chromium|webkit] [light|mono|...]  (default: both engines, light = Sunset)
// 390x844, lang hr, ?dnaDemo=1, seeded cycle/mood/sleep. Saves screenshots/hr-<page>-<theme>-<browser>-<ts>.png for every main page and the setup flow.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [bArg, theme = 'light'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const ts = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
const PAGES = [['today', ''], ['calendar', 'calendar'], ['diary', 'nutrition/diary'], ['recipes', 'nutrition/recipes'], ['inventory', 'nutrition/inventory'], ['supplements', 'nutrition/supplements'],
  ['sleep', 'sleep'], ['cycle', 'cycle'], ['skincare', 'skincare'], ['haircare', 'haircare'], ['me-customize', 'settings/settings'], ['me-dna', 'dna'], ['me-labs', 'health/labs'], ['me-connections', 'me/connections'], ['me-settings', 'settings/settings'],
  ['fitness-overview', 'fitness/overview'], ['fitness-routines', 'fitness/routines'], ['fitness-progress', 'fitness/progress'], ['cycle-history', 'cycle/history'], ['calendar-routines', 'calendar/routines'], ['dreams', 'sleep/dreams']];
for (const bn of bArg ? [bArg] : ['chromium', 'webkit']) {
  const browser = await (bn === 'webkit' ? webkit : chromium).launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2, locale: 'hr-HR' })).newPage();
  await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'hr' }, version: 0 })), 'hr');
  await page.goto(`http://localhost:3000/?theme=${theme}&dnaDemo=1#/`, { waitUntil: 'networkidle' });
  const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  const shot = async (name) => { const f = path.join(OUT, `hr-${name}-${theme}-${bn}-${ts}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('SHOT', f); };
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) {
    await shot('lock'); await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle');
  }
  if (await page.locator('[data-testid=setup-later]').waitFor({ timeout: 2500 }).then(() => true, () => false)) {
    for (let i = 0; i < 8; i++) {
      await page.waitForTimeout(300); await shot(`setup-${i + 1}`);
      const next = page.locator('.setup__nav .ui-btn--primary').first();
      if (!(await next.isVisible().catch(() => false))) break;
      await next.click().catch(() => {});
    }
    await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(400);
    const later = page.locator('[data-testid=setup-later]'); if (await later.isVisible().catch(() => false)) await later.click();
  }
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    const { logService } = await import('/src/lib/log/index.ts'); const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts'); const { nightMinutes } = await import('/src/lib/sleep.ts');
    const today = dayKey(); let off = 18; const starts = [off];
    for (const g of [28, 29, 27, 28]) { off += g; starts.push(off); }
    for (const o of starts) { const start = addDays(today, -o); await logService('periods').create({ start, end: addDays(start, 4) }); }
    const lv = ['great', 'good', 'okay', 'low', 'rough'];
    for (let i = -12; i <= 0; i++) await logService('moodLog').create({ date: addDays(today, i), time: '20:00', mood: lv[(i + 12) % 5], colour: '#ffd66b', tags: [], ...(i === 0 ? { stress: 3 } : {}) });
    for (let i = 0; i < 7; i++) { const date = addDays(today, -i); await logService('sleepLog').create({ date, bedTime: '23:10', wakeTime: '07:00', durationMin: nightMinutes(date, '23:10', '07:00'), quality: 3 }); }
  });
  await page.waitForTimeout(900);
  for (const [name, r] of PAGES) {
    await page.evaluate(() => { location.hash = '#/cycle/history'; }); await page.waitForTimeout(200);
    await page.evaluate((h) => { location.hash = h; }, `#/${r}`);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(1400);
    const over = await page.evaluate(() => ({ x: document.documentElement.scrollWidth - innerWidth, cut: [...document.querySelectorAll('.shell__main :is(button,a,.seg__btn,.chip,.pill,h1,h2,h3,.ui-card__title,.nav__label,label)')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && e.clientWidth > 0).map((e) => (e.textContent || '').trim().slice(0, 30)).slice(0, 5) }));
    if (over.x > 0 || over.cut.length) console.log(`WARN ${bn} ${name}: horizontal overflow ${over.x}px, clipped: ${over.cut.join(' | ')}`);
    await shot(name);
  }
  // live workout: start the routine from the Fitness hero, shoot the first screen
  await page.evaluate(() => { location.hash = '#/fitness/today'; }); await page.waitForTimeout(1200);
  if (await page.locator('[data-testid=fit-start]').first().isVisible().catch(() => false)) {
    await page.locator('[data-testid=fit-start]').first().click(); await page.waitForURL(/\/live\//, { timeout: 5000 }).catch(() => {}); await page.waitForTimeout(1200);
    await shot('live-workout');
  } else console.log('WARN no fit-start on Fitness');
  await browser.close();
}
