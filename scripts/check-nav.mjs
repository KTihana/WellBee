// Phone bottom nav: scrolls sideways, and selecting never moves it. Taps every item (with the bar scrolled to the start,
// the middle and the end) and asserts the bar's scrollLeft and every item's bounding box stay unchanged (+-0.5px).
// Also checks: no "More" item, labels not clipped, scroll position survives route changes, deep link reveals the active item.
// Shots: screenshots/nav-<engine>-<lang>-<theme>-{start,end,offscreen}.png (phone 390x844) + nav-desktop.png.
// Usage: npm run check:nav [baseUrl]   (dev server must be running; headless; exit 1 on any failure)
import { chromium, webkit } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const TOL = 0.5;
const ITEMS = ['', 'calendar', 'nutrition', 'fitness', 'sleep', 'skincare', 'haircare', 'teeth', 'cycle', 'health', 'mind', 'peptides', 'dna'];
mkdirSync('screenshots', { recursive: true });
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };

async function boot(page, lang, theme, url) {
  await page.addInitScript(([l, th]) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { hiddenSections: ['on:peptides'], lang: l, theme: th }, version: 0 })), [lang, theme]);
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(url, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.locator('.tabbar__row').waitFor({ state: 'attached', timeout: 8000 }).catch(async (e) => { console.error(url, lang, theme, (await page.evaluate(() => document.body.innerText)).slice(0, 300)); throw e; });
  await page.waitForTimeout(500);
}
const measure = (page) => page.evaluate(() => {
  const row = document.querySelector('.tabbar__row');
  const r0 = row.getBoundingClientRect();
  return { sl: row.scrollLeft, bar: [r0.x, r0.y, r0.width, r0.height], boxes: [...row.children].map((e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }),
    pageX: scrollX, max: row.scrollWidth - row.clientWidth, clipped: [...row.children].filter((e) => e.scrollWidth > e.clientWidth + 0.5 || e.querySelector('span').scrollWidth > e.clientWidth - 2).map((e) => e.textContent) };
});
const setScroll = async (page, v) => { await page.evaluate((x) => { document.querySelector('.tabbar__row').scrollLeft = x; }, v); await page.waitForTimeout(150); };

for (const [eng, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  for (const [lang, theme] of [['en', 'light'], ['hr', 'light'], ['en', 'mono'], ['hr', 'mono']]) {
    const tag = `${eng}/${lang}/${theme}`;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage();
    await boot(page, lang, theme, `${BASE}/#/`);
    const base = await measure(page);
    if (base.boxes.length !== ITEMS.length) fail(`${tag}: ${base.boxes.length} items, expected ${ITEMS.length}`);
    if (await page.locator('[data-testid=tab-more]').count()) fail(`${tag}: a More item still exists`);
    if (base.max <= 0) fail(`${tag}: bar does not scroll (max ${base.max})`);
    if (base.clipped.length) fail(`${tag}: clipped labels ${base.clipped.join(', ')}`);
    const shot = (n) => page.screenshot({ path: `screenshots/nav-${eng}-${lang}-${theme}-${n}.png`, clip: { x: 0, y: 844 - 130, width: 390, height: 130 } });
    await shot('start');
    for (const start of [0, Math.round(base.max / 2), base.max]) {
      await setScroll(page, start);
      const ref = await measure(page);
      for (const [i, p] of ITEMS.entries()) {
        // only items the finger can reach (at least partly inside the bar); an item completely out of view cannot be tapped
        const reach = await page.locator('.tabbar__row a').nth(i).evaluate((e) => { const r = e.getBoundingClientRect(), b = e.parentElement.getBoundingClientRect(); return r.right > b.left && r.left < b.right; });
        if (!reach) continue;
        await page.locator('.tabbar__row a').nth(i).evaluate((e) => e.click()); // a click that does not auto-scroll the item into view
        await page.waitForTimeout(250);
        const m = await measure(page).catch(async (e) => { console.error(`${tag}: nav vanished after tapping ${p || 'today'}:`, (await page.evaluate(() => document.body.innerText)).slice(0, 200)); throw e; });
        if (!(await page.evaluate((i2) => document.querySelectorAll('.tabbar__row a')[i2].classList.contains('active'), i))) fail(`${tag}: item ${p || 'today'} not active after tap`);
        const d = Math.max(Math.abs(m.sl - ref.sl), ...m.boxes.flatMap((b, k) => b.map((v, j) => Math.abs(v - ref.boxes[k][j]))), ...m.bar.map((v, j) => Math.abs(v - ref.bar[j])));
        if (d > TOL || m.pageX !== 0) fail(`${tag}: start ${start}, tap ${p || 'today'}: moved by ${d.toFixed(2)}px (pageX ${m.pageX})`);
      }
    }
    // a real finger tap on a visible item must not scroll either
    await page.goto(`${BASE}/#/`); await setScroll(page, 0);
    const ref2 = await measure(page);
    await page.locator('.tabbar__row a').nth(3).tap(); await page.waitForTimeout(300);
    const m2 = await measure(page);
    if (Math.abs(m2.sl - ref2.sl) > TOL) fail(`${tag}: touch tap scrolled the bar ${ref2.sl} -> ${m2.sl}`);
    await setScroll(page, base.max); await shot('end');
    // the scroll position survives route changes (the bar is not remounted)
    await page.evaluate(() => { location.hash = '#/settings/settings'; }); await page.waitForTimeout(300);
    if (Math.abs((await measure(page)).sl - base.max) > TOL) fail(`${tag}: scroll position lost on route change`);
    await ctx.close();
    // deep link to an item that is completely out of view: revealed once, instantly
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const p2 = await ctx2.newPage();
    await boot(p2, lang, theme, `${BASE}/#/dna`);
    await p2.locator('.tabbar__row a.active').waitFor({ timeout: 15000 }); // the route (lazy, redirecting) may settle a moment after boot
    await p2.waitForTimeout(400);
    const dm = await p2.evaluate(() => { const row = document.querySelector('.tabbar__row'); const a = row.querySelector('a.active'); const r = a.getBoundingClientRect(), b = row.getBoundingClientRect();
      return { sl: row.scrollLeft, visible: r.left >= b.left - 0.5 && r.right <= b.right + 0.5 }; });
    if (!dm.visible || dm.sl <= 0) fail(`${tag}: deep link /dna not revealed (${JSON.stringify(dm)})`);
    await p2.screenshot({ path: `screenshots/nav-${eng}-${lang}-${theme}-offscreen.png`, clip: { x: 0, y: 844 - 130, width: 390, height: 130 } });
    await p2.goto(`${BASE}/#/settings`); await p2.waitForTimeout(600);
    if (await p2.locator('.tabbar__row a[href$="/settings"]').count()) fail(`${tag}: Settings is also in the bar (duplicate)`);
    if (!(await p2.locator('.topbar [data-testid=settings-btn].active').isVisible())) fail(`${tag}: Settings button not active on /settings`);
    if (await p2.locator('[data-testid=checkin-btn]').count()) fail(`${tag}: Check in button still exists`);
    await p2.screenshot({ path: `screenshots/settings-btn-${eng}-${lang}-${theme}.png` });
    await ctx2.close();
    console.log(`${tag}: ok (items ${base.boxes.length}, max scroll ${base.max.toFixed(1)})`);
  }
  await browser.close();
}
// desktop: the sidebar lists every section, no tab bar
{
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await boot(page, 'en', 'light', `${BASE}/#/`);
  const n = await page.locator('.sidebar__nav a').count();
  if (n !== ITEMS.length) fail(`desktop: sidebar has ${n} items`);
  if (await page.locator('.tabbar').isVisible()) fail('desktop: tab bar visible');
  await page.screenshot({ path: 'screenshots/nav-desktop.png' });
  await browser.close();
}

// A switched-off section (Customize): leaves the bar and sidebar without moving the bar's scroll, its link shows the calm hidden line,
// Today drops its cards, turning it back on restores everything. Phone: Chromium + WebKit; desktop sidebar: Chromium.
for (const [eng, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const page = await ctx.newPage();
  const tag = `${eng}/hidden`;
  await boot(page, 'en', 'light', `${BASE}/#/settings/settings`);
  for (const k of ['calendar', 'fitness', 'sleep', 'cycle']) if (!(await page.locator(`[data-testid=section-${k}]`).isVisible())) fail(`${tag}: no switch for ${k}`);
  if (await page.locator('[data-testid=section-fixed-today]').count() !== 1 || await page.locator('[data-testid=section-today]').count()) fail(`${tag}: Today must be shown without a switch`);
  await setScroll(page, 9999);
  const before = await measure(page);
  await page.locator('[data-testid=section-fitness]').evaluate((e) => e.click());
  await page.waitForTimeout(300);
  const after = await measure(page);
  if (after.boxes.length !== ITEMS.length - 1) fail(`${tag}: ${after.boxes.length} items after hiding Fitness`);
  if (await page.locator('.tabbar__row a[href$="/fitness"]').count()) fail(`${tag}: Fitness still in the bar`);
  const expect = Math.min(before.sl, after.max);
  if (Math.abs(after.sl - expect) > TOL || Math.abs(after.bar[1] - before.bar[1]) > TOL || Math.abs(after.bar[3] - before.bar[3]) > TOL) fail(`${tag}: bar jumped on toggle (scroll ${before.sl} -> ${after.sl}, expected ${expect})`);
  await page.screenshot({ path: `screenshots/customize-${eng}-fitness-off-nav.png`, clip: { x: 0, y: 844 - 130, width: 390, height: 130 } });
  // direct link: calm hidden line + Show it
  await page.goto(`${BASE}/#/fitness`); await page.waitForTimeout(400);
  if (!(await page.locator('[data-testid=section-hidden]').isVisible())) fail(`${tag}: #/fitness does not show the hidden line`);
  // Today: no workout rows (dev demo plan has one 'workout')
  await page.goto(`${BASE}/#/?plan=demo`); await page.waitForTimeout(600);
  if (await page.getByText('Incline walk').count()) fail(`${tag}: Today still lists the workout while Fitness is off`);
  if (!(await page.getByText('Water with lemon').count())) fail(`${tag}: Today lost its other plan rows`);
  // back on from the hidden page
  await page.goto(`${BASE}/#/fitness`); await page.waitForTimeout(300);
  await page.locator('[data-testid=section-show]').click(); await page.waitForTimeout(400);
  if (await page.locator('[data-testid=section-hidden]').count()) fail(`${tag}: Show it did not restore the page`);
  if ((await measure(page)).boxes.length !== ITEMS.length) fail(`${tag}: bar not restored`);
  await page.goto(`${BASE}/#/?plan=demo`); await page.waitForTimeout(600);
  if (!(await page.getByText('Incline walk').count())) fail(`${tag}: workout row not restored on Today`);
  await ctx.close();
  if (eng === 'chromium') {
    const d = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
    await boot(d, 'en', 'light', `${BASE}/#/settings/settings`);
    await d.locator('[data-testid=section-fitness]').click(); await d.waitForTimeout(300);
    if (!(await d.locator('.sidebar__foot [data-testid=settings-btn].active').isVisible())) fail('desktop: sidebar Settings button not active on /settings');
    await d.screenshot({ path: 'screenshots/settings-btn-desktop.png' });
    if (await d.locator('.sidebar__nav a').count() !== ITEMS.length - 1) fail('desktop: sidebar still lists Fitness');
    await d.locator('[data-testid=section-fitness]').click(); await d.waitForTimeout(300);
    if (await d.locator('.sidebar__nav a').count() !== ITEMS.length) fail('desktop: sidebar not restored');
  }
  await browser.close();
  console.log(`${tag}: ok`);
}
if (failed) process.exit(1);
console.log('check:nav passed');
