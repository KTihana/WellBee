// E2E: "Suggested for you" at the top of the shopping list (Nutrition > Inventory). Fresh profile (default vegetarian diet, autumn): D3, B12, algae omega-3 and the care basics show.
// Why? opens, Add to list moves a row onto the list, Not for me hides it, the "What should I buy?" quick action opens the list. WebKit + Chromium, phone, headless, own profile.
// Usage: node scripts/e2e-foryou.mjs [baseUrl]   (dev server running)    SHOTS=prefix saves phone shots (light + mono) and a desktop shot
import { chromium, webkit } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const SHOTS = process.env.SHOTS;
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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1200); };
const theme = (page, th) => page.evaluate(async (x) => { (await import('/src/store/settings.ts')).useSettings.getState().setTheme(x); }, th);
for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  try {
    await page.goto(`${BASE}/#/nutrition/inventory`, { waitUntil: 'networkidle' });
    await unlock(page); await page.waitForTimeout(800);
    // a winter day for the vitamin D rule is today (Oct-Apr); make sure it is not summer in the test
    await go(page, '/nutrition/inventory');
    const toggle = page.locator('[data-testid=foryou-toggle]');
    await toggle.waitFor({ timeout: 8000 });
    ok(/Suggested for you \(\d+\)|Predloženo za tebe \(\d+\)/.test(await toggle.innerText()), `${engine}: the group shows "Suggested for you (N)" collapsed`);
    ok((await page.locator('[data-testid=foryou-item]').count()) === 0, `${engine}: collapsed by default`);
    await toggle.tap();
    const rows = page.locator('[data-testid=foryou-item]');
    ok((await rows.count()) >= 2, `${engine}: rows show (${await rows.count()})`);
    ok(/vitamin d|b12/i.test((await rows.first().innerText())), `${engine}: health needs come first (${(await rows.first().innerText()).split('\n')[0]})`);
    ok(/General guidance|Opće smjernice/.test(await page.locator('[data-testid=foryou-footer]').innerText()), `${engine}: the quiet footer line`);
    const b12 = rows.filter({ hasText: /B12/ });
    await b12.locator('[data-testid=foryou-why]').tap();
    ok(/nhs\.uk/.test(await b12.locator('[data-testid=foryou-reasons]').innerHTML()) && (await b12.locator('[data-testid=foryou-reasons] p').count()) >= 2, `${engine}: Why? opens reasons and a source link`);
    if (SHOTS) { await page.screenshot({ path: `${SHOTS}-${engine}-phone-light.png`, fullPage: true }); }
    const before = await rows.count();
    await b12.locator('[data-testid=foryou-add]').tap(); await page.waitForTimeout(900);
    ok((await rows.count()) === before - 1 && (await rows.filter({ hasText: /B12/ }).count()) === 0, `${engine}: Add to list moves it out of the suggestions`);
    ok((await page.locator('[data-testid=list-item]').filter({ hasText: /B12/ }).count()) === 1, `${engine}: and onto the shopping list`);
    const first = rows.first();
    const gone = (await first.getAttribute('data-id'));
    await first.locator('[data-testid=foryou-hide]').tap(); await page.waitForTimeout(500);
    ok((await page.locator(`[data-testid=foryou-item][data-id="${gone}"]`).count()) === 0, `${engine}: Not for me hides ${gone}`);
    await page.reload({ waitUntil: 'networkidle' }); await unlock(page); await page.waitForTimeout(1200);
    await page.locator('[data-testid=foryou-toggle]').tap();
    ok((await page.locator(`[data-testid=foryou-item][data-id="${gone}"]`).count()) === 0, `${engine}: it stays hidden after a reload`);
    // quick action
    await go(page, '/');
    await page.locator('button.search-btn').first().click();
    await page.locator('input.search__input').fill('what should I buy');
    await page.waitForTimeout(500);
    await page.locator('input.search__input').press('Enter'); await page.waitForTimeout(1200);
    ok(/nutrition\/inventory/.test(page.url()) && (await page.locator('[data-testid=foryou-item]').count()) > 0, `${engine}: "What should I buy?" opens the group (${page.url().split('#')[1]})`);
    if (SHOTS) {
      await theme(page, 'mono'); await page.reload({ waitUntil: 'networkidle' }); await unlock(page); await go(page, '/nutrition/inventory?suggest=1');
      await page.locator('[data-testid=foryou-why]').first().tap(); await page.waitForTimeout(300);
      await page.screenshot({ path: `${SHOTS}-${engine}-phone-mono.png`, fullPage: true });
    }
    if (SHOTS && engine === 'chromium') {
      await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(600);
      await page.screenshot({ path: `${SHOTS}-desktop.png`, fullPage: true });
    }
    ok(errors.length === 0, `${engine}: no page errors ${errors.join(' | ')}`);
  } catch (e) { ok(false, `${engine}: ${e.message}`); }
  await browser.close();
}
console.log(fails ? `${fails} failed` : 'all ok');
process.exit(fails ? 1 : 0);
