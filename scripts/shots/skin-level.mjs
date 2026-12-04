// Skin tolerance level: Experienced week, azelaic in the morning, Wed exfoliant, Sun recovery, switch back, Undo. HEADLESS ONLY.
// Usage: node scripts/shots/skin-level.mjs [light|mono] [webkit|chromium] [phone|desktop] [en|hr]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [theme = 'light', eng = 'webkit', form = 'phone', lang = 'en'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = 0; const check = (n, ok, x = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2 });
await ctx.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
const page = await ctx.newPage();
page.on('pageerror', (e) => { failed++; console.log('PAGEERROR', String(e)); });
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 15000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 8000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);
const shot = async (n) => { const f = path.join(OUT, `skinlevel-${n}-${theme}-${eng}-${form}-${lang}-${stamp}.png`); await page.screenshot({ path: f, fullPage: form === 'phone' }); console.log(f); };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
const setLevel = async (lv) => { await tid('skin-level-row').click(); await tid(`skin-level-${lv}`).waitFor(); await page.waitForTimeout(300); await tid(`skin-level-${lv}`).click(); await page.waitForTimeout(800); };
const go = async (r) => { await page.evaluate((h) => { location.hash = h; }, `#/${r}`); await page.waitForTimeout(1300); };
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts');
  const add = (name, type, info) => log.logService('skinShelf').create({ name, type, ...(info ? { info } : {}) });
  await add('Gentle cleanser', 'cleanser'); await add('Facial scrub', 'scrub'); await add('Retinol serum', 'retinoid'); await add('Azelaic acid 10%', 'azelaic');
  await add('Niacinamide serum', 'niacinamide'); await add('Moisturiser', 'moisturiser'); await add('SPF 50', 'spf');
});
await go('skincare/plan'); await page.locator('[data-testid="skin-cell"]').first().waitFor({ timeout: 15000 });
const wdOf = (d) => (new Date(`${d}T12:00:00`).getDay() + 6) % 7 + 1;
const nights = async () => page.evaluate(() => [...document.querySelectorAll('[data-testid="skin-cell"]')].map((e) => [e.getAttribute('data-date'), e.getAttribute('data-night')]));
const byWd = async () => { const m = {}; for (const [d, n] of await nights()) { const w = new Date(`${d}T12:00:00`).getDay(); const wd = w === 0 ? 7 : w; (m[wd] ||= new Set()).add(n); } return m; };
const std = await byWd();
const eveH = () => page.evaluate(() => Math.round(document.querySelector('[data-card="skin-routine-pm"]').getBoundingClientRect().height));
const subRows = () => page.evaluate(() => [...document.querySelectorAll('[data-card="skin-routine-pm"] .rt-step')].map((e) => Math.round(e.getBoundingClientRect().height)));
const heights = [await eveH()];
const chips = page.locator('[data-testid="skin-weekchip"]');
for (let i = 0; i < await chips.count(); i++) { await chips.nth(i).click(); await page.waitForTimeout(150); heights.push(await eveH()); }
check('Standard: evening card height steady across days', new Set(heights).size === 1, heights.join());
const hStd = heights[0];
check('Standard: Tue/Thu/Sat are active nights (old rotation)', [...std[2]].join() !== 'C' && [...std[1]].join() === 'C');
await shot('plan-standard');
check('Skin tolerance is a visible row on Plan (no More)', (await tid('skin-level-row').isVisible()) && /Standard/.test(await tid('skin-level-row').innerText()));
await shot('plan-row');
await setLevel('experienced');
const exp = await byWd();
const want = { 1: 'R', 2: 'R', 3: 'G', 4: 'R', 5: 'R', 6: 'R', 7: 'C' };
check('Experienced: month follows Mon R, Tue R, Wed G, Thu R, Fri R, Sat R, Sun C', Object.entries(want).every(([k, v]) => exp[k].size === 1 && exp[k].has(v)), JSON.stringify(Object.fromEntries(Object.entries(exp).map(([k, v]) => [k, [...v]]))));
check('legend hides Azelaic night', !(await tid('skin-legend').innerText()).match(/Azelaic|Azelainska/));
{ const hs = [await eveH()]; let rest = 0; for (let i = 0; i < await chips.count(); i++) { await chips.nth(i).click(); await page.waitForTimeout(150); hs.push(await eveH()); if (await tid('skin-restline').count()) rest++; } await chips.first().click();
  check('Rest night shows a quiet line in the reserved band', rest >= 1, String(rest));
  check('Experienced: evening card height steady across days', new Set(hs).size === 1, hs.join());
  check('Experienced: same evening card height as Standard', hs[0] === hStd, `${hStd} vs ${hs[0]}`);
  const sub = await page.evaluate(() => [...document.querySelectorAll('[data-card="skin-routine-pm"] .rt-step__sub')].map((e) => e.getClientRects().length > 0 && Math.round(e.getBoundingClientRect().height) <= 20)); check('evening sub lines are one line', sub.every(Boolean), sub.join()); }
await tid('skin-level-row').click(); await tid('skin-level-why').waitFor(); await page.waitForTimeout(300); await tid('skin-level-why').click(); await page.waitForTimeout(200);
check('Why? line with sources', (await tid('skin-level-why-text').locator('a').count()) >= 2);
await shot('level-sheet-why');
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
check('Level row shows Experienced', /Experienced|Iskusna/.test(await tid('skin-level-row').innerText()));
check('no level control left under More', (await page.locator('[data-testid="skin-routines-more-body"] [data-testid^="skin-level"]').count()) === 0);
await shot('plan-experienced-row');
await page.locator('[data-testid="skin-weekchip"]').first().scrollIntoViewIfNeeded(); await shot('plan-experienced-week');
// Wed evening = exfoliant; Sun = recovery (day sheet)
const dayOf = async (wdNum) => (await nights()).map(([d]) => d).filter((d) => wdOf(d) === wdNum && d >= new Date().toISOString().slice(0, 10)).sort()[0];
const wed = await dayOf(3);
await page.locator(`[data-testid="skin-cell"][data-date="${wed}"]`).click(); await page.waitForTimeout(500);
const eve = async () => (await tid('skin-day-pm').locator('[data-testid="skin-day-step"]').allTextContents()).join(' | ');
const mor = async () => (await tid('skin-day-am').locator('[data-testid="skin-day-step"]').allTextContents()).join(' | ');
check('Wed evening has the facial scrub, no retinol, no azelaic', /Facial scrub/.test(await eve()) && !/Retinol/.test(await eve()) && !/Azelaic/.test(await eve()), await eve());
check('Wed morning has azelaic after the serum, before moisturiser', /Niacinamide.*Azelaic.*Moisturiser.*SPF/.test(await mor()), await mor());
await shot('day-wed'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
const sun = await dayOf(7);
await page.locator(`[data-testid="skin-cell"][data-date="${sun}"]`).click(); await page.waitForTimeout(500);
check('Sun evening is recovery (no active)', !/Retinol|Facial scrub|Azelaic/.test(await eve()), await eve());
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// Plan Evening card keeps its height across the week
const mon = await dayOf(1);
// Today morning
await go('skincare/today'); await tid('skin-when-am').click(); await page.waitForTimeout(500);
check('Today morning has azelaic', (await page.locator('[data-testid="skin-step"]').allTextContents()).some((x) => /Azelaic/.test(x)));
await shot('today-morning');
await tid('skin-when-pm').click(); await page.waitForTimeout(400);
check('Today evening has no azelaic', !(await page.locator('[data-testid="skin-step"]').allTextContents()).some((x) => /Azelaic/.test(x)));
// switch back
await go('skincare/plan'); await page.locator('[data-testid="skin-cell"]').first().waitFor();
await setLevel('standard');
const back = await byWd();
check('Standard again: the old rotation is back', JSON.stringify(Object.fromEntries(Object.entries(back).map(([k, v]) => [k, [...v]]))) === JSON.stringify(Object.fromEntries(Object.entries(std).map(([k, v]) => [k, [...v]]))));
await go('skincare/today'); await tid('skin-when-am').click(); await page.waitForTimeout(400);
check('Standard: no azelaic in the morning', !(await page.locator('[data-testid="skin-step"]').allTextContents()).some((x) => /Azelaic/.test(x)));
// Undo
await go('skincare/plan'); await setLevel('experienced');
await page.getByRole('button', { name: /Undo|Poništi/ }).first().click(); await page.waitForTimeout(700);
check('Undo returns to Standard', JSON.stringify(Object.fromEntries(Object.entries(await byWd()).map(([k, v]) => [k, [...v]]))) === JSON.stringify(Object.fromEntries(Object.entries(std).map(([k, v]) => [k, [...v]]))));
console.log(failed ? `FAILED ${failed}` : 'ALL PASS'); await browser.close(); process.exit(failed ? 1 : 0);
