// E2E: the daily Brazil nut (Today + Nutrition > Diary + Settings). Fresh headless profile, WebKit + Chromium, phone 390x844.
// Tick on Today -> ticked on the Diary and selenium went up -> untick -> Undo; Settings: change amount, Remove + Undo makes it vanish from both.
// SHOTS=1 saves shots (THEME=mono for black & white; DESKTOP=1 for 1280x800). Usage: node scripts/e2e-staples.mjs [baseUrl]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const SHOTS = process.env.SHOTS === '1';
const THEME = process.env.THEME ?? 'light';
const DESKTOP = process.env.DESKTOP === '1';
const LANG = process.env.LANG_UI ?? 'en';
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
  const ctx = await browser.newContext({ viewport: DESKTOP ? { width: 1280, height: 800 } : { width: 390, height: 844 }, hasTouch: !DESKTOP, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(e.message)) page.errors.push(e.message); });
  await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), LANG);
  await page.goto(`${BASE}/#/${THEME !== 'light' ? `?theme=${THEME}` : ''}`, { waitUntil: 'networkidle' });
  await unlock(page);
  return page;
};
const tap = (loc) => (DESKTOP ? loc.click() : loc.tap());
const shot = async (page, name, engine) => { if (SHOTS && engine === 'chromium') { await mkdir('screenshots/staples', { recursive: true }); await page.screenshot({ path: `screenshots/staples/${name}-${DESKTOP ? 'desktop' : 'phone'}-${THEME}-${LANG}-${stamp}.png`, fullPage: true }); } };
const checked = (page, card) => page.locator(`[data-testid=${card}] [data-testid=staple-tick]`).isChecked();
const toastUndo = async (page) => { const b = page.locator('[data-testid=toast] .snack__action'); await b.waitFor({ timeout: 4000 }); await tap(b); };
const seValue = async (page) => {
  await go(page, '/nutrition/diary');
  const open = page.locator('[data-testid=nutrients-toggle]');
  if ((await open.getAttribute('aria-expanded')) !== 'true') await tap(open);
  const txt = (await page.locator('[data-testid=nutrient-se] .nutrients__val').innerText()).trim();
  return /^[\d.,]+/.test(txt) ? parseFloat(txt.replace(',', '.')) : 0;
};

for (const [engine, launcher] of [['webkit', webkit], ['chromium', chromium]]) {
  const browser = await launcher.launch({ headless: true });
  try {
    const page = await fresh(browser);
    await go(page, '/');
    const today = page.locator('[data-testid=staples-today]');
    ok(await today.count() === 1, `${engine}: Today shows the daily Brazil nut card`);
    ok(!(await checked(page, 'staples-today')), `${engine}: not ticked at first`);
    const h0 = (await today.boundingBox()).height;
    await shot(page, 'today-before', engine);
    const se0 = await seValue(page);
    await go(page, '/');
    await tap(today.locator('.ui-check'));
    await page.waitForTimeout(500);
    ok(await checked(page, 'staples-today'), `${engine}: tick on Today`);
    ok(Math.abs((await today.boundingBox()).height - h0) < 0.5, `${engine}: the card does not resize on tap`);
    await shot(page, 'today-ticked', engine);
    await go(page, '/nutrition/diary');
    const diary = page.locator('[data-testid=staples-diary]');
    ok(await diary.count() === 1 && await checked(page, 'staples-diary'), `${engine}: ticked on Nutrition too`);
    ok((await diary.innerText()).includes(LANG === 'hr' ? 'Brazilski orah · 1 dnevno' : 'Brazil nut · 1 a day'), `${engine}: the row reads "Brazil nut · 1 a day"`);
    const snacks = await page.locator('[data-testid=meal-snack]').innerText();
    ok(/razil/i.test(snacks), `${engine}: the nut is in Snacks`);
    const se1 = await seValue(page);
    ok(se1 > se0 + 20, `${engine}: selenium went up (${se0} -> ${se1})`);
    await tap(page.locator('[data-testid=staple-why]'));
    ok(await page.locator('[data-testid=staple-why-text]').count() === 1 && (await page.locator('[data-testid=staple-why-text]').innerText()).includes('255'), `${engine}: Why? has the limit`);
    await shot(page, 'diary-why', engine);
    await tap(page.locator('[data-testid=staple-why]'));
    // untick on the Diary, Undo
    await tap(diary.locator('.ui-check'));
    await page.waitForTimeout(500);
    ok(!(await checked(page, 'staples-diary')), `${engine}: untick removes the entry`);
    ok(!/razil/i.test(await page.locator('[data-testid=meal-snack]').innerText()), `${engine}: gone from Snacks`);
    await toastUndo(page);
    await page.waitForTimeout(500);
    ok(await checked(page, 'staples-diary'), `${engine}: Undo ticks it again`);
    await go(page, '/');
    ok(await checked(page, 'staples-today'), `${engine}: Today follows`);
    // Settings: change amount, remove + Undo
    await go(page, '/settings/settings');
    const set = page.locator('[data-testid=staples-settings]');
    await set.scrollIntoViewIfNeeded();
    await shot(page, 'settings', engine);
    await tap(set.locator('[data-testid=staple-set-open]'));
    await page.locator('[data-testid=staple-sheet]').waitFor();
    await tap(page.locator('[data-testid=staple-plus]'));
    await page.waitForTimeout(300);
    ok((await page.locator('[data-testid=staple-n]').innerText()).trim() === '2', `${engine}: Change amount to 2`);
    await shot(page, 'sheet', engine);
    await tap(page.locator('[data-testid=staple-minus]'));
    await tap(page.locator('[data-testid=staple-remove]'));
    await page.waitForTimeout(500);
    await go(page, '/');
    ok(await page.locator('[data-testid=staples-today]').count() === 0, `${engine}: Remove from daily: gone from Today`);
    await go(page, '/nutrition/diary');
    ok(await page.locator('[data-testid=staples-diary]').count() === 0, `${engine}: gone from Nutrition`);
    await go(page, '/settings/settings');
    await tap(page.locator('[data-testid=staple-set-add]'));
    await page.waitForTimeout(400);
    await go(page, '/');
    ok(await page.locator('[data-testid=staples-today]').count() === 1, `${engine}: adding it back brings it back`);
    ok(page.errors.length === 0, `${engine}: no page errors ${page.errors.join(' | ')}`);
  } catch (e) { fails++; console.log(`FAIL ${engine}: ${e.message}`); }
  await browser.close();
}
process.exit(fails ? 1 : 0);
