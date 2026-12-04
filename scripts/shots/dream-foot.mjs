// Zoom crop of the open book's footers. HEADLESS ONLY. Usage: [BROWSER=webkit] node scripts/shots/dream-foot.mjs [light|mono|lavender] [width]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const WK = process.env.BROWSER === 'webkit';
const theme = process.argv[2] ?? 'light';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const browser = await (WK ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(process.argv[3] ?? 1440), height: 900 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
await page.addInitScript(() => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'en' }, version: 0 })));
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/sleep`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);
await page.evaluate(async () => {
  const { logService } = await import('/src/lib/log/index.ts');
  const { addDays } = await import('/src/lib/recurrence.ts');
  const { dayKey } = await import('/src/features/water/water.ts');
  const today = dayKey();
  await logService('dreams').create({ date: addDays(today, -1), lucid: false, tags: ['water'], title: 'Old school hallway', text: 'Back in my old school but the hallway kept getting longer. ' .repeat(12) });
  await logService('dreams').create({ date: today, lucid: true, tags: ['calm'], title: 'Flying over a flooded city', text: 'Rooftops under water, warm light everywhere. '.repeat(30) });
});
await page.evaluate(() => { location.hash = '#/sleep/dreams'; });
await page.waitForTimeout(900);
const tag = `${WK ? 'wk' : 'cr'}-${theme}-${process.argv[3] ?? 1440}`;
const b = await page.locator('.journal__book').boundingBox();
const f = await page.locator('.jpage--left .jpage__foot').boundingBox();
await page.screenshot({ path: path.join(OUT, `dream-foot-${tag}.png`), clip: { x: b.x - 10, y: process.env.FULL ? b.y - 10 : f.y - 30, width: b.width + 20, height: process.env.FULL ? b.height + 20 : f.height + 50 } });
console.log(path.join(OUT, `dream-foot-${tag}.png`));
// bottom edge: corner crops of both pages, plus a check that the page-stack layers peek out equally left and right
const lp = await page.locator('.jpage--left').boundingBox(), rp = await page.locator('.jpage--right').boundingBox();
for (const [name, c] of [['bl', { x: lp.x - 20, y: lp.y + lp.height - 14, width: 90, height: 44 }], ['br', { x: rp.x + rp.width - 70, y: rp.y + rp.height - 14, width: 90, height: 44 }]]) {
  await page.screenshot({ path: path.join(OUT, `dream-foot-${name}-${tag}.png`), clip: c });
  console.log(path.join(OUT, `dream-foot-${name}-${tag}.png`));
}
// line structure via DOM: layers are the book's ::before/::after, so compare their computed insets
const st = await page.evaluate(() => { const b = document.querySelector('.journal__book'); const g = (p) => { const c = getComputedStyle(b, p); return [c.left, c.right, c.bottom, c.borderTopWidth]; }; return { before: g('::before'), after: g('::after'), bw: b.getBoundingClientRect() }; });
const mirrored = (a) => a[0].replace('-', '') === a[1].replace('-', '');
console.log('STACK', JSON.stringify(st.before), JSON.stringify(st.after));
if (!mirrored(st.before) || !mirrored(st.after) || st.before[2] !== st.before[1] || st.before[3] !== st.after[3]) { console.log('FAIL stack not mirrored'); process.exitCode = 1; }
await browser.close();
