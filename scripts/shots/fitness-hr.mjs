// Fitness in Croatian over records seeded in English (stored English names must display translated). HEADLESS ONLY.
// Usage: node scripts/shots/fitness-hr.mjs [chromium|webkit] [light|mono]   (defaults: both x both)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [bArg, tArg] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
let bad = 0;
const check = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const ENGLISH = /Leg day|Full body|Knee-safe|Easy walk|Incline treadmill|Goblet squat|Hip thrust|Romanian deadlift|Calf raise|Bodyweight squat|Glute bridge|Brisk walk/;

for (const bname of bArg ? [bArg] : ['chromium', 'webkit']) for (const theme of tArg ? [tArg] : ['light', 'mono']) {
  const browser = await (bname === 'webkit' ? webkit : chromium).launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const q = theme === 'mono' ? '?theme=mono' : '';
  const base = `http://localhost:3000/${q}`;
  const setLang = (l) => page.evaluate((x) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: x }, version: 0 })), l);
  const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  const unlock = async () => {
    if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 2500 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
    else if (await page.locator('.keypad__key').first().waitFor({ timeout: 1500 }).then(() => true, () => false)) { await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 1500 }).then(() => true, () => false)) await later.click();
  };
  const go = async (hash, wait = 900) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(wait); if (await page.locator('.lock .keypad__key').first().isVisible().catch(() => false)) { await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForTimeout(wait); } };
  const shot = async (n) => { const hide = await page.addStyleTag({ content: '.snack,.toast-host{visibility:hidden!important}' }); const f = path.join(OUT, `fit-hr-${n}-${bname}-${theme}-${stamp}.png`); await page.screenshot({ path: f }); await hide.evaluate((e) => e.remove()); console.log('SHOT', f); };
  const noEnglish = async (n) => { const t = await page.locator('body').innerText(); const m = ENGLISH.exec(t); check(`${bname}/${theme} ${n}: no English fitness names`, !m, m?.[0] ?? ''); };

  // 1. seed and log one workout in English
  await page.goto(`${base}#/fitness/today`, { waitUntil: 'networkidle' });
  await setLang('en');
  await page.reload({ waitUntil: 'networkidle' }); await unlock();
  await page.locator('[data-testid=fit-hero-name]').waitFor({ timeout: 20000 });
  check(`${bname}/${theme} seeded in English`, /Leg day|Full body/.test(await page.locator('[data-testid=fit-hero-name]').innerText()));
  await page.locator('[data-testid=fit-start]').click(); await page.waitForURL(/\/live\//); await page.waitForTimeout(800);
  for (let g = 0; g < 30; g++) {
    const sets = page.locator('[data-testid=live-set]'); const n = await sets.count();
    for (let i = 0; i < n; i++) { const t = sets.nth(i).locator('[data-testid=live-tick]'); if ((await t.getAttribute('aria-pressed')) === 'true') continue; await sets.nth(i).locator('[data-testid=live-kg]').fill('30'); await t.click(); await page.waitForTimeout(40); }
    const next = page.locator('[data-testid=live-ex-row]:not([data-done])').first(); if (!(await next.count())) break; await next.click(); await page.waitForTimeout(150);
  }
  await page.locator('[data-testid=live-finish]').click(); await page.waitForTimeout(500); await page.screenshot({ path: path.join(OUT, 'fit-hr-debug.png') }); await page.locator('[data-testid=live-done]').click({ timeout: 5000 }); await page.waitForTimeout(800);

  // 2. switch to Croatian (stored records stay English)
  await setLang('hr');
  await page.reload({ waitUntil: 'networkidle' }); await unlock(); await page.waitForTimeout(800);
  await go('/fitness/today' + q); await page.locator('[data-testid=fit-hero-name]').waitFor(); await noEnglish('overview'); await shot('overview');
  await go('/fitness/plan' + q); await noEnglish('routines'); await shot('routines');
  await page.locator('[data-testid=fit-routine-schedule]').first().click(); await page.waitForTimeout(500); await noEnglish('schedule'); await shot('schedule');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await go('/fitness/routine/starter-leg' + q, 1200); await noEnglish('builder'); await shot('builder');
  await go('/fitness/progress' + q, 1200); await noEnglish('progress'); await shot('progress');
  await go('/' + q.replace('?', '?'), 1200); await page.locator('.plan').first().scrollIntoViewIfNeeded().catch(() => {}); await noEnglish('today'); await shot('today-plan');
  await go('/calendar' + q, 1200); await noEnglish('calendar'); await shot('calendar-day');
  await go('/fitness/today' + q, 900); await page.locator('[data-testid=fit-start]').click(); await page.waitForURL(/\/live\//); await page.waitForTimeout(900);
  await noEnglish('live'); await shot('live');
  await browser.close();
}
console.log(bad ? `${bad} FAILED` : 'ALL PASS');
process.exit(bad ? 1 : 0);
