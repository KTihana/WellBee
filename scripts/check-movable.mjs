// "Movable" guard: every card on every route must be an item of a SortableStack, so it can be dragged. HEADLESS ONLY. Needs the dev server.
// Visits every route (the check-snug list plus every nav section) in WebKit on the sample-data profile (all features filled) and fails for each visible
// `.ui-card` that is not inside `.sortable > [data-sort-id]`. Usage: npm run check:movable [baseUrl]   (exit 1 on any violation)
// MOVABLE_EMPTY=1 uses a fresh empty profile (empty states) instead of the sample data. MOVABLE_ROUTES=a,b limits the run, MOVABLE_ENGINE=chromium|webkit, MOVABLE_W=390 for the phone width.
import { chromium, webkit } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const EXTRA = ['', 'calendar', 'calendar/routines', 'fitness/today', 'fitness/plan', 'fitness/routines', 'fitness/progress', 'fitness/body', 'sleep', 'sleep/dreams', 'cycle', 'cycle/history',
  'skincare/today', 'skincare/plan', 'skincare/products', 'skincare/progress', 'skincare/massage', 'skincare/treatments', 'haircare/today', 'haircare/plan', 'haircare/products', 'haircare/progress', 'teeth/today', 'teeth/plan', 'teeth/products', 'teeth/gums', 'teeth/guide',
  'mind/today', 'mind/journal', 'mind/mood', 'mind/screen', 'mind/calm', 'mind/meditate', 'mind/cold', 'mind/doctor', 'peptides/today', 'peptides/log', 'peptides/supplies', 'peptides/guide', 'nutrition/diary', 'nutrition/supplements', 'nutrition/inventory', 'nutrition/recipes',
  'dna', 'health/labs', 'health/checkups', 'health/symptoms', 'health/gut', 'health/history', 'health/review', 'health/experiments', 'settings/settings'];
let ROUTES = process.env.MOVABLE_ROUTES ? process.env.MOVABLE_ROUTES.split(',') : EXTRA;

/**
 * Things that look like a card but are not one. Keep this list explicit; every entry needs its reason.
 *  - sheets, dialogs, toasts, the lock screen and the sample strip: overlays and chrome, not page content
 *  - a card nested in another card is part of that card (only the outer one is checked)
 *  - `[data-no-move]`: an explicit, reviewed opt-out on the element itself (say why next to it in the code)
 */
const NOT_CARDS = '.ui-sheet, .sheet, [role=dialog], .toast, .ui-toast, .lock, .sample-strip, .sortable-slot, [data-no-move]';

function measure(notCards) {
  const main = document.querySelector('.shell__main'); if (!main) return ['no .shell__main'];
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const out = [];
  for (const c of main.querySelectorAll('.ui-card')) {
    if (!vis(c) || c.closest(notCards) || c.parentElement.closest('.ui-card')) continue;
    const item = c.closest('[data-sort-id]');
    if (item && item.parentElement?.classList.contains('sortable')) continue;
    const label = c.getAttribute('data-testid') ?? (typeof c.className === 'string' ? c.className.trim().split(/\s+/).slice(0, 3).join('.') : c.tagName) + ` "${(c.textContent ?? '').trim().slice(0, 24)}"`;
    out.push(label);
  }
  return out;
}

let failed = 0;
for (const [engName, engine] of Object.entries({ webkit, chromium }).filter(([n]) => (process.env.MOVABLE_ENGINE ?? 'webkit') === n)) {
  const browser = await engine.launch({ headless: true });
  const w = Number(process.env.MOVABLE_W ?? 1280);
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 600 ? 844 : 800 } });
  await ctx.addInitScript((MOVABLE_EMPTY) => { try { if (!MOVABLE_EMPTY) sessionStorage.setItem('wellbee.sample', '1'); localStorage.setItem('wellbee-settings', JSON.stringify({ state: { hiddenSections: ['on:peptides'] }, version: 0 })); } catch { /* nothing */ } }, !!process.env.MOVABLE_EMPTY);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(String(e))) console.log('PAGEERROR', String(e)); });
  const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  const unlock = async () => { if (await page.locator('[data-testid=unlock], [data-testid=create-pin]').first().isVisible().catch(() => false)) { await pin(); await page.waitForTimeout(300); if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) await pin(); } };
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 6000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  if (await page.locator('[data-testid=setup-later]').waitFor({ timeout: 4000 }).then(() => true, () => false)) await page.locator('[data-testid=setup-later]').click();
  await page.waitForTimeout(2500); // the sample data is made on first open
  if (!process.env.MOVABLE_ROUTES) {
    const fromNav = await page.evaluate(async () => { const { GROUPS } = await import('/src/components/layout/nav.ts'); return GROUPS.flatMap((g) => (g.sections.length ? g.sections.map((x) => `${g.path}/${x}`) : [g.path])); }).catch(() => []);
    ROUTES = [...new Set([...EXTRA, ...fromNav])];
  }
  for (const r of ROUTES) {
    await unlock();
    await page.evaluate((x) => { location.hash = x; }, `#/${r}`); await page.locator('.shell__main').waitFor({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(1600);
    let found = ['unreadable']; for (let k = 0; k < 3; k++) { try { found = await page.evaluate(measure, NOT_CARDS); break; } catch { await page.waitForTimeout(1200); await unlock(); } }
    for (const m of found) { failed++; console.error(`FAIL ${engName} ${w} /${r}: not movable: ${m}`); }
    if (r === 'calendar') for (const v of ['week', 'day', 'month']) { // the Calendar's three views are three card stacks
      await page.locator(`[data-testid=view-${v}]`).click().catch(() => {}); await page.waitForTimeout(700);
      for (const m of await page.evaluate(measure, NOT_CARDS).catch(() => ['unreadable'])) { failed++; console.error(`FAIL ${engName} ${w} /calendar (${v} view): not movable: ${m}`); }
    }
  }
  await browser.close();
}
if (failed) { console.error(`check:movable: ${failed} card(s) are not in a SortableStack`); process.exit(1); }
console.log('check:movable: every card is movable');
