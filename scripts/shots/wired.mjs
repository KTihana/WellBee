// Card-order wiring: full-height shots + gap assertions for every sortable page. HEADLESS ONLY.
// Usage: node scripts/shots/wired.mjs [chromium|webkit|both] [base-url]
// For each page: phone 390 (Sunset + Mono) and desktop 1280 (Sunset). The viewport is made as tall as the page so the whole page is in the shot.
// Asserts: every gap between neighbouring cards in a sortable stack equals --gap-stack (rows on phone, rows AND columns on desktop).
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [which = 'both', BASE = 'http://localhost:3000'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };
const stamp = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pin = async (page) => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };

const PAGES = [
  ['calendar-month', '#/calendar', async (p) => p.locator('[data-testid=view-month]').click()],
  ['calendar-week', '#/calendar', async (p) => p.locator('[data-testid=view-week]').click()],
  ['calendar-day', '#/calendar', async (p) => p.locator('[data-testid=view-day]').click()],
  ['cycle', '#/cycle', async (p) => { const b = p.locator('[data-testid=cycle-start]').first(); if (await b.count()) { await b.click(); await sleep(600); } }],
  ['sleep', '#/sleep'], ['diary', '#/nutrition/diary'], ['fitness-overview', '#/fitness/today'], ['fitness-progress', '#/fitness/progress'],
  ['customize', '#/settings/settings'], ['recipes', '#/nutrition/recipes'], ['inventory', '#/nutrition/inventory'], ['supplements', '#/nutrition/supplements'],
];

async function gaps(page) {
  return page.evaluate(() => {
    const gap = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gap-stack')) || 10;
    const bad = [];
    for (const c of document.querySelectorAll('.sortable')) {
      const r = [...c.querySelectorAll(':scope > .sortable-item')].map((e) => e.getBoundingClientRect()).filter((b) => b.height > 0);
      for (let i = 0; i < r.length; i++) for (let j = 0; j < r.length; j++) {
        if (i === j) continue;
        const a = r[i], b = r[j];
        const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left), overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        const dy = b.top - a.bottom, dx = b.left - a.right;
        if (overlapX > 4 && dy >= -0.5 && dy < 3 * gap && Math.abs(dy - gap) > 1) bad.push(`vertical gap ${dy.toFixed(1)}px (want ${gap})`);
        if (overlapY > 4 && dx >= -0.5 && dx < 3 * gap && Math.abs(dx - gap) > 1) bad.push(`column gap ${dx.toFixed(1)}px (want ${gap})`);
      }
    }
    return [...new Set(bad)];
  });
}

async function run(name, type) {
  const browser = await type.launch({ headless: true });
  for (const [form, theme] of [['phone', 'light'], ['phone', 'mono'], ['desktop', 'light']]) {
    const phone = form === 'phone';
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 1.5 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
    await page.clock.setFixedTime(new Date(2026, 10, 10, 9, 0, 0));
    await page.goto(`${BASE}/${theme === 'light' ? '' : `?theme=${theme}`}#/`, { waitUntil: 'networkidle' });
    if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(page); await page.waitForTimeout(150); await pin(page); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
    await sleep(800);
    for (const [id, hash, act] of PAGES) {
      await page.setViewportSize(phone ? { width: 390, height: 844 } : { width: 1280, height: 800 });
      await page.evaluate((h) => { location.hash = h; }, hash); await sleep(900);
      if (await page.locator('.keypad__key--ok').count()) { await pin(page); await page.locator('.lock').waitFor({ state: 'detached' }); await sleep(900); }
      if (act) { await act(page).catch((e) => console.log('ACT', id, String(e).slice(0, 80))); await sleep(500); }
      const h = await page.evaluate(() => Math.max(document.documentElement.scrollHeight, ...[...document.querySelectorAll('*')].filter((e) => e.scrollHeight > e.clientHeight + 20 && getComputedStyle(e).overflowY !== 'visible').map((e) => e.scrollHeight)));
      if (h > 844) { await page.setViewportSize({ width: phone ? 390 : 1280, height: Math.min(h + 160, 3200) }); await sleep(500); }
      const tag = `${name}/${form}/${theme}/${id}`;
      const bad = await gaps(page);
      check(`${tag}: page rendered sortable cards`, (await page.locator('.sortable-item').count()) > 0);
      check(`${tag}: card gaps equal --gap-stack`, bad.length === 0, bad.join('; '));
      const f = path.join(OUT, `wired-${name}-${form}-${theme}-${id}-${stamp()}.png`);
      await page.screenshot({ path: f }); console.log('  shot', f);
    }
    await ctx.close();
  }
  await browser.close();
}
if (which !== 'webkit') await run('chromium', chromium);
if (which !== 'chromium') await run('webkit', webkit);
console.log(failed ? `FAILED ${failed}` : 'ALL PASS');
process.exit(failed ? 1 : 0);
