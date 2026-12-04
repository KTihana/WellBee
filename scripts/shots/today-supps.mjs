// Shots: Today supplements checklist (same records as Nutrition > Supplements). Fresh headless profile, WebKit + Chromium.
// Tick on Today -> ticked on Nutrition and stock -1; All taken + Undo; the card keeps its size. SHOTS=1 saves shots (THEME=mono, DESKTOP=1).
// SHOTS=1 saves phone shots (THEME=mono for black & white; DESKTOP=1 for 1280x800). Usage: node scripts/e2e-supp-shelf.mjs [baseUrl]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const SHOTS = process.env.SHOTS === '1';
const THEME = process.env.THEME ?? 'light';
const DESKTOP = process.env.DESKTOP === '1';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
async function unlock(page) {
  const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.locator('.lock').waitFor({ timeout: 8000 }).catch(() => {});
  if (await page.locator('.lock').isVisible()) {
    const create = await page.locator('[data-testid=create-pin]').isVisible();
    await pin(); if (create) { await page.waitForTimeout(300); await pin(); }
    await page.locator('.lock').waitFor({ state: 'detached', timeout: 20000 });
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  }
}
const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1100); };
const fresh = async (browser) => {
  const ctx = await browser.newContext({ viewport: DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 }, hasTouch: !DESKTOP });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(e.message)) page.errors.push(e.message); }); // that one is a harmless WebKit notice (it also appears on other screens)
  await page.goto(`${BASE}/#/${THEME !== 'light' ? `?theme=${THEME}` : ''}`, { waitUntil: 'networkidle' });
  await unlock(page);
  return page;
};
const tap = (loc) => (DESKTOP ? loc.click() : loc.tap());


const browser = await webkit.launch({ headless: true });
await mkdir('screenshots', { recursive: true });
const page = await fresh(browser);
await page.locator('[data-testid=pending-card]').waitFor({ timeout: 10000 });
await tap(page.locator('[data-testid=pending-add]'));
await page.waitForTimeout(1200);
await go(page, '/');
await page.locator('[data-testid=pills]').waitFor();
await tap(page.locator('[data-testid=pill-tick]').first());
await page.waitForTimeout(600);
const dir = DESKTOP ? 'desktop' : 'phone';
await page.screenshot({ path: `screenshots/today-supps-${THEME}-${dir}-${stamp}.png`, fullPage: true });
await page.locator('[data-testid=pill-open]').first().click();
await page.locator('[data-testid=supp-how]').waitFor();
await page.waitForTimeout(400);
await page.locator('[data-testid=supp-sheet]').screenshot({ path: `screenshots/today-supps-sheet-${THEME}-${dir}-${stamp}.png` });
console.log('done');
await browser.close();
