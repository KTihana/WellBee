// E2E + screenshots: Hair care wash day shows the steps in the right order with one how-to line each, the step sheet has the full how-to, the Plan day sheet shows the same lines,
// "Why this order?" opens, the product Directions field overrides a line, and Guide me shows the how-to with an optional timer. Chromium + WebKit; phone light, phone mono, phone HR, desktop. HEADLESS ONLY.
// Usage: node scripts/e2e-hair-how.mjs [baseUrl] [--only=chromium|webkit] [--shots]   (dev server running; shots go to screenshots/hair-how-*)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const SHOTS = process.argv.includes('--shots');
const PIN = '246810';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const VIEWS = [['phone-light', 390, 844, 'light', 'en'], ['phone-mono', 390, 844, 'mono', 'en'], ['phone-hr', 390, 844, 'light', 'hr'], ['desktop', 1280, 800, 'light', 'en']];
const PRODUCTS = ['Scalp serum', 'Light styling cream', 'Silk leave-in', 'Hydrating conditioner', 'Gentle shampoo', 'Heat protect spray'];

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
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(800); };
async function addOwn(page, name) {
  await page.locator('[data-testid=hair-add]').click();
  await page.locator('[data-testid=prod-own]').click();
  await page.locator('#prod-name').fill(name);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
}

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  if (ONLY && ONLY !== engine) continue;
  for (const [vname, w, h, theme, lang] of VIEWS) {
    if (!SHOTS && vname !== 'phone-light' && vname !== 'phone-hr') continue;
    const tag = `${engine}/${vname}`;
    const browser = await launcher.launch({ headless: true });
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600 })).newPage();
    const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(OUT, `hair-how-${vname}-${engine}-${name}-${stamp}.png`), fullPage: name === 'today' }); };
    const hr = lang === 'hr';
    try {
      await page.goto(`${BASE}/?theme=${theme}#/haircare/products`, { waitUntil: 'networkidle' });
      if (hr) { await page.evaluate(() => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'hr' }, version: 0 }))); await page.reload({ waitUntil: 'networkidle' }); }
      await unlock(page); await page.waitForTimeout(600);
      await go(page, '/haircare/products');
      for (const n of PRODUCTS) await addOwn(page, n);

      // Plan: a wash day's sheet shows the same lines
      await go(page, '/haircare/plan');
      const wash = page.locator('[data-testid=hair-cell][data-kind=wash]').first();
      if (await wash.count()) {
        await wash.click(); await page.waitForSelector('[data-testid=hair-dayview]'); await page.waitForTimeout(500);
        const lines = await page.locator('[data-testid=hair-day-step-how]').allTextContents();
        const heads = await page.locator('[data-testid=hair-day-group]').allTextContents();
        ok(heads.length >= 2 && new Set(heads).size === heads.length, `${tag}: Plan day sheet groups steps by hair state (${heads.join(' | ')})`);
        ok(lines.length >= 3 && lines.every((l) => l.includes('·') && !/^(Wet|Damp|Dry|Mokra|Vlažna|Suha)\b/.test(l)), `${tag}: Plan day sheet shows a how-to line per step (${lines.length})`);
        await shot('daysheet');
        await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      } else ok(false, `${tag}: no wash day on the Plan`);

      // Today on a wash day ("When I wash")
      await page.locator('[data-testid=hair-wash-log]').click(); await page.waitForTimeout(600);
      await go(page, '/haircare/today');
      await page.locator('[data-testid=hair-step]').first().waitFor();
      const names = await page.locator('[data-testid=hair-step] .rt-step__name').allTextContents();
      const order = ['Gentle shampoo', 'Hydrating conditioner', 'Silk leave-in', 'Scalp serum', 'Heat protect spray', 'Light styling cream'];
      ok(JSON.stringify(names.filter((n) => order.includes(n))) === JSON.stringify(order), `${tag}: steps in wash order (${names.join(' > ')})`);
      const how = await page.locator('[data-testid=hair-step-how]').allTextContents();
      ok(how.length === names.length, `${tag}: every step has a how line (${how.length}/${names.length})`);
      console.log('   steps:', names.join(' > '));
      const first = how[names.indexOf('Gentle shampoo')];
      ok(hr ? first === 'vlasište · 1–2 min, zatim isperi' : first === 'scalp · 1–2 min, then rinse', `${tag}: shampoo line "${first}"`);
      const wantHeads = hr ? ['Pod tušem · mokra kosa', 'Nakon ručnika · vlažna kosa', 'Na suhu kosu'] : ['In the shower · wet hair', 'After the towel · damp hair', 'On dry hair'];
      const heads = await page.locator('[data-testid=hair-group]').allTextContents();
      ok(JSON.stringify(heads) === JSON.stringify(wantHeads), `${tag}: Today wash day headings (${heads.join(' | ')})`);
      const grp = await page.evaluate(() => [...document.querySelectorAll('[data-testid=hair-steps] > li')].map((li) => (li.matches('.rt-steps__group') ? 'H' : li.querySelector('[data-testid=hair-step]') ? 'S' : '-')).join(''));
      ok(/^(HS+)+(-)?$/.test(grp), `${tag}: every group has steps and headings are not repeated (${grp})`);
      const oneLine = await page.evaluate(() => [...document.querySelectorAll('[data-testid=hair-step-how]')].every((e) => getComputedStyle(e).whiteSpace === 'nowrap' && e.getBoundingClientRect().height < 24));
      ok(oneLine, `${tag}: how lines are clamped to one line`);
      // ticking never resizes the card
      const card = page.locator('[data-testid=hair-today]');
      const before = (await card.boundingBox()).height;
      await page.locator('[data-testid=hair-step]').first().click(); await page.waitForTimeout(500);
      ok(Math.abs((await card.boundingBox()).height - before) < 1, `${tag}: ticking a step does not change the card height`);
      await page.locator('[data-testid=hair-step]').first().click(); await page.waitForTimeout(300);
      await shot('today');

      // Products: each row carries its hair state
      await go(page, '/haircare/products');
      const shelfText = await page.locator('[data-testid=hair-shelf]').innerText().catch(() => '');
      ok(hr ? /Mokra|Vlažna|Suha/.test(shelfText) : /Wet|Damp|Dry/.test(shelfText), `${tag}: Products rows show the hair state`);
      await go(page, '/haircare/today');
      await page.locator('[data-testid=hair-step]').first().waitFor();

      // Why this order?
      await page.locator('[data-testid=hair-layer-why-toggle]').click(); await page.waitForTimeout(300);
      ok(await page.locator('[data-testid=hair-layer-why-text] li').count() >= 3, `${tag}: Why this order? lists the rules`);
      await shot('why');
      await page.locator('[data-testid=hair-layer-why-toggle]').click();

      // the full how-to in the step sheet (shampoo)
      await page.locator('[data-testid=hair-step]', { hasText: 'Gentle shampoo' }).locator('xpath=ancestor::li').locator('[data-testid=hair-step-open]').click();
      await page.locator('[data-testid=hair-step-howto]').waitFor(); await page.waitForTimeout(400);
      const rows = await page.locator('[data-testid^=hair-step-how-]').evaluateAll((els) => els.map((e) => e.getAttribute('data-testid')));
      ok(['state', 'where', 'amount', 'time', 'rinse', 'tip'].every((k) => rows.includes(`hair-step-how-${k}`)), `${tag}: step sheet has hair, where, amount, how long, rinse, tip`);
      ok((await page.locator('[data-testid=hair-step-how-src] a').count()) >= 1, `${tag}: sources are cited`);
      await shot('sheet');

      // product directions override the line (scalp serum: Edit product > More > Directions)
      await page.keyboard.press('Escape'); await page.waitForTimeout(400);
      await page.locator('[data-testid=hair-step]', { hasText: 'Scalp serum' }).locator('xpath=ancestor::li').locator('[data-testid=hair-step-open]').click();
      await page.locator('[data-testid=hair-step-edit-product]').click();
      await page.locator('[data-testid=hair-more]').click();
      await page.locator('[data-testid=hair-directions]').fill(hr ? 'Svaki dan, na vlasište' : 'Daily, on the scalp');
      await page.locator('[data-testid=hair-save]').click(); await page.waitForTimeout(900);
      const serumLine = (await page.locator('[data-testid=hair-step]', { hasText: 'Scalp serum' }).locator('[data-testid=hair-step-how]').textContent()) ?? '';
      ok(serumLine === (hr ? 'Svaki dan, na vlasište' : 'Daily, on the scalp'), `${tag}: product directions replace the line ("${serumLine}")`);

      // Guide me: the how-to on every step, an optional timer on the conditioner
      await page.locator('[data-testid=hair-guide]').click(); await page.locator('[data-testid=hair-guided]').waitFor(); await page.waitForTimeout(500);
      ok(await page.locator('[data-testid=hair-step-howto]').isVisible(), `${tag}: Guide me shows the how-to`);
      await shot('guided-shampoo');
      await page.locator('[data-testid=hair-next]').click(); await page.waitForTimeout(400);
      const gt = (await page.locator('[data-testid=hair-step-title]').textContent()) ?? '';
      ok(/conditioner|regenerator/i.test(gt), `${tag}: next step is the conditioner (${gt})`);
      const start = page.locator('[data-testid=hair-timer-start]');
      ok(await start.isVisible(), `${tag}: the leave-on step offers a timer`);
      await shot('guided-timer-offer');
      await start.click(); await page.waitForTimeout(1300);
      const left = (await page.locator('[data-testid=hair-timer-left]').textContent()) ?? '';
      ok(/^[01]:\d\d$/.test(left) && left !== '2:00', `${tag}: timer runs (${left})`);
      await shot('guided-timer');
    } catch (e) { ok(false, `${tag}: ${e.message.split('\n')[0]}`); await page.screenshot({ path: path.join(OUT, `hair-how-fail-${vname}-${engine}.png`) }).catch(() => {}); }
    await browser.close();
  }
}
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
