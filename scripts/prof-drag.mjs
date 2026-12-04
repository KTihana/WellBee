// Profile a real-mouse card drag: layout reads per move, reorders, frame gaps. HEADLESS ONLY. node scripts/prof-drag.mjs [chromium|webkit] 
import { chromium, webkit } from 'playwright';
const which = process.argv[2] ?? 'webkit', BASE = 'http://localhost:3000';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await (which === 'webkit' ? webkit : chromium).launch({ headless: true });
const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await page.clock.setFixedTime(new Date(2026, 10, 10, 9, 0, 0));
await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await sleep(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await sleep(1200);
await page.evaluate(() => {
  window.__p = { rects: 0, moves: 0, swaps: 0, order: [], offs: [] };
  const o = Element.prototype.getBoundingClientRect; Element.prototype.getBoundingClientRect = function () { window.__p.rects++; return o.call(this); };
  document.addEventListener('pointermove', () => window.__p.moves++, true);
  const g = document.querySelector('.today-grid');
  new MutationObserver(() => { window.__p.swaps++; window.__p.order.push([...g.children].map((e) => e.dataset.sortId).join()); }).observe(g, { childList: true });
  window.__p.gaps = []; let last = performance.now(); (function f() { const n = performance.now(); window.__p.gaps.push(n - last); last = n; requestAnimationFrame(f); })();
});
const cb = await page.evaluate(() => { const e = [...document.querySelectorAll('.today-grid > [data-sort-id]')].find((x) => x.dataset.sortId !== 'notes' && x.getBoundingClientRect().height > 0); const h = e.querySelector('.ui-card__title, h2, h3') ?? e; const r = h.getBoundingClientRect(); return { x: r.x - 40, y: r.y - 20 }; });
const from = { x: cb.x + 60, y: cb.y + 20 };
console.log(from, await page.evaluate(({x,y}) => { const e = document.elementFromPoint(x,y); return e.tagName+'.'+e.className+' in '+(e.closest('[data-sort-id]')?.dataset.sortId); }, from)); await page.mouse.move(from.x, from.y); await page.mouse.down();
const N = 60; for (let i = 1; i <= N; i++) { await page.mouse.move(from.x + 5, from.y + i * 9); await sleep(16); }
await sleep(300);
const r = await page.evaluate(() => { const p = window.__p; const g = p.gaps.slice(2); return { rects: p.rects, moves: p.moves, swaps: p.swaps, perMove: (p.rects / p.moves).toFixed(1), maxGap: Math.max(...g).toFixed(0), avgGap: (g.reduce((a, c) => a + c, 0) / g.length).toFixed(1), order: p.order.length }; });
console.log(which, JSON.stringify(r));
await page.mouse.up(); await b.close();
