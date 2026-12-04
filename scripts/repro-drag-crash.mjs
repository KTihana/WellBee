// Fast real-mouse drags across the two-column Today in WebKit/Chromium; reports page errors and the error boundary. HEADLESS ONLY.
import { chromium, webkit } from 'playwright';
const eng = process.argv[2] ?? 'webkit', ROUNDS = Number(process.argv[3] ?? 6);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const page = await (await b.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
const errs = []; page.on('pageerror', (e) => errs.push(String(e).slice(0, 160))); page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
await page.clock.setFixedTime(new Date(2026, 10, 10, 9, 0, 0));
await page.goto('http://localhost:3000/#/', { waitUntil: 'networkidle' });
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await sleep(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await sleep(1500);
const cards = () => page.evaluate(() => [...document.querySelectorAll('.today-grid > [data-sort-id]')].filter((e) => e.getBoundingClientRect().height > 0).map((e) => { const r = e.getBoundingClientRect(); return { id: e.dataset.sortId, x: r.x, y: r.y, w: r.width, h: r.height }; }));
let crashed = false;
for (let round = 0; round < ROUNDS && !crashed; round++) {
  const c = (await cards()).filter((x) => x.id !== 'notes' && x.id !== 'backup');
  const from = c[round % c.length], to = c[(round * 3 + 1) % c.length];
  const f = { x: from.x + 8, y: from.y + 8 }, t = { x: to.x + to.w / 2 + (round % 2 ? 30 : -30), y: Math.min(to.y + to.h * 0.6, 700) };
  await page.mouse.move(f.x, f.y); await page.mouse.down();
  const steps = [4, 8, 14][round % 3];
  for (let i = 1; i <= steps; i++) { await page.mouse.move(f.x + (t.x - f.x) * i / steps, f.y + (t.y - f.y) * i / steps); await sleep(4); }
  for (let j = 0; j < 14; j++) { await page.mouse.move(t.x + (j % 2 ? 40 : -40), t.y + (j % 3) * 9 - 9); await sleep(3); } // wobble around the target (crosses the column gap)
  await sleep(300); await page.mouse.up(); await sleep(500);
  crashed = await page.locator('text=Something went wrong').count() > 0;
  console.log(`round ${round}: ${from.id} -> ${to.id} steps ${steps} crashed=${crashed}`);
}
console.log(errs.length ? 'ERRORS ' + JSON.stringify([...new Set(errs)].slice(0, 4)) : 'no page errors');
await b.close(); process.exit(crashed || errs.length ? 1 : 0);
