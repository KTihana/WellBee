// Screenshots of the Calendar's routine sheet: phone light + mono (skin evening, workout), desktop. Headless chromium, own profile.
// Usage: node scripts/shots/cal-routine.mjs [baseUrl]   -> screenshots/cal-routine-*.png
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
mkdirSync('screenshots', { recursive: true });
async function unlock(page) {
  const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.locator('.lock').waitFor({ timeout: 8000 }).catch(() => {});
  if (await page.locator('.lock').isVisible()) {
    const create = await page.locator('[data-testid=create-pin]').isVisible();
    await pin(); if (create) { await page.waitForTimeout(300); await pin(); }
    await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 });
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  }
}
const browser = await chromium.launch({ headless: true });
for (const [name, w, h, theme] of [['phone-light', 390, 844, ''], ['phone-mono', 390, 844, 'mono'], ['desktop', 1280, 800, '']]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/${theme ? `?theme=${theme}` : ''}#/calendar`, { waitUntil: 'networkidle' });
  await unlock(page); await page.waitForTimeout(800);
  const today = await page.evaluate(async () => {
    const log = await import('/src/lib/log/index.ts');
    const { putOnToday } = await import('/src/features/skincare/actions.ts');
    const { itemFromRoutine } = await import('/src/lib/routines.ts');
    const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    for (const [n, t] of [['Gentle cleanser', 'cleanser'], ['Daily moisturiser', 'moisturiser'], ['Daily sunscreen SPF 50', 'spf'], ['Niacinamide serum', 'niacinamide']]) await log.logService('skinShelf').create({ name: n, type: t });
    await putOnToday(true);
    const r = (await log.logService('routines').create({ kind: 'workout', name: 'Leg day', steps: [{ id: 'e1', title: 'Squat', sets: 3, reps: 8, weightKg: 40 }, { id: 'e2', title: 'Lunge', sets: 3, reps: 10 }, { id: 'e3', title: 'Plank', sets: 3, reps: 40 }] })).record;
    await log.logService('calendarItems').create({ ...itemFromRoutine(r, day), time: '18:00' });
    return day;
  });
  await page.evaluate((d) => { location.hash = `/calendar?view=day&date=${d}`; }, today); await page.waitForTimeout(900);
  const open = async (re, file) => {
    await page.locator('[data-testid=cal-occ]', { hasText: re }).first().locator('[data-testid=cal-open]').click();
    await page.locator('[data-testid=cal-routine]').waitFor({ timeout: 6000 }); await page.waitForTimeout(700);
    await page.locator('[data-testid=cal-routine-steps] [data-testid=cal-routine-step], .fit-ex').first().click(); await page.waitForTimeout(500);
    await page.screenshot({ path: `screenshots/cal-routine-${name}-${file}.png` });
    await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  };
  await open(/Evening|Večer/, 'skin');
  await open(/Leg day/, 'fit');
  await ctx.close();
}
await browser.close();
console.log('done');
