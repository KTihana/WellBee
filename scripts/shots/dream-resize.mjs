// Dream diary one page vs two-page spread by live width. HEADLESS ONLY. Usage: [BROWSER=webkit] node scripts/shots/dream-resize.mjs [mono|light|lavender]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const WK = process.env.BROWSER === 'webkit';
const theme = process.argv[2] ?? 'light';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const browser = await (WK ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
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
const pages = () => page.evaluate(() => ({ two: !!document.querySelector('.journal .jpage--right') && getComputedStyle(document.querySelector('.journal .jpage--right')).display !== 'none', one: !document.querySelector('.spread__clip') || document.querySelector('.journal')?.classList.contains('journal--one'), w: document.querySelector('.journal__book')?.clientWidth, left: document.querySelector('.jpage--left') ? Math.round(document.querySelector('.jpage--left').getBoundingClientRect().width) : null }));
let bad = 0;
const check = (label, cond) => { if (!cond) { bad++; console.log('FAIL', label); } };
const tag = `${WK ? 'wk' : 'cr'}-${theme}`;
for (const w of [1440, 1280, 1100, 1000, 900, 800, 600]) {
  await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(500);
  const r = await pages(); console.log(w, JSON.stringify(r));
  await page.screenshot({ path: path.join(OUT, `dream-resize-${tag}-${w}.png`) });
}
// two-page symmetry (left and right page mirror each other)
await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(500);
const geo = await page.evaluate(() => {
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
  const L = document.querySelector('.jpage--left'), R = document.querySelector('.jpage--right');
  if (!L || !R) return null;
  const cs = (e, k) => getComputedStyle(e)[k];
  return { L: r(L), R: r(R), fL: r(L.querySelector('.jpage__foot')), fR: r(R.querySelector('.jpage__foot')),
    bt: [cs(L.querySelector('.jpage__foot'), 'borderTopWidth'), cs(R.querySelector('.jpage__foot'), 'borderTopWidth')],
    bg: [cs(L, 'backgroundSize'), cs(R, 'backgroundSize'), cs(L, 'backgroundPositionY'), cs(R, 'backgroundPositionY')],
    mL: r(L.querySelector('.jpage__margin')), mR: r(R.querySelector('.jpage__margin')),
    tL: L.querySelector('.jpage__foot').children[0].getBoundingClientRect().y, tR: (R.querySelector('.jpage__foot-r').firstElementChild ?? R.querySelector('.jpage__foot-r')).getBoundingClientRect().y,
    nL: r(L.querySelector('.jpage__foot').firstElementChild), nR: R.querySelector('.jpage__nav') ? r(R.querySelector('.jpage__nav')) : null };
});
console.log('GEO', JSON.stringify(geo));
if (geo) {
  const eq = (a, b) => Math.abs(a - b) <= 0.5;
  check('pages same y/h/w', eq(geo.L.y, geo.R.y) && eq(geo.L.h, geo.R.h) && eq(geo.L.w, geo.R.w));
  check('footer same y/h/w', eq(geo.fL.y, geo.fR.y) && eq(geo.fL.h, geo.fR.h) && Math.abs(geo.fL.w - geo.fR.w) <= 2.5 /* the single spine line is the right page's left border */);
  check('footer border same', geo.bt[0] === geo.bt[1]);
  check('ruled lines identical', geo.bg[0] === geo.bg[1] && geo.bg[2] === geo.bg[3]);
  check('margin lines mirror', eq(geo.mL.x - geo.L.x, (geo.R.x + geo.R.w) - (geo.mR.x + geo.mR.w)) && eq(geo.mL.y, geo.mR.y) && eq(geo.mL.h, geo.mR.h));
  if (geo.nL && geo.nR) check('nav baseline', eq(geo.nL.y, geo.nR.y) && eq(geo.nL.h, geo.nR.h));
  if (geo.nL && geo.nR) check('nav mirrored inset', eq(geo.nL.x - geo.L.x, (geo.R.x + geo.R.w) - (geo.nR.x + geo.nR.w)));
}
// live resize with typing
await page.setViewportSize({ width: 1440, height: 900 }); await page.waitForTimeout(500);
const text = page.locator('[data-testid=dream-text]').first();
await text.click(); await page.keyboard.press('Control+End'); await page.keyboard.type(' ZZTYPED');
console.log('after type', await page.evaluate(() => [document.activeElement?.getAttribute('data-testid'), document.querySelector('[data-testid=dream-text]').innerText.includes('ZZTYPED')]));
const seq = [];
let lost = 0;
for (let w = 1440; w >= 900; w -= 20) { await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(150); const r = await pages(); seq.push([w, r.one ? 1 : 2]); { const a = await page.evaluate(() => document.activeElement?.getAttribute('data-testid')); if (a !== 'dream-text') { lost++; console.log('lost at', w, a); } } }
check('focus kept while shrinking to 900', lost === 0);
await page.keyboard.type('Q'); await page.waitForTimeout(200);
check('typed text still there at 900 (one page)', (await page.locator('[data-testid=dream-text]').first().innerText()).includes('ZZTYPEDQ'));
for (let w = 700; w <= 1440; w += 20) { await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(150); const r = await pages(); seq.push([w, r.one ? 1 : 2]); }
console.log('SEQ', JSON.stringify(seq));
await page.waitForTimeout(500);
check('typed text saved after phone layout round trip', (await page.locator('[data-testid=dream-text]').first().innerText()).includes('ZZTYPEDQ'));
console.log('BAD', bad);
await browser.close();
