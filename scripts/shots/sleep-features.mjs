// Sleep features: caffeine heads-up toast, DNA chronotype nudge in "Why?", dream links in the insights card. HEADLESS ONLY.
// Usage: BROWSER=webkit node scripts/shots/sleep-features.mjs [phone|desktop] [light|night] [en|hr] [caffeine|chrono|chrono3|links|notes|editor|empty]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en', stage = 'caffeine'] = process.argv.slice(2);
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
const demo = stage.startsWith('chrono') ? '?dnaDemo=1' : ''; // HashRouter: the router's search params live after the #
const url = (hash) => `http://localhost:3000/${theme === 'mono' ? '?theme=mono' : ''}#${hash}${demo}`;
await page.goto(url('/sleep'), { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(600);
const shot = async (name) => { const f = path.join(OUT, `sleepf-${name}-${form}-${theme}-${lang}-${process.env.BROWSER ?? 'chromium'}-${ts()}.png`); await page.screenshot({ path: f, fullPage: !['caffeine', 'editor'].includes(stage) }); console.log('SHOT', f); };

const seedNights = (n) => page.evaluate(async (n) => {
  const { logService } = await import('/src/lib/log/index.ts');
  const { addDays } = await import('/src/lib/recurrence.ts');
  const { dayKey } = await import('/src/features/water/water.ts');
  const { nightMinutes } = await import('/src/lib/sleep.ts');
  const svc = logService('sleepLog'); const today = dayKey();
  for (let i = 0; i < n; i++) { const date = addDays(today, i - (n - 1)); await svc.create({ date, bedTime: '23:30', wakeTime: '07:30', durationMin: nightMinutes(date, '23:30', '07:30'), quality: 4 }); }
}, n);

if (stage === 'caffeine') {
  await page.goto(url('/')); await page.waitForTimeout(900);
  await page.evaluate(async () => {
    const { logFood } = await import('/src/features/nutrition/actions.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    await logFood({ date: dayKey(), time: '16:30', meal: 'snack', name: 'Coffee', grams: 200, nutrients: { kcal: 2, caffeine: 80 }, kcal: 2, source: 'manual' });
  });
  await page.waitForTimeout(500);
  const txt = await page.locator('[data-testid=toast]').textContent();
  check('toast has the heads-up', /15:00/.test(txt ?? ''), txt);
  await shot('toast');
  await page.waitForTimeout(6500);
  await page.evaluate(async () => {
    const { logFood } = await import('/src/features/nutrition/actions.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    await logFood({ date: dayKey(), time: '17:00', meal: 'snack', name: 'Espresso', grams: 30, nutrients: { kcal: 1, caffeine: 60 }, kcal: 1, source: 'manual' });
  });
  await page.waitForTimeout(400);
  const txt2 = await page.locator('[data-testid=toast]').textContent();
  check('once per day: second coffee has no heads-up', !/15:00/.test(txt2 ?? ''), txt2);
}
if (stage.startsWith('chrono')) {
  if (stage === 'chrono3') { await seedNights(3); await page.waitForTimeout(500); }
  await page.waitForTimeout(1500);
  await page.locator('[data-testid=win-lightsOut]').click(); await page.locator('[data-testid=win-wake]').click();
  await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-testid=sleep-window]')?.scrollIntoView());
  console.log('lights-out', await page.locator('[data-testid=win-lightsOut] .sleep-win__time').textContent());
  await shot(stage);
}
if (stage === 'links' || stage === 'notes') {
  // 28 synthetic nights: on a late-meal evening a dream is noted 7 times in 8, otherwise 1 in 4
  await page.evaluate(async () => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const { nightMinutes } = await import('/src/lib/sleep.ts');
    const today = dayKey(); const N = 28;
    for (let i = 0; i < N; i++) {
      const date = addDays(today, i - (N - 1)); const eve = addDays(date, -1);
      const late = i % 2 === 0;
      await logService('sleepLog').create({ date, bedTime: '23:30', wakeTime: '07:30', durationMin: nightMinutes(date, '23:30', '07:30'), quality: 4 });
      await logService('foodLog').create({ date: eve, time: late ? '22:15' : '18:30', meal: 'dinner', name: 'Pasta', grams: 200, nutrients: { kcal: 300 }, kcal: 300, source: 'manual' });
      if (late ? i % 8 !== 0 : i % 4 === 1) await logService('dreams').create({ date, text: 'Dream ' + i, title: i % 3 ? 'The sea' : 'A long hallway', lucid: false, tags: [] });
    }
  });
  await page.waitForTimeout(900);
  if (stage === 'links') { await page.evaluate(() => document.querySelector('[data-testid=sleep-insights]')?.scrollIntoView()); await page.locator('[data-testid=ins-why-toggle]').click(); await page.waitForTimeout(300); check('dream link shown', await page.locator('[data-testid=ins-dream-item]').count() >= 1); }
  else { await page.goto(url('/sleep/dreams')); await page.waitForTimeout(1200); check('pattern note shown', await page.locator('[data-testid=dream-note-pattern]').count() === 1); }
  await shot(stage);
}
if (stage === 'empty') { await page.waitForTimeout(500); await shot('empty'); }
if (stage === 'editor') {
  await page.evaluate(async () => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    await logService('sleepLog').create({ date: dayKey(), bedTime: '23:30', wakeTime: '07:30', durationMin: 480, quality: 4, awakenings: 2, rested: true, disturbances: ['heat'] });
  });
  await page.waitForTimeout(600);
  await page.locator('[data-testid=night-edit]').click(); await page.waitForTimeout(500);
  check('More is closed by default', await page.locator('[data-testid=sleep-details]').count() === 0);
  check('times visible', await page.locator('[data-testid=sleep-bed]').isVisible());
  await shot('editor-closed');
  await page.locator('[data-testid=night-more]').click(); await page.waitForTimeout(400);
  check('More opens', await page.locator('[data-testid=sleep-details]').count() === 1);
  await shot('editor-more');
}
console.log('page errors:', errors.length ? errors : 'none');
await browser.close();
process.exit(checks.every(Boolean) && !errors.length ? 0 : 1);
