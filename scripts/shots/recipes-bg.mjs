// E2E: switching the Recipes filter pills (All / Favourites / Whole food / Mine) changes only the list; page background and card colours stay identical.
// HEADLESS only. Usage: node scripts/shots/recipes-bg.mjs [baseUrl]   Shots: screenshots/recipes-bg-<engine>-<view>-<filter>.png
import { chromium, webkit } from 'playwright';
import path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const BASE = process.argv.find((a) => a.startsWith('http')) ?? 'http://localhost:3000';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'screenshots');
await mkdir(OUT, { recursive: true });
const PIN = '246810';
let failed = false;
for (const [eng, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  for (const [view, w, h, theme] of [['phone-light', 390, 844, 'light'], ['phone-mono', 390, 844, 'mono'], ['desktop', 1280, 800, 'light']]) {
    const browser = await engine.launch({ headless: true });
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    await page.goto(`${BASE}/?theme=${theme}#/`, { waitUntil: 'networkidle' });
    if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.waitForTimeout(800); }
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
    await page.waitForTimeout(800);
    await page.evaluate(() => { location.hash = '#/nutrition/recipes'; });
    await page.locator('[data-testid=recipes]').waitFor();
    await page.waitForTimeout(800);
    // Background and card colours as computed styles, plus real pixels in the left/right gutters (page background only).
    const sample = async () => {
      const css = await page.evaluate(() => {
        const g = (e) => { const s = getComputedStyle(e); return `${s.backgroundImage}|${s.backgroundColor}|${s.backgroundAttachment}|${s.backgroundSize}`; };
        return { html: g(document.documentElement), body: g(document.body), card: g(document.querySelector('[data-testid=recipes] .ui-card') ?? document.querySelector('.ui-card')) };
      });
      const buf = await page.screenshot({ clip: { x: 0, y: 0, width: w, height: h } });
      return { css, buf };
    };
    const px = async (buf, pts) => { const p = await browser.newPage(); await p.setContent(`<img id=i src="data:image/png;base64,${buf.toString('base64')}">`); await p.locator('#i').waitFor(); const out = await p.evaluate((pts) => { const i = document.getElementById('i'); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return pts.map(([a, b]) => Array.from(x.getImageData(a, b, 1, 1).data.slice(0, 3)).join(',')); }, pts); await p.close(); return out; };
    const pts = [[2, 2], [2, Math.round(h / 2)], [2, h - 2], [w - 2, 2], [w - 2, h - 2]];
    const run = async (name) => { const s = await sample(); const colours = await pxFix(s.buf); await page.screenshot({ path: path.join(OUT, `recipes-bg-${eng}-${view}-${name}.png`) }); return { css: s.css, colours }; };
    const pxFix = (buf) => px(buf, pts);
    const base = await run('start');
    for (const f of ['fav', 'mine', 'whole', 'all']) {
      await page.locator(`[data-testid=rf-${f}]`).click();
      await page.waitForTimeout(500);
      const r = await run(f);
      if (JSON.stringify(r.css) !== JSON.stringify(base.css)) { failed = true; console.error(`FAIL ${eng}/${view}/${f}: computed backgrounds changed`, JSON.stringify(base.css), JSON.stringify(r.css)); }
      if (r.colours.join(';') !== base.colours.join(';')) { failed = true; console.error(`FAIL ${eng}/${view}/${f}: background pixels changed`, base.colours.join(';'), '->', r.colours.join(';')); }
    }
    console.log(`${eng}/${view} done`);
    await browser.close();
  }
}
if (failed) process.exit(1);
console.log('recipes-bg ok');
