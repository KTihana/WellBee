// E2E: set the daily calorie goal from Nutrition (2,000), Today and Nutrition show it; log a workout -> "+ from workout" on both;
// remove the workout -> bonus gone; Back to automatic with Undo. Also takes the phone/desktop shots when SHOTS=1. WebKit + Chromium. Headless.
// Usage: node scripts/e2e-calories.mjs [baseUrl]   (dev server running)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const SHOTS = process.env.SHOTS === '1';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); };
const stamp = (process.env.THEME ?? 'light') + '-' + new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(`${BASE}/#/nutrition${process.env.THEME ? `?theme=${process.env.THEME}` : ''}`, { waitUntil: 'networkidle' });
    await unlock(page); await page.waitForTimeout(1000);
    await go(page, '/nutrition');
    const row = page.locator('[data-testid=cal-row]');
    await row.waitFor({ timeout: 8000 });
    const h0 = (await page.locator('[data-testid=summary]').boundingBox()).height;
    ok((await row.innerText()).includes('Daily calories'), `${engine}: the row says Daily calories (automatic)`);
    // open the sheet, step +50 twice from the suggestion, type 2000, save
    await row.tap();
    await page.locator('[data-testid=cal-sheet]').waitFor();
    ok((await page.locator('[data-testid=cal-suggested]').innerText()).includes('Suggested for you'), `${engine}: sheet shows the suggestion`);
    // no height/weight yet: EFSA age figure and the small prompt; adding both makes the suggestion personal and much lower
    const before = await page.locator('[data-testid=cal-suggested]').innerText();
    ok(await page.locator('[data-testid=cal-body]').isVisible(), `${engine}: prompt to add height and weight (${before})`);
    await page.locator('[data-testid=cal-cm]').fill('158'); await page.locator('[data-testid=cal-kg]').fill('50');
    await page.locator('[data-testid=cal-body-add]').tap(); await page.waitForTimeout(700);
    const after = await page.locator('[data-testid=cal-suggested]').innerText();
    ok(!(await page.locator('[data-testid=cal-body]').isVisible()) && Number(after.replace(/\D/g, '')) < 1700, `${engine}: suggestion for 158 cm / 50 kg is personal (${after})`);
    await page.locator('[data-testid=cal-why]').tap();
    ok(/158 cm, 50 kg/.test(await page.locator('[data-testid=cal-why-text]').innerText()), `${engine}: Why? shows the numbers in words`);
    await page.locator('[data-testid=cal-why]').tap();
    const autoCap = await page.locator('.summary__caption').innerText();
    const start = Number((await page.locator('[data-testid=cal-input]').inputValue()).replace(/\D/g, ''));
    await page.locator('[data-testid=cal-plus]').tap();
    ok(Number((await page.locator('[data-testid=cal-input]').inputValue()).replace(/\D/g, '')) === (Math.floor(start / 50) + 1) * 50, `${engine}: + steps by 50`);
    await page.locator('[data-testid=cal-input]').fill('1100');
    ok(await page.locator('[data-testid=cal-note]').getAttribute('data-low') !== null, `${engine}: gentle low note at 1,100`);
    if (SHOTS) { await mkdir('screenshots', { recursive: true }); await page.screenshot({ path: `screenshots/calories-sheet-low-${engine}-${stamp}.png` }); }
    await page.locator('[data-testid=cal-input]').fill('2000');
    ok(await page.locator('[data-testid=cal-note]').getAttribute('data-low') === null, `${engine}: no low note at 2,000`);
    if (SHOTS) await page.screenshot({ path: `screenshots/calories-sheet-${engine}-phone-${stamp}.png` });
    await page.locator('[data-testid=cal-save]').tap(); await page.waitForTimeout(500);
    ok((await page.locator('.summary__caption').innerText()).includes('2,000'), `${engine}: Nutrition shows 2,000 (${await page.locator('.summary__caption').innerText()})`);
    ok((await row.innerText()).includes('Your daily calories'), `${engine}: row marks it as hers`);
    ok(Math.abs((await page.locator('[data-testid=summary]').boundingBox()).height - h0) < 1, `${engine}: summary card did not change height`);
    await go(page, '/');
    const today = page.locator('[data-testid=today-summary]');
    await today.waitFor({ timeout: 8000 });
    // the ring max is not text; check the kcal-left number: 2,000 - eaten(0)
    ok((await today.innerText()).replace(/\D/g, '').startsWith('2000'), `${engine}: Today ring shows 2,000 left (${(await today.innerText()).replace(/\n/g, ' ')})`);
    // log a 60 min strength workout (60 kg unknown -> 60 kg): 150 kcal allowance
    await page.evaluate(async () => {
      const log = await import('/src/lib/log/index.ts');
      const d = new Date(); const p = (n) => String(n).padStart(2, '0');
      await log.logService('workouts').create({ date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, durationMin: 60, kind: 'strength', title: 'Test lift', exercises: [], kcalBurned: 300 });
    });
    await page.waitForTimeout(800);
    ok((await page.locator('[data-testid=kcal-bonus]').innerText()).includes('2,000 + 150'), `${engine}: Today shows "2,000 + 150 from workout"`);
    await go(page, '/nutrition');
    ok((await page.locator('[data-testid=cal-bonus]').innerText()).includes('2,000 + 150'), `${engine}: Nutrition shows "2,000 + 150 from workout"`);
    ok((await page.locator('.summary__caption').innerText()).includes('2,150'), `${engine}: target is the total 2,150`);
    ok(Math.abs((await page.locator('[data-testid=summary]').boundingBox()).height - h0) < 1, `${engine}: card height unchanged with a workout`);
    await page.locator('[data-testid=why-toggle]').tap();
    ok(/about half/.test(await page.locator('[data-testid=why-workout]').innerText()), `${engine}: Why? explains the half`);
    await page.locator('[data-testid=why-toggle]').tap();
    if (SHOTS) await page.screenshot({ path: `screenshots/calories-summary-${engine}-phone-${stamp}.png` });
    // remove the workout -> bonus gone
    await page.evaluate(async () => {
      const log = await import('/src/lib/log/index.ts');
      const all = await log.logService('workouts').list(); for (const w of all) await log.logService('workouts').remove(w.id);
    });
    await page.waitForTimeout(800);
    ok((await page.locator('[data-testid=cal-bonus]').innerText()).trim() === '', `${engine}: bonus gone after the workout is removed`);
    // back to automatic with Undo
    await row.tap();
    await page.locator('[data-testid=cal-auto]').tap(); await page.waitForTimeout(500);
    ok((await page.locator('.summary__caption').innerText()) === autoCap, `${engine}: back to automatic (${autoCap})`);
    await page.locator('.snack__action').first().tap().catch(() => {}); await page.waitForTimeout(500);
    ok((await page.locator('.summary__caption').innerText()).includes('2,000'), `${engine}: Undo restores 2,000`);
    // desktop shot
    if (SHOTS) {
      await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(500);
      await row.tap(); await page.locator('[data-testid=cal-sheet]').waitFor();
      await page.screenshot({ path: `screenshots/calories-sheet-${engine}-desktop-${stamp}.png` });
      await page.keyboard.press('Escape'); await page.waitForTimeout(300);
      await page.screenshot({ path: `screenshots/calories-summary-${engine}-desktop-${stamp}.png` });
    }
    ok(errors.length === 0, `${engine}: no page errors ${errors.join('|')}`);
  } catch (e) { ok(false, `${engine}: ${e.message.split('\n')[0]}`); }
  await browser.close();
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
