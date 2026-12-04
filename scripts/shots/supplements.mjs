// NOTE (2026-11-12): the starter stack is no longer pre-filled (only what she has is listed); step 1 below is stale. scripts/shots/supp-owned.mjs covers the owned/recommended behaviour.
// E2E + screenshots for Nutrition > Supplements. HEADLESS only (Chromium and WebKit; phone 390x844 in Sunset, Lavender and Mono; desktop 1280x800).
// Shots: default stack, ticked, All taken, edit sheet + Why, low stock -> on the shopping list, bought -> refill, pregnancy flags, DNA demo chips, Croatian.
// Usage: node scripts/shots/supplements.mjs [baseUrl] [--only=chromium|webkit] [--view=phone-sunset]   (dev server running; screenshots go to screenshots/supplements-*)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const ONLY = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
const VIEW = process.argv.find((a) => a.startsWith('--view='))?.slice(7);
const PIN = '246810';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };

const VIEWS = [['phone-sunset', 390, 844, 'light'], ['phone-lavender', 390, 844, 'lavender'], ['phone-mono', 390, 844, 'mono'], ['desktop', 1280, 800, 'light']].filter(([n]) => !VIEW || n === VIEW);

for (const [engName, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  if (ONLY && ONLY !== engName) continue;
  for (const [vname, w, h, theme] of VIEWS) {
    const tag = `${engName}/${vname}`;
    const browser = await engine.launch({ headless: true });
    const phone = w < 600;
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: phone && engName === 'chromium' });
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const shot = async (name) => { const f = path.join(OUT, `supplements-${name}-${engName}-${vname}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f); };
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    const go = async (hash) => { if (await page.locator('.lock').isVisible().catch(() => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); } await page.evaluate(() => { location.hash = '#/calendar'; }); await page.waitForTimeout(250); await page.evaluate((x) => { location.hash = x; }, hash); await page.waitForTimeout(900); };
    // the count as shown on the row ("8 left"); reads the UI, never module state (a second module instance would be locked)
    const qty = async (name) => { const m = (await page.locator('[data-testid=supp-row]', { hasText: name.split(' ')[0] }).innerText()).match(/(\d+) (?:left|ostalo)/); return m ? Number(m[1]) : null; };
    const row = (name) => page.locator('[data-testid=supp-row]', { hasText: name });
    const undo = async () => { await page.locator('[data-testid=toast]').getByText('Undo', { exact: true }).click(); await page.waitForTimeout(800); };
    let last = 'start';
    try {
      await page.goto(`${BASE}/?theme=${theme}#/`, { waitUntil: 'networkidle' });
      if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
      const later = page.locator('[data-testid=setup-later]');
      if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
      await page.waitForTimeout(1200);

      // 1. Default stack: pre-filled (D3+K2, omega-3 with food; magnesium in the evening), nothing asked.
      last = 'default';
      await go('#/nutrition/supplements');
      await page.locator('[data-testid=supplements]').waitFor();
      await page.locator('[data-testid=supp-row]').first().waitFor({ timeout: 8000 });
      if ((await page.locator('[data-testid=supp-row]').count()) !== 3) fail(`${tag}: default stack should have 3 rows`);
      for (const n of ['Vitamin D3 + K2', 'Omega-3', 'Magnesium glycinate']) if (!(await row(n).count())) fail(`${tag}: ${n} missing`);
      if (!/With food/.test(await page.locator('[data-testid=supp-group-food]').innerText()) || !(await page.locator('[data-testid=supp-group-evening]').count())) fail(`${tag}: groups wrong`);
      if (!/0\/3/.test(await page.locator('[data-testid=supp-progress]').innerText())) fail(`${tag}: progress should be 0/3`);
      await shot('1-default');

      // 2. One tap ticks, again unticks.
      last = 'tick';
      const d3 = row('Vitamin D3 + K2');
      await d3.locator('.ui-check').click(); await page.waitForTimeout(500);
      if ((await d3.getAttribute('data-taken')) !== '1' || !/1\/3/.test(await page.locator('[data-testid=supp-progress]').innerText())) fail(`${tag}: tick did not register`);
      await shot('2-ticked');
      await d3.locator('.ui-check').click(); await page.waitForTimeout(500);
      if ((await d3.getAttribute('data-taken')) !== '0') fail(`${tag}: second tap did not untick`);
      await d3.locator('.supp-row__main').click(); await page.waitForTimeout(500); // the text ticks too
      if ((await d3.getAttribute('data-taken')) !== '1') fail(`${tag}: tapping the name did not tick`);

      // 3. All taken (With food group) + Undo; the evening group stays open.
      last = 'all';
      await d3.locator('.ui-check').click(); await page.waitForTimeout(400);
      await page.locator('[data-testid=supp-group-food] [data-testid=supp-all]').click(); await page.waitForTimeout(600);
      if (!/2\/3/.test(await page.locator('[data-testid=supp-progress]').innerText())) fail(`${tag}: All taken did not tick the group`);
      if (!(await page.locator('[data-testid=supp-group-food] [data-testid=supp-undo-all]').count())) fail(`${tag}: button did not become Undo`);
      await shot('3-all-taken');
      await undo();
      if (!/0\/3/.test(await page.locator('[data-testid=supp-progress]').innerText())) fail(`${tag}: Undo did not clear the group`);
      await page.locator('[data-testid=supp-group-evening] [data-testid=supp-all]').click(); await page.waitForTimeout(500);
      await page.locator('[data-testid=supp-group-evening] [data-testid=supp-undo-all]').click(); await page.waitForTimeout(500); // the button itself undoes
      if (!/0\/3/.test(await page.locator('[data-testid=supp-progress]').innerText())) fail(`${tag}: group Undo button failed`);

      // 4. Edit sheet: optional pill count behind the row, Why? with its source.
      last = 'sheet';
      await row('Magnesium').locator('[data-testid=supp-edit]').click();
      await page.locator('[data-testid=supp-sheet][open]').waitFor(); await page.waitForTimeout(300);
      await page.locator('[data-testid=supp-why-toggle]').click(); await page.waitForTimeout(200);
      if (!/wellness guide/i.test(await page.locator('[data-testid=supp-why-body]').innerText())) fail(`${tag}: Why? has no source`);
      await shot('4-sheet-why');
      await page.locator('[data-testid=supp-count]').fill('8');
      await page.locator('[data-testid=supp-pack]').fill('60');
      await page.locator('[data-testid=supp-save]').click(); await page.waitForTimeout(600);
      if ((await qty('Magnesium glycinate')) !== 8) fail(`${tag}: count not saved`);

      // 5. Low stock: 8 left, no list; one tick = 7 = about a week: on the list once; untick puts the pill back and the entry stays single.
      last = 'low';
      if ((await qty('Magnesium glycinate')) !== 8) fail(`${tag}: count should be 8`);
      await go('#/nutrition/inventory');
      if (/Magnesium/.test(await page.locator('[data-testid=shopping]').innerText())) fail(`${tag}: listed too early`);
      await go('#/nutrition/supplements');
      await row('Magnesium').locator('.ui-check').click(); await page.waitForTimeout(700); // 7 left
      if ((await qty('Magnesium glycinate')) !== 7) fail(`${tag}: tick did not count down`);
      if (!(await page.locator('[data-testid=supp-low]').count())) fail(`${tag}: no Low badge`);
      if (!(await page.locator('[data-testid=toast]', { hasText: /running low/ }).isVisible().catch(() => false))) fail(`${tag}: no list toast`);
      await shot('5-low');
      await row('Magnesium').locator('.ui-check').click(); await page.waitForTimeout(600); // untick: 8, still one entry (listed this spell)
      if ((await qty('Magnesium glycinate')) !== 8) fail(`${tag}: untick did not give the pill back`);
      await row('Magnesium').locator('.ui-check').click(); await page.waitForTimeout(700); // tick again: 7, no duplicate
      // one shopping list (Inventory): the supplement is on it once, and Supplements has no second list
      await go('#/nutrition/supplements');
      if (await page.locator('[data-testid=supp-shopping]').count()) fail(`${tag}: a second shopping list is back on Supplements`);
      await go('#/nutrition/inventory');
      const listed = (await page.locator('[data-testid=list-item]', { hasText: 'Magnesium' }).count());
      if (listed !== 1) fail(`${tag}: Magnesium on the list ${listed}x (want 1)`);
      await page.locator('[data-testid=shopping]').scrollIntoViewIfNeeded();
      await shot('6-on-list');

      // 6. Bought: leaves the list, the row offers +60, one tap refills.
      last = 'refill';
      // the toast and tab bar cover the list's bottom: click the real input directly
      await page.locator('[data-testid=list-item]', { hasText: 'Magnesium' }).locator('.ui-check input').dispatchEvent('click'); await page.waitForTimeout(600);
      if (await page.locator('[data-testid=list-item]', { hasText: 'Magnesium' }).count()) fail(`${tag}: bought item still on the list`);
      await go('#/nutrition/inventory');
      if (/Magnesium/.test(await page.locator('[data-testid=stock]').innerText())) fail(`${tag}: supplement showed up as food stock`);
      await go('#/nutrition/supplements');
      const rf = page.locator('[data-testid=supp-refill]');
      await rf.waitFor({ timeout: 4000 });
      if (!/\+60/.test(await rf.innerText())) fail(`${tag}: refill label ${await rf.innerText()}`);
      await shot('7-bought-refill');
      await rf.click(); await page.waitForTimeout(600);
      if ((await qty('Magnesium glycinate')) !== 67) fail(`${tag}: refill did not add the pack (${await qty('Magnesium glycinate')})`);
      if (await page.locator('[data-testid=supp-refill]').count() || await page.locator('[data-testid=supp-low]').count()) fail(`${tag}: refill/low still shown after refill`);
      await shot('8-refilled');

      // 7. + Add your own and a one-tap suggestion.
      last = 'add';
      await page.locator('[data-testid=supp-add-own]').click();
      await page.locator('[data-testid=supp-sheet][open]').waitFor(); await page.waitForTimeout(250);
      await page.locator('[data-testid=supp-name]').fill('Creatine');
      await page.locator('[data-testid=supp-dose]').fill('5 g');
      await page.locator('[data-testid=supp-slot-morning]').click();
      await shot('9-add-own');
      await page.locator('[data-testid=supp-save]').click(); await page.waitForTimeout(600);
      if (!(await row('Creatine').count()) || !(await page.locator('[data-testid=supp-group-morning]').count())) fail(`${tag}: own item not added to Morning`);
      await page.locator('[data-testid=supp-suggest]', { hasText: 'Zinc' }).click(); await page.waitForTimeout(600);
      if (!(await row('Zinc').count())) fail(`${tag}: suggestion not added`);
      await row('Creatine').locator('[data-testid=supp-edit]').click();
      await page.locator('[data-testid=supp-sheet][open]').waitFor();
      await page.locator('[data-testid=supp-remove]').click(); await page.waitForTimeout(500);
      if (await row('Creatine').count()) fail(`${tag}: remove failed`);
      await undo();
      if (!(await row('Creatine').count())) fail(`${tag}: Undo of remove failed`);
      await shot('10-added');

      // 8. Pregnancy mode: items nobody marked safe get a doctor flag, nothing is claimed.
      last = 'pregnancy';
      await go('#/settings/settings');
      await page.locator('[data-testid=customize-pregnancy]').getByRole('button', { name: 'Pregnant', exact: true }).click(); await page.waitForTimeout(400);
      await go('#/nutrition/supplements');
      if (!(await page.locator('[data-testid=supp-preg]').count())) fail(`${tag}: no pregnancy flag`);
      await shot('11-pregnancy');
      await go('#/settings/settings');
      await page.locator('[data-testid=customize-pregnancy]').getByRole('button', { name: 'Off', exact: true }).click(); await page.waitForTimeout(400);
      await go('#/nutrition/supplements');

      // 9. Croatian labels fit.
      last = 'hr';
      await page.evaluate(async () => { const { default: i18n } = await import('/src/i18n/index.ts'); await i18n.changeLanguage('hr'); });
      await page.waitForTimeout(600);
      await shot('12-hr');
      await page.evaluate(async () => { const { default: i18n } = await import('/src/i18n/index.ts'); await i18n.changeLanguage('en'); });

      // 10. DNA demo (synthetic): suggestions from the engine, flags on matching items.
      if (!phone || vname === 'phone-sunset') {
        last = 'dna';
        await page.evaluate(() => { location.hash = '#/nutrition/supplements?dnaDemo=1'; });
        await page.waitForTimeout(2500);
        if (await page.locator('.lock').isVisible().catch(() => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForTimeout(2500); }
        await shot('13-dna-demo');
      }
      if (errs.length) fail(`${tag} page errors: ${errs.join(' | ')}`);
      console.log(tag, 'done');
    } catch (e) { fail(`${tag}: threw at "${last}": ${String(e).split('\n')[0]}`); await shot(`fail-${last}`).catch(() => undefined); }
    await browser.close();
  }
}
process.exit(failed ? 1 : 0);
