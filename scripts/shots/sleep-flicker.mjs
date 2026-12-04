// Sleep "Last night" card: does its text/size change after first paint when opened from the nav? HEADLESS ONLY.
// Usage: node scripts/shots/sleep-flicker.mjs [chromium|webkit|both] [base-url]
// Records every distinct (text, height) of [data-testid=sleep-night] (and every other .ui-card on Sleep) for 1.5 s after the tap, with and without a logged night.
import { chromium, webkit } from 'playwright';
const [which = 'both', BASE = 'http://localhost:3000'] = process.argv.slice(2);
const pin = async (page) => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
let failed = 0;
async function run(name, type) {
  const browser = await type.launch({ headless: true });
  for (const seeded of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('PAGEERROR', String(e).slice(0, 300)));
    await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
    if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(page); await page.waitForTimeout(150); await pin(page); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
    const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
    await page.waitForTimeout(1200);
    if (seeded) {
      await page.evaluate(async () => {
        const d = new Date(), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        await window.__wbTest.repos.sleepLog.put({ date: key, bedTime: '23:30', wakeTime: '07:10', quality: 4, awakenings: 1 });
      });
      await page.waitForTimeout(400);
    }
    await page.evaluate(() => {
      window.__rec = []; const t0 = performance.now();
      const snap = () => { const c = document.querySelector('[data-testid=sleep-night]'); if (!c) return; const s = `${c.textContent.replace(/\s+/g, ' ').trim()} | h=${Math.round(c.getBoundingClientRect().height)}`; if (window.__rec.at(-1)?.s !== s) window.__rec.push({ t: Math.round(performance.now() - t0), s }); };
      new MutationObserver(snap).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
      const tick = () => { snap(); requestAnimationFrame(tick); }; tick();
    });
    await page.locator('.tabbar__row a[href$="/sleep"]').click();
    await page.waitForTimeout(1500);
    const rec = await page.evaluate(() => window.__rec);
    const ok = rec.length === 1;
    if (!ok) failed++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name} seeded=${seeded}: ${rec.length} state(s)`); for (const r of rec) console.log(`   +${r.t}ms  ${r.s}`);
    // every card of Sleep and of Today: after its first draw, its text and height must not change on their own
    for (const [label, from, to, sel] of [['sleep', '/today', 'a[href$="/sleep"]', '.sleep__cols'], ['today', '/sleep', '.tabbar__row a[href="#/"], .tabbar__row a[href$="/"]', '.today-grid']]) {
      await page.evaluate((h) => { location.hash = h; }, label === 'today' ? '#/sleep' : '#/'); await page.waitForTimeout(900);
      await page.evaluate((sel) => {
        window.__cards = {}; const t0 = performance.now();
        const snap = () => document.querySelectorAll(`${sel} > [data-sort-id]`).forEach((e) => { const txt = e.textContent.replace(/\s+/g, ' ').trim(); if (!txt) return; const h = Math.round(e.getBoundingClientRect().height), id = e.dataset.sortId; const s = `${txt.slice(0, 70)} | h=${h}`; (window.__cards[id] ??= []); if (window.__cards[id].at(-1)?.s !== s) window.__cards[id].push({ t: Math.round(performance.now() - t0), s }); });
        new MutationObserver(snap).observe(document.body, { subtree: true, childList: true, characterData: true }); const tick = () => { snap(); requestAnimationFrame(tick); }; tick();
      }, sel);
      await page.evaluate((h) => { location.hash = h; }, label === 'sleep' ? '#/sleep' : '#/');
      await page.waitForTimeout(1800);
      const cards = await page.evaluate(() => window.__cards);
      const bad = Object.entries(cards).filter(([, v]) => v.length > 1);
      if (bad.length) failed++;
      console.log(`${bad.length ? 'FAIL' : 'PASS'} ${name} seeded=${seeded} ${label}: ${Object.keys(cards).length} cards drawn, ${bad.length} changed after first draw`);
      for (const [id, v] of bad) { console.log(`   ${id}`); for (const r of v) console.log(`     +${r.t}ms ${r.s}`); }
    }
    await ctx.close();
  }
  await browser.close();
}
if (which !== 'webkit') await run('chromium', chromium);
if (which !== 'chromium') await run('webkit', webkit);
process.exit(failed ? 1 : 0);
