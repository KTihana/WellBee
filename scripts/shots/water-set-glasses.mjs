// E2E + screenshots for the Water glasses row (Today card): tap glass N sets the day to N glasses. HEADLESS only.
// Script: 1 -> tap glass 4 (4) -> tap glass 2 (2) -> tap glass 2 again (1) -> Undo (2). Phone 390x844 in Sunset (light) and Mono; Chromium and WebKit.
// Usage: node scripts/shots/water-set-glasses.mjs [baseUrl] [--only=chromium|webkit] [--view=phone-sunset]   (dev server running; shots go to screenshots/water-set-glasses-*)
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

const VIEWS = [['phone-sunset', 390, 844, 'light'], ['phone-mono', 390, 844, 'mono']].filter(([n]) => !VIEW || n === VIEW);

for (const [engName, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  if (ONLY && ONLY !== engName) continue;
  for (const [vname, w, h, theme] of VIEWS) {
    const tag = `${engName}/${vname}`;
    const browser = await engine.launch({ headless: true });
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: engName === 'chromium' });
    const page = await ctx.newPage();
    // Test profile: no auto-lock while the run is in progress (the lock-on-hidden grace can fire mid-run in WebKit).
    await page.addInitScript(() => localStorage.setItem("wellbee-lock-prefs", JSON.stringify({ inactivityMinutes: 0, lockOnHidden: false, hiddenGraceSeconds: 30 })));
    const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    const shot = async (name) => { const f = path.join(OUT, `water-set-glasses-${name}-${engName}-${vname}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f); };
    const nav = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(900); await unlock(); };
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    // The app can re-lock mid-run (lock-on-hidden in headless); unlock with the same PIN when the keypad shows.
    const unlock = async () => { if (await page.locator('.keypad__key--ok').isVisible().catch(() => false)) { await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForTimeout(400); } };
    const glasses = page.locator('[data-testid=water-glass]');
    const count = async () => { await unlock(); return Math.round(Number(await page.locator('[data-testid=water-total]').getAttribute('data-ml')) / 250); };
    const tap = async (n) => { await glasses.nth(n - 1).click(); await page.waitForTimeout(400); };
    let last = 'start';
    try {
      await page.goto(`${BASE}/?theme=${theme}#/`, { waitUntil: 'networkidle' });
      if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
      const later = page.locator('[data-testid=setup-later]');
      if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
      await page.waitForTimeout(1200);
      last = 'wait-card';
      await glasses.first().waitFor({ timeout: 8000 });
      await page.locator('[data-testid=water-glasses]').scrollIntoViewIfNeeded();

      // Hit area and labels
      last = 'labels';
      const box = await glasses.first().boundingBox();
      if (!box || box.width < 44 || box.height < 44) fail(`${tag}: glass hit area ${JSON.stringify(box)} under 44px`);
      if (!(await page.getByRole('button', { name: 'Set water to 4 glasses' }).count())) fail(`${tag}: aria-label "Set water to 4 glasses" missing`);
      if (await glasses.nth(3).getAttribute('aria-pressed') !== 'false') fail(`${tag}: empty glass should be aria-pressed=false`);

      // 1. Start from 0, tap glass 1 -> 1
      last = 'to-1';
      const groupBox = await page.locator('[data-testid=water-glasses]').boundingBox();
      await tap(1);
      if ((await count()) !== 1) fail(`${tag}: tap glass 1 from 0 should be 1, got ${await count()}`);
      // 2. Tap glass 4 from 1 -> 4; the row must not move
      last = 'to-4';
      await tap(4);
      if ((await count()) !== 4) fail(`${tag}: tap glass 4 from 1 should be 4, got ${await count()}`);
      const groupAfter = await page.locator('[data-testid=water-glasses]').boundingBox();
      if (JSON.stringify(groupBox) !== JSON.stringify(groupAfter)) fail(`${tag}: glasses row moved on tap ${JSON.stringify(groupBox)} -> ${JSON.stringify(groupAfter)}`);
      if (await glasses.nth(3).getAttribute('aria-pressed') !== 'true') fail(`${tag}: filled glass should be aria-pressed=true`);
      await shot('4-glasses');
      // 3. Tap glass 2 -> 2
      last = 'to-2';
      await tap(2);
      if ((await count()) !== 2) fail(`${tag}: tap glass 2 from 4 should be 2, got ${await count()}`);
      // 4. Tap glass 2 again (the highest filled) -> 1
      last = 'toggle';
      await tap(2);
      if ((await count()) !== 1) fail(`${tag}: tap glass 2 again should be 1, got ${await count()}`);
      const toast = await page.locator('[data-testid=toast]').innerText().catch(() => '');
      if (!/Removed 250 ml|250 ml removed|Uklonjeno 250 ml|250 ml uklonjeno/.test(toast)) fail(`${tag}: lowering should show "Removed 250 ml", got "${toast.replace(/\n/g, ' ')}"`);
      // 5. Undo -> previous count (2)
      last = 'undo';
      await page.locator('[data-testid=toast]').getByText('Undo', { exact: true }).click();
      await page.waitForTimeout(800);
      if ((await count()) !== 2) fail(`${tag}: Undo should restore 2, got ${await count()}`);
      await shot('after-undo');
      // 6. The minus and plus buttons still step one glass (250 ml each)
      last = 'minus-plus';
      await page.locator('[data-testid=water-minus]').click(); await page.waitForTimeout(400);
      if ((await count()) !== 1) fail(`${tag}: minus button from 2 should be 1, got ${await count()}`);
      await page.locator('[data-testid=water-plus]').click(); await page.waitForTimeout(400);
      if ((await count()) !== 2) fail(`${tag}: plus button from 1 should be 2, got ${await count()}`);
      // 7. Diary shows the same day as Today
      last = 'diary-sync';
      await nav('#/nutrition/diary');
      if ((await count()) !== 2) fail(`${tag}: diary should show 2 glasses, got ${await count()}`);
      await nav('#/');
      // 8. Goal set in Me > Customize > My goals (+2 glasses); the Today card follows it
      last = 'goal';
      const goalNum = async () => Number((await page.locator('[data-testid=water-goal]').innerText()).match(/\d+/)[0]);
      await nav('#/settings/settings');
      const start = await goalNum();
      await page.locator('[data-testid=water-goal-plus]').click(); await page.locator('[data-testid=water-goal-plus]').click(); await page.waitForTimeout(300);
      const goal = await goalNum();
      if (goal !== start + 2) fail(`${tag}: goal should go from ${start} to ${start + 2}, got ${goal}`);
      await nav('#/');
      const label = await page.locator('[data-testid=water-total]').innerText();
      if (!label.includes(String(goal))) fail(`${tag}: Today card should use goal ${goal}, got "${label}"`);
      if (errs.length) fail(`${tag}: page errors ${errs.join(' | ')}`);
    } catch (e) {
      fail(`${tag}: ${last}: ${e.message.split('\n')[0]}`);
      await shot('error').catch(() => {});
    } finally {
      await browser.close();
    }
  }
}
if (failed) { console.error('water-set-glasses: FAILED'); process.exit(1); }
console.log('water-set-glasses: all checks passed');
