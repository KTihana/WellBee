// Desktop width guard: no card, button or text row may stretch across a huge screen.
// For every page, in WebKit + Chromium at 1280x800 and 1920x1080 (headless), fails when
//   - a .ui-card is wider than MAX_CARD px (two grid columns of the 1200px content area),
//   - a button/input inside a card is wider than MAX_CTRL px,
//   - a row inside a card has two children with a gap larger than MAX_GAP px (label far from its value).
// Usage: npm run check:wide [baseUrl]   (dev server must be running; exit 1 on any violation). WIDE_SHOW=1 lists every card width.
import { chromium, webkit } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const MAX_CARD = 800, MAX_CTRL = 640, MAX_GAP = 460;
const ROUTES = ['', 'peptides/today', 'peptides/log', 'peptides/supplies', 'peptides/guide', 'calendar', 'nutrition/diary', 'nutrition/recipes', 'nutrition/inventory', 'nutrition/supplements', 'sleep', 'sleep/dreams',
  'cycle', 'cycle/history', 'settings/settings', 'dna', 'health/labs', 'health/checkups', 'health/symptoms', 'health/gut', 'health/history', 'skincare/today', 'skincare/plan', 'haircare/today', 'haircare/plan', 'teeth/today', 'teeth/plan'];
const SHOW = !!process.env.WIDE_SHOW;
const SIZES = [[1280, 800], [1920, 1080]];
let failed = false;

async function check(page) {
  return page.evaluate(({ MAX_CARD, MAX_CTRL, MAX_GAP, SHOW }) => {
    const out = [];
    const main = document.querySelector('.shell__main');
    if (!main) return out;
    const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
    const name = (el) => el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '');
    const mod = (el) => el.closest('.ui-sheet, [role=dialog], .toast, .ui-toast');
    for (const c of main.querySelectorAll('.ui-card')) {
      if (!vis(c) || mod(c)) continue;
      const w = c.getBoundingClientRect().width;
      if (w > MAX_CARD + 0.5) out.push(`card ${name(c)} is ${Math.round(w)}px wide (max ${MAX_CARD})`);
    }
    for (const b of main.querySelectorAll('.ui-card button, .ui-card input, .ui-card select, .ui-card textarea, .ui-card .ui-btn')) {
      if (!vis(b) || mod(b) || b.closest('.ui-sheet')) continue;
      const w = b.getBoundingClientRect().width;
      if (w > MAX_CTRL + 0.5 && !b.closest('.cycle-strip-card, .subtabs')) out.push(`control ${name(b)} is ${Math.round(w)}px wide (max ${MAX_CTRL})`);
    }
    for (const row of main.querySelectorAll('.ui-card *')) {
      if (!vis(row) || mod(row)) continue;
      const d = getComputedStyle(row).display;
      if (!/flex|grid/.test(d)) continue;
      const kids = [...row.children].filter((k) => vis(k) && getComputedStyle(k).position !== 'absolute' && (k.textContent.trim() || k.querySelector('input,select,textarea,button')));/* icon-only children (chevrons, edit pencils) may sit at the edge */
      if (kids.length < 2) continue;
      // an element that itself spans the row is fine; only look at gaps between content, so measure the text extent of each child
      const ext = kids.map((k) => { const rg = document.createRange(); rg.selectNodeContents(k); const rs = [...rg.getClientRects()].filter((r) => r.width > 0); const kr = k.getBoundingClientRect(); return rs.length && !k.querySelector('button,input,svg,img') ? { l: Math.min(...rs.map((r) => r.left)), r: Math.max(...rs.map((r) => r.right)) } : { l: kr.left, r: kr.right }; }).sort((a, b) => a.l - b.l);
      for (let i = 1; i < ext.length; i++) {
        const gap = ext[i].l - ext[i - 1].r;
        if (gap > MAX_GAP) { out.push(`row ${name(row)} has a ${Math.round(gap)}px gap between items`); break; }
      }
    }
    if (SHOW) for (const c of main.querySelectorAll('.ui-card')) if (vis(c)) out.push(`  [card ${name(c)} ${Math.round(c.getBoundingClientRect().width)}px]`);
    return out;
  }, { MAX_CARD, MAX_CTRL, MAX_GAP, SHOW });
}

const ENGINES = { webkit, chromium };
for (const [engName, engine] of Object.entries(ENGINES).filter(([n]) => !process.env.WIDE_ENGINE || n === process.env.WIDE_ENGINE)) {
  const browser = await engine.launch({ headless: true });
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } }); await ctx.addInitScript(() => { try { localStorage.setItem('wellbee-settings', JSON.stringify({ state: { hiddenSections: ['on:peptides'] }, version: 0 })); } catch { /* ignore */ } }); const page = await ctx.newPage();
    const go = (r) => page.evaluate((h) => { location.hash = h; }, `#/${r}`); // in-app navigation: a WebKit goto() reloads and re-locks the app
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
    await page.locator('[data-testid=create-pin], .shell__main').first().waitFor({ timeout: 8000 }).catch(() => {});
    if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 10000 }).then(() => true, () => false)) await later.click();
    await page.waitForTimeout(400);
    if (!(await page.locator('.shell__main').count())) { failed = true; console.error(`FAIL ${engName} ${w}: app did not load`); }
    for (const state of ['empty', 'cycle']) {
      if (state === 'cycle') {
        await go('cycle'); await page.waitForTimeout(500);
        const start = page.locator('[data-testid=cycle-start]').first();
        if (await start.isVisible().catch(() => false)) { await start.click(); await page.waitForTimeout(800); }
      }
      for (const r of (state === 'empty' ? ROUTES : ['cycle', 'cycle/history', ''])) {
        await go(r); await page.waitForTimeout(700);
        if (SHOW) console.log(engName, w, r, await page.locator('.ui-card').count(), page.url());
        for (const m of await check(page)) {
          if (m.startsWith('  [')) { console.log(`${engName} ${w} /${r}${m}`); continue; }
          failed = true; console.error(`FAIL ${engName} ${w} /${r} (${state}): ${m}`);
        }
      }
    }
    await page.context().close();
  }
  await browser.close();
}
if (failed) process.exit(1);
console.log('check:wide OK');
