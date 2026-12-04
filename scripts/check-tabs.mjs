// Selection never changes size or position: for every in-page sub-nav, visit each sub-page and compare the
// bounding boxes of the .subtabs row and every pill, plus the row's scrollLeft and the page scrollX. Chromium + WebKit, phone 390x844, headless.
// Usage: npm run check:tabs [baseUrl]   (dev server must be running; exit 1 on any difference > 0.5px)
import { chromium, webkit } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const NAVS = [
  { name: 'nutrition', sections: ['diary', 'recipes', 'inventory', 'supplements'] },
  { name: 'skincare', sections: ['today', 'plan', 'products', 'progress', 'massage', 'treatments'] },
  { name: 'haircare', sections: ['today', 'plan', 'products', 'progress', 'treatments'] },
  { name: 'teeth', sections: ['today', 'plan', 'products', 'gums', 'guide'] },
  { name: 'fitness', sections: ['today', 'plan', 'routines', 'progress', 'body'] },
  { name: 'health', sections: ['checkups', 'symptoms', 'gut', 'history', 'labs', 'review', 'experiments'] },
  { name: 'peptides', sections: ['today', 'log', 'supplies', 'guide'] },
  { name: 'mind', sections: ['today', 'journal', 'mood', 'screen', 'calm', 'meditate', 'cold'] },
];
const TOL = 0.5;
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };

for (const [engName, engine, lang] of [['chromium', chromium, 'en'], ['webkit', webkit, 'en'], ['chromium', chromium, 'hr'], ['webkit', webkit, 'hr']]) {
  const browser = await engine.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: Number(process.env.TABS_W ?? 390), height: 844 } })).newPage();
  await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { hiddenSections: ['on:peptides'], lang: l }, version: 0 })), lang);
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(500);

  const measure = async () => { await page.locator('.subtabs').waitFor(); return page.evaluate(() => {
    const row = document.querySelector('.subtabs');
    if (!row) return { row: [0, 0, 0, 0], pills: [], rowScroll: 0, pageX: 0, overflow: 0 };
    const rowRect = row.getBoundingClientRect();
    const rowBox = [rowRect.x, rowRect.y + scrollY, rowRect.width, rowRect.height];
    const pills = [...row.children].map((el) => {
      const r = el.getBoundingClientRect();
      return [r.x - rowRect.x + row.scrollLeft, r.y + scrollY, r.width, r.height];
    });
    return { row: rowBox, pills, rowScroll: row.scrollLeft, pageX: scrollX, overflow: row.scrollWidth - row.clientWidth };
  }); };
  for (const nav of NAVS) {
    const shots = [];
    for (const s of nav.sections) {
      await page.goto(`${BASE}/#/${nav.name}/${s}`);
      await page.locator('.subtabs').waitFor();
      await page.waitForTimeout(400);
      shots.push({ s, ...(await measure()) });
    }
    // also switch by clicking, after scrolling the page a little (the real phone gesture)
    for (const s of [...nav.sections].reverse()) {
      await page.evaluate(() => scrollTo(0, 40));
      await page.locator(`.subtabs a[href$="/${nav.name}/${s}"]`).click();
      await page.waitForTimeout(400);
      await page.evaluate(() => scrollTo(0, 0));
      shots.push({ s: `click:${s}`, ...(await measure()) });
    }
    const ref = shots[0];
    const vw = Number(process.env.TABS_W ?? 390);
    for (const m of shots) {
      const diffs = [...ref.row.map((v, i) => Math.abs(v - m.row[i])), ...ref.pills.flatMap((p, k) => p.map((v, i) => Math.abs(v - (m.pills[k]?.[i] ?? 1e9))))];
      if (Math.max(...diffs) > TOL) fail(`${engName}/${lang} ${nav.name}/${m.s}: box differs from ${nav.name}/${ref.s} by ${Math.max(...diffs).toFixed(2)}px`);
      if (m.pageX !== 0) fail(`${engName}/${lang} ${nav.name}/${m.s}: page scrollX ${m.pageX}`);
      if (ref.overflow === 0 && m.rowScroll !== ref.rowScroll) fail(`${engName}/${lang} ${nav.name}/${m.s}: row scrollLeft ${m.rowScroll} (ref ${ref.rowScroll})`);
    }
    if (vw >= 800 && ref.overflow > 0) fail(`${engName}/${lang} ${nav.name}: pills overflow the row by ${ref.overflow}px on desktop`);
    console.log(`${engName}/${lang} ${nav.name}: ${shots.length} states, row ${ref.row.map((v) => v.toFixed(1)).join(',')}, ${ref.pills.length} pills, overflow ${ref.overflow}`);
  }
  // Calendar toggle row (Mood / Period / Routines) and view switch: nothing past the viewport, and toggling never moves anything.
  await page.goto(`${BASE}/#/calendar`);
  await page.locator('.cal-tools').waitFor();
  await page.waitForTimeout(400);
  const calBoxes = () => page.evaluate(() => [...document.querySelectorAll('.cal-bar, .cal-bar .seg__btn, .cal-tools .ui-btn')].map((el) => { const r = el.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height, el.scrollWidth - el.clientWidth]; }));
  const before = await calBoxes();
  const vw = Number(process.env.TABS_W ?? 390);
  before.forEach((b, i) => { if (b[0] < -TOL || b[0] + b[2] > vw + TOL) fail(`${engName}/${lang} calendar control ${i} outside viewport (${b[0].toFixed(1)}..${(b[0] + b[2]).toFixed(1)})`); if (b[4] > 0) fail(`${engName}/${lang} calendar control ${i} text clipped by ${b[4]}px`); });
  for (const id of ['cal-mood-toggle', 'cal-cycle-toggle', 'view-week', 'view-day', 'view-month']) {
    await page.locator(`[data-testid=${id}]`).click(); await page.waitForTimeout(250);
    const after = await calBoxes();
    after.forEach((b, i) => { if (b.some((v, k) => k < 4 && Math.abs(v - before[i][k]) > TOL)) fail(`${engName}/${lang} calendar control ${i} moved after ${id}`); });
  }
  console.log(`${engName}/${lang} calendar: ${before.length} controls fit and stay put`);
  await browser.close();
}
process.exit(failed ? 1 : 0);
