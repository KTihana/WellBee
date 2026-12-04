// "Snug" guard: every tab's desktop card stack must pack tightly. HEADLESS ONLY. Needs the dev server (default http://localhost:3000).
// For every route, in WebKit + Chromium at 1280x800 (and the phone 390x844 for the vertical rules), with empty data and with seeded data, fails when
//   - two cards one above the other (same column) have a vertical gap bigger than the token gap (--gap-stack): a hole,
//   - a sortable two-column stack is not split as evenly as its card heights allow (column-height imbalance: the break is not at the best card),
//   - the columns of a stack start at different heights,
//   - a card has empty space at its bottom (content ends more than a token gap above the card padding): a stretched / half-empty card.
// SNUG_SHOTS=1 also saves full-page screenshots to screenshots/snug-*.png.
// Usage: npm run check:snug [baseUrl]   (exit 1 on any violation). SNUG_ENGINE=webkit|chromium, SNUG_ROUTES=a,b limit the run, SNUG_SHOW=1 prints the column heights.
import { chromium, webkit } from 'playwright';
import { writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import markers from '../src/data/dna/markers.json' with { type: 'json' };
import { demoGenotypeRows } from '../src/features/dna/demo.ts';
import { toMyHeritage } from '../src/lib/dna/testFixtures.ts';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
// Every route: the ones below plus every group / section the app's own nav lists (so a new tab such as Mind is covered the day it exists).
const EXTRA = ['', 'calendar', 'calendar/routines', 'fitness/today', 'fitness/plan', 'fitness/routines', 'fitness/progress', 'fitness/body', 'sleep', 'sleep/dreams', 'cycle', 'cycle/history',
  'skincare/today', 'skincare/plan', 'skincare/products', 'skincare/progress', 'skincare/massage', 'skincare/treatments', 'haircare/today', 'haircare/plan', 'haircare/products', 'haircare/progress', 'teeth/today', 'teeth/plan', 'teeth/products', 'teeth/gums', 'teeth/guide', 'mind/today', 'mind/journal', 'mind/mood', 'mind/screen', 'mind/calm', 'mind/meditate', 'mind/cold', 'mind/doctor'];
let ROUTES = process.env.SNUG_ROUTES ? process.env.SNUG_ROUTES.split(',') : EXTRA;
const DNA_FILE = path.join(os.tmpdir(), 'wellbee-snug-synthetic-dna.csv'); // synthetic genotypes from the marker DB, never a real file
await writeFile(DNA_FILE, toMyHeritage(demoGenotypeRows(markers.markers)));
const SIZES = [[1280, 800], [390, 844]];
const SHOW = !!process.env.SNUG_SHOW;
let failed = 0;

function measure({ SHOW }) {
  const out = [];
  const main = document.querySelector('.shell__main'); if (!main) return ['no .shell__main'];
  const gap = parseFloat(getComputedStyle(main).rowGap) || 0; // --gap-stack
  const tol = 1.5, SLACK = 24, STRETCH_MAX = 48; // STRETCH_MAX: as in SortableStack, the first row is stretched level when its cards differ by no more than this; // a column may be this much off the ideal (a few lines of text)
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
  const name = (e) => (e.dataset?.testid ?? e.dataset?.sortId ?? (typeof e.className === 'string' ? e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') ?? e.tagName.toLowerCase()) || e.tagName.toLowerCase();
  const own = (e) => !e.closest('.ui-sheet, [role=dialog], .toast, .ui-toast, .sortable-slot');
  const cards = [...main.querySelectorAll('.ui-card')].filter((c) => vis(c) && own(c) && !c.parentElement.closest('.ui-card'));
  // 1. holes: the nearest card below in the same column
  for (const a of cards) {
    const ra = a.getBoundingClientRect(); let best = null;
    for (const b of cards) {
      if (a === b) continue; const rb = b.getBoundingClientRect();
      if (rb.top < ra.bottom - tol || rb.left >= ra.right - tol || rb.right <= ra.left + tol) continue;
      if (!best || rb.top < best.top) best = rb;
    }
    if (best && best.top - ra.bottom > gap + tol && ![...main.querySelectorAll('h1, h2, h3, p, button, a, .ui-btn')].some((h) => { if (h.closest('.ui-card') || !vis(h)) return false; const rh = h.getBoundingClientRect(); return rh.top >= ra.bottom - tol && rh.bottom <= best.top + tol && rh.left < ra.right && rh.right > ra.left; })) /* a heading or a button between two cards is content, not a hole */ out.push(`hole of ${Math.round(best.top - ra.bottom)}px (token ${gap}) under card ${name(a)}`);
  }
  // 2. stretched card: content ends well above the card's bottom padding (a card stretched level with its row neighbour may keep up to STRETCH_MAX of air)
  for (const c of cards) {
    const r = c.getBoundingClientRect(), cs = getComputedStyle(c), padB = parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth);
    let low = r.top;
    for (const k of c.querySelectorAll('*')) { if (!vis(k) || getComputedStyle(k).position === 'absolute') continue; low = Math.max(low, k.getBoundingClientRect().bottom); }
    const empty = r.bottom - padB - low;
    if (empty > gap + tol + (c.closest('[data-stretch]') ? STRETCH_MAX : 0) && !c.querySelector('.cal-grid, canvas')) out.push(`card ${name(c)} has ${Math.round(empty)}px empty at its bottom`);
  }
  // 3. sortable two-column stacks: even split, same start
  for (const s of main.querySelectorAll('.sortable')) {
    if (!vis(s) || getComputedStyle(s).columnCount !== '2') continue;
    const sw = s.getBoundingClientRect().width;
    const items = [...s.querySelectorAll(':scope > [data-sort-id]')].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && b.width < sw * 0.75; }); // a full-width strip (eating hours) is not part of the columns
    if (items.length < 2) continue;
    const r = items.map((e) => e.getBoundingClientRect());
    const lefts = [...new Set(r.map((x) => Math.round(x.left)))].sort((p, q) => p - q);
    if (lefts.length < 2) { out.push(`stack ${name(s)} (${items.length} cards) is one column on desktop`); continue; }
    const cols = lefts.map((l) => r.filter((x) => Math.abs(x.left - l) < 3));
    const tops = cols.map((c) => Math.min(...c.map((x) => x.top)));
    if (Math.max(...tops) - Math.min(...tops) > tol) out.push(`stack ${name(s)}: columns start at different heights`);
    const firstRow = cols.map((c) => c.reduce((a, x) => (x.top < a.top ? x : a)));
    const fh = firstRow.map((x) => x.height), fb = firstRow.map((x) => x.bottom);
    if (s.querySelector(':scope > [data-stretch]') && Math.abs(fb[0] - fb[1]) > 1) /* the first row is stretched level only where that does not unbalance the columns */ out.push(`stack ${name(s)}: the first row's two cards end ${Math.round(Math.abs(fb[0] - fb[1]))}px apart (they should share a bottom edge)`);
    const h = r.map((x) => x.height + gap), total = h.reduce((p, q) => p + q, 0);
    const isPair = s.hasAttribute('data-pair-first');
    let best = Infinity; // the most even split into two columns any card order could give
    if (isPair && h.length >= 2) {
      let diffs = new Set([h[0] - h[1]]);
      for (let i = 2; i < h.length; i++) {
        const next = new Set();
        for (const d of diffs) { next.add(d + h[i]); next.add(d - h[i]); }
        diffs = next;
      }
      for (const d of diffs) best = Math.min(best, Math.abs(d));
    } else if (h.length <= 22) {
      let sums = new Set([0]); for (const x of h) { const n = new Set(sums); for (const v of sums) n.add(v + x); sums = n; } for (const v of sums) best = Math.min(best, Math.abs(total - 2 * v));
    }
    const colH = cols.map((c) => c.reduce((p, x) => p + x.height + gap, 0));
    const diff = Math.abs(colH[0] - colH[1]);
    if (SHOW) out.push(`  [stack ${name(s)} ${items.length} cards, columns ${colH.map(Math.round)} best diff ${Math.round(best)}]`);
    if (diff > best + SLACK + (s.querySelector(':scope > [data-stretch]') ? STRETCH_MAX : 0)) /* a level first row costs some evenness */ out.push(`stack ${name(s)}: columns are ${Math.round(colH[0])} / ${Math.round(colH[1])} tall (most even possible ${Math.round(best)})`);
  }
  return out;
}

const pin = async (page) => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
async function unlock(page) { // a dev-server reload (someone else's edit) puts the lock screen back
  if (await page.locator('.keypad__key--ok').isVisible().catch(() => false)) { await pin(page); await page.locator('.lock').waitFor({ state: 'detached', timeout: 8000 }).catch(() => {}); await page.waitForTimeout(800); }
}
async function seed(page) {
  for (let tries = 0; ; tries++) try { await seedOnce(page); return; } catch (e) { if (tries > 2) throw e; await page.waitForLoadState('load').catch(() => {}); await page.waitForTimeout(1500); await unlock(page); } // a dev-server reload (another edit) can interrupt it
}
async function seedOnce(page) {
  await page.evaluate(async () => {
    const log = await import('/src/lib/log/index.ts'); const { repos } = await import('/src/lib/db/repos.ts'); const { addDays } = await import('/src/lib/recurrence.ts');
    const d = await import('/src/features/nutrition/diary.ts'); const fe = await import('/src/features/nutrition/foodEntry.ts'); const foods = await import('/src/lib/foods/index.ts');
    const day = (back) => d.shiftDay(d.dayKeyOf(), -back); const today = day(0);
    for (const [back, w, c] of [[0, 62, 70], [5, 62.5, 71], [10, 63, 71.5]]) await log.logService('bodyLog').create({ date: day(back), weightKg: w, waistCm: c, source: 'manual' });
    for (const [back, a, v, u] of [[0, 'ferritin', 40, 'µg/L'], [0, 'vitamin_d', 70, 'nmol/L'], [20, 'ferritin', 35, 'µg/L'], [0, 'hba1c', 5.2, '%'], [0, 'tsh', 2, 'mIU/L']]) await log.logService('labs').create({ date: day(back), results: [{ analyte: a, value: v, unit: u }], attachmentPhotoIds: [] });
    for (const [b, s, di, pu] of [[1, 126, 80, 70], [2, 131, 84, 72], [4, 138, 88, 75], [7, 135, 86, 71]]) await log.logService('homeReadings').create({ date: addDays(today, -b), time: '08:15', kind: 'bp', sys: s, dia: di, pulse: pu });
    for (const [b, m, c] of [[1, 5.2, 'fasting'], [2, 5.6, 'fasting'], [3, 5.1, 'fasting']]) await log.logService('homeReadings').create({ date: addDays(today, -b), time: '07:30', kind: 'glucose', mmol: m, context: c });
    for (const back of [0, 1, 2, 3, 8, 9, 10]) for (const [id, g, meal, time] of [['u-2346396', 40, 'breakfast', '08:10'], ['u-330137', 156, 'lunch', '13:00']]) { const f = await foods.getFood(id); await log.logService('foodLog').create(fe.entryFromFood(f, g, meal, day(back), time, fe.foodName(f, 'en'), undefined, 'manual')); }
    for (const [back, min, q] of [[0, 430, 4], [1, 455, 4], [2, 400, 3], [3, 470, 5], [8, 380, 3], [9, 390, 3], [10, 360, 2]]) await log.logService('sleepLog').create({ date: day(back), durationMin: min, quality: q });
    for (const [back, m] of [[0, 'good'], [1, 'good'], [2, 'okay'], [3, 'good']]) await log.logService('moodLog').create({ date: day(back), mood: m, colour: '#888888', tags: [] });
    for (const [back, min] of [[1, 40], [3, 30]]) await log.logService('workouts').create({ date: day(back), durationMin: min, kind: 'strength', title: 'Full body', exercises: [] });
    const start = addDays(today, -14);
    for (const [preset, watch] of [['magnesium', ['sleep']], ['noScreens', ['mood']]]) await repos.experiments.put({ kind: 'experiment', preset, startDate: start, weeks: 2, watch });
  });
}

for (const [engName, engine] of Object.entries({ webkit, chromium }).filter(([n]) => !process.env.SNUG_ENGINE || n === process.env.SNUG_ENGINE)) {
  const browser = await engine.launch({ headless: true });
  for (const [w, h] of SIZES) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } }); await ctx.addInitScript(() => { try { localStorage.setItem('wellbee-settings', JSON.stringify({ state: { hiddenSections: ['on:peptides'] }, version: 0 })); } catch { /* ignore */ } }); const page = await ctx.newPage();
    page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(String(e))) console.log('PAGEERROR', String(e)); }); // the WebKit ResizeObserver loop notice is benign
    await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
    if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 6000 }).then(() => true, () => false)) { await pin(page); await page.waitForTimeout(200); await pin(page); await page.locator('.lock').waitFor({ state: 'detached' }); }
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 6000 }).then(() => true, () => false)) await later.click();
    await page.waitForTimeout(600);
    if (!process.env.SNUG_ROUTES && w === SIZES[0][0]) {
      const fromNav = await page.evaluate(async () => { const { GROUPS } = await import('/src/components/layout/nav.ts'); return GROUPS.flatMap((g) => (g.sections.length ? g.sections.map((x) => `${g.path}/${x}`) : [g.path])); }).catch(() => []);
      ROUTES = [...new Set([...EXTRA, ...fromNav])];
    }
    for (const state of ['empty', 'seeded', 'eating', 'dna']) {
      if (state === 'seeded') { await seed(page); await page.waitForTimeout(500); }
      if (state === 'eating') await page.evaluate(async () => { const { useSettings } = await import('/src/store/settings.ts'); useSettings.getState().setEatingWindow({ on: true, start: '08:00', end: '20:00' }); }); // Today with the eating-hours line above the cards
      if (state === 'dna') { // DNA imported (synthetic): the In short cards and the results
        await page.evaluate(() => { location.hash = '#/dna'; }); await page.waitForTimeout(1200);
        try { await page.locator('[data-testid=dna-import-input]').setInputFiles(DNA_FILE); await page.locator('[data-testid=pin-protect]').waitFor({ timeout: 8000 }); for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click({ timeout: 2000 }).catch(() => {}); /* the sheet may submit on the sixth digit */ await page.locator('[data-testid=dna-import-done]').waitFor({ timeout: 60000 }); await page.waitForTimeout(800); }
        catch (e) { failed++; console.error(`FAIL ${engName} ${w} /dna (dna): import did not complete (${String(e).slice(0, 80)})`); continue; }
      }
      for (const r of state === 'eating' ? [''] : state === 'dna' ? ['dna'] : ROUTES) {
        await unlock(page);
        await page.mouse.move(5 + (ROUTES.indexOf(r) % 7), 5); await page.mouse.down(); await page.mouse.up(); // activity, so the app's idle lock never kicks in
        await page.evaluate((x) => { location.hash = x; }, `#/${r}`); await page.locator('.shell__main').waitFor({ timeout: 8000 }).catch(() => {}); await page.waitForTimeout(1800); // past the page's own data settling
        if (state === 'eating' && !(await page.locator('[data-testid=eating-status]').count())) { // no meal-window data in this throwaway profile: put the same line in the notes slot so the layout is still exercised
          await page.evaluate(() => { const n = document.querySelector('[data-testid=today-notes]'); if (n) { const d = document.createElement('div'); d.className = 'estatus'; d.dataset.testid = 'eating-status'; d.textContent = 'Eating hours · until 20:00'; n.appendChild(d); } });
          await page.waitForTimeout(600);
        }
        if (r.startsWith('cycle')) { const st = page.locator('[data-testid=cycle-start]').first(); if (await st.isVisible().catch(() => false)) { await st.click(); await page.waitForTimeout(900); } }
        if (process.env.SNUG_SHOTS) await page.screenshot({ path: `screenshots/snug-${r.replace(/\//g, '-') || 'today'}-${state}-${engName}-${w}.png`, fullPage: true });
        let found = []; for (let k = 0; k < 3; k++) { try { found = await page.evaluate(measure, { SHOW }); break; } catch { await page.waitForTimeout(1500); await unlock(page); } } // a dev-server reload can interrupt a read
        if (found.length === 1 && found[0] === 'no .shell__main') { await page.reload({ waitUntil: 'load' }).catch(() => {}); await page.evaluate((x) => { location.hash = x; }, `#/${r}`); await page.locator('.shell__main').waitFor({ timeout: 15000 }).catch(() => {}); await unlock(page); await page.waitForTimeout(1800); found = await page.evaluate(measure, { SHOW }).catch(() => found); if (found[0] === 'no .shell__main') found = [`no .shell__main: ${(await page.locator('body').innerText().catch(() => '')).slice(0, 90).replace(/\n/g, ' | ')}`]; } // one more try: a dev-server reload can leave a blank page
        for (const m of found) {
          if (m.startsWith('  [')) { console.log(`${engName} ${w} /${r} (${state})${m}`); continue; }
          failed++; console.error(`FAIL ${engName} ${w} /${r} (${state}): ${m}`);
        }
      }
    }
  }
  await browser.close();
}
if (failed) { console.error(`check:snug: ${failed} problem(s)`); process.exit(1); }
console.log('check:snug: every tab is snug');
