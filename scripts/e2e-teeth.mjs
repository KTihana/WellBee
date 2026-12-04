// Teeth & gums e2e, headless Chromium + WebKit. Ticks steps (with time, per entry), untick, gum check, timer, add/remove step with Undo, product add, Today row,
// Calendar done item, dentist card. Saves phone (light + mono) and desktop screenshots in screenshots/. Usage: node scripts/e2e-teeth.mjs [baseUrl]
import { chromium, webkit } from 'playwright';
const BASE = process.argv[2] ?? 'http://localhost:3000', PIN = '246810';
let failed = false;
const ok = (c, m) => { if (!c) { failed = true; console.error('FAIL', m); } else console.log('ok  ', m); };
for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  const shot = async (page, n) => { await page.screenshot({ path: `screenshots/teeth-${n}-${name}.png`, fullPage: true }); };
  for (const [size, vp] of [['phone', { width: 390, height: 844 }], ['desk', { width: 1280, height: 800 }]]) {
    const ctx = await browser.newContext({ viewport: vp, hasTouch: size === 'phone' });
    const page = await ctx.newPage();
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
    if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
    const go = async (p) => { await page.goto(`${BASE}/#/${p}`); await page.waitForTimeout(700); };
    const tag = `${name} ${size}`;
    await go('teeth/today');
    ok(await page.locator('[data-testid^=teeth-][data-testid$=-step]').count() === 7, `${tag}: 7 default steps (2 + 2 + 3)`);
    const first = page.locator('[data-testid=teeth-am-step]').first();
    const rowH = () => page.locator('[data-testid=teeth-slot-am] .rt-steprow').first().evaluate((e) => Math.round(e.getBoundingClientRect().height));
    const h0 = await rowH();
    await first.click(); await page.waitForTimeout(500);
    ok(await first.getAttribute('aria-checked') === 'true', `${tag}: tap ticks the morning brush`);
    ok(await rowH() === h0, `${tag}: ticking does not resize the step row`);
    const bleed = page.locator('[data-testid=teeth-slot-am] [data-testid=teeth-bleed]').first();
    ok(await bleed.isVisible(), `${tag}: Bleeding? row shows once the brush is ticked`);
    await bleed.locator('[data-id=little]').click(); await page.waitForTimeout(400);
    ok(await bleed.locator('[data-id=little]').getAttribute('aria-pressed') === 'true', `${tag}: bleeding answer stored on the tick`);
    ok(await rowH() === h0, `${tag}: answering does not resize the step row`);
    await bleed.locator('[data-id=little]').click(); await page.waitForTimeout(300);
    ok(await bleed.locator('[data-id=little]').getAttribute('aria-pressed') === 'false', `${tag}: tapping again takes it back to unknown`);
    await first.click(); await page.waitForTimeout(500);
    ok(await first.getAttribute('aria-checked') === 'false', `${tag}: tap again unticks`);
    await first.click(); await page.waitForTimeout(400);
    for (const s of await page.locator('[data-testid=teeth-pm-step]').all()) { await s.click(); await page.waitForTimeout(250); }
    ok(await page.locator('[data-testid=teeth-pm-step][aria-checked=true]').count() === 3, `${tag}: evening steps ticked`);
    // answers on the steps, chips on the card
    await page.locator('[data-testid=teeth-slot-pm] [data-testid=teeth-bleed] [data-id=lot]').first().click(); await page.waitForTimeout(300);
    ok(await page.locator('[data-testid=teeth-bleed-answer][aria-pressed=true]').count() === 1, `${tag}: one bleeding answer`);
    ok(await page.locator('[data-testid=teeth-gum-answer]').count() === 0, `${tag}: no separate daily bleeding question`);
    await page.locator('[data-testid=teeth-gum-chip][data-id=tender]').click(); await page.waitForTimeout(300);
    ok(await page.locator('[data-testid=teeth-gum-chip][data-id=tender]').getAttribute('aria-pressed') === 'true', `${tag}: gum chip selected`);
    await shot(page, `today-${size}`);
    // timer
    await page.locator('[data-testid=teeth-timer-open]').click(); await page.waitForTimeout(300);
    ok((await page.locator('[data-testid=teeth-timer-clock]').innerText()) === '2:00', `${tag}: timer shows 2:00`);
    await page.locator('[data-testid=teeth-timer-start]').click(); await page.waitForTimeout(1500);
    ok((await page.locator('[data-testid=teeth-timer-clock]').innerText()) !== '2:00', `${tag}: timer counts down`);
    await shot(page, `timer-${size}`);
    await page.locator('[data-testid=teeth-timer-pause]').click();
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    // plan
    await go('teeth/plan');
    ok(await page.locator('[data-testid=teeth-routine]').count() === 3, `${tag}: three routine cards`);
    await page.locator('[data-testid=teeth-step-add]').first().click(); await page.waitForTimeout(600);
    await page.locator('[data-testid=teeth-step-option]').filter({ hasText: 'Between the teeth' }).first().click();
    await page.waitForTimeout(500);
    ok(await page.locator('[data-testid=teeth-plan-step]').count() === 8, `${tag}: a step was added to Morning`);
    await page.locator('[data-testid=teeth-plan-step]').first().click(); await page.waitForTimeout(300);
    await page.locator('[data-testid=teeth-step-remove]').click(); await page.waitForTimeout(400);
    ok(await page.locator('[data-testid=teeth-plan-step]').count() === 7, `${tag}: a step was removed`);
    await page.locator('.snack__action').first().click().catch(() => {}); await page.waitForTimeout(500);
    ok(await page.locator('[data-testid=teeth-plan-step]').count() === 8, `${tag}: Undo brought it back`);
    await page.locator('[data-testid=teeth-day]').last().evaluate((e) => e.click()); await page.waitForTimeout(400);
    ok(await page.locator('[data-testid=teeth-day-sheet]').count() === 1, `${tag}: a day opens`);
    await shot(page, `plan-${size}`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    // products
    await go('teeth/products');
    await shot(page, `products-${size}`);
    await page.locator('[data-testid=teeth-add]').click(); await page.waitForTimeout(500);
    await page.locator('[data-testid=prod-own]').click(); await page.waitForTimeout(300);
    await page.locator('[data-testid=prod-name]').fill('TePe interdental 0.6');
    await page.locator('[data-testid=prod-save]').click(); await page.waitForTimeout(700);
    ok(await page.locator('[data-testid=teeth-product][data-type=interdental]').count() === 1, `${tag}: product added with a guessed type`);
    // gums tab + guide
    await go('teeth/gums'); await shot(page, `gums-${size}`);
    await page.locator('[data-testid=teeth-dentist-add]').click(); await page.waitForTimeout(500);
    ok(await page.locator('[data-testid=checkup-card][data-specialty=dentist]').count() === 1, `${tag}: dentist is the Check-ups entry`);
    ok(await page.locator('[data-testid=checkup-done]').innerText().then((x) => /Done today/.test(x)), `${tag}: Gums dentist uses the Check-ups wording ("Done today")`);
    ok(await page.locator('[data-testid=checkup-atc]').count() === 1 && await page.locator('[data-testid=checkup-edit]').count() === 1, `${tag}: Add to calendar and edit are there`);
    const bY = async (s) => (await page.locator(s).first().boundingBox())?.y ?? 0;
    ok(Math.abs(await bY('[data-testid=checkup-done]') - await bY('[data-testid=checkup-atc] .atc__btn')) < 4, `${tag}: Done today and Add to calendar share a row`);
    await go('health/checkups');
    ok((await page.locator('body').innerText()).includes('Dentist'), `${tag}: the same entry is in Health > Check-ups`);
    await go('teeth/guide'); ok(await page.locator('[data-testid=teeth-guide-card]').count() === 10, `${tag}: ten guide cards`); await shot(page, `guide-${size}`);
    // Today
    await go('');
    ok(await page.locator('[data-testid=home-care-teeth]').count() === 1, `${tag}: Teeth row on Today`);
    await go('calendar'); ok((await page.locator('body').innerText()).includes('Teeth, evening'), `${tag}: finished evening shows in the Calendar`);
    await ctx.close();
  }
  await browser.close();
}
process.exit(failed ? 1 : 0);
