// Drag-and-drop card order: assertions + shots. HEADLESS ONLY. Clock mocked (Tue 10 Nov 2026, 09:00).
// Usage: node scripts/shots/drag.mjs [chromium|webkit|both] [base-url]
//  phone 390x844: touch long-press drag (Chromium: real CDP touch events; WebKit: synthetic touch-type pointer events), desktop 1280x800: mouse drag.
//  asserts: quick swipe scrolls and never lifts; tap on a button inside a card works; long-press on a button/face does not lift; a drop reorders;
//  the order survives a reload; Customize > Reset order restores the default; prefers-reduced-motion = no scale; keyboard Alt+Down moves a card.
//  shots (screenshots/drag-*.png): lifted + dropped, phone Sunset and Mono, desktop Sunset.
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

async function open(browser, { phone, theme = 'light', reduced = false, touch = phone }) {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: touch, deviceScaleFactor: 2, reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
  await page.clock.setFixedTime(new Date(2026, 10, 10, 9, 0, 0));
  await page.goto(`${BASE}/${theme === 'light' ? '' : `?theme=${theme}`}#/`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(page); await page.waitForTimeout(150); await pin(page); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(900);
  return { ctx, page };
}
const reload = async (page) => {
  await page.reload({ waitUntil: 'networkidle' });
  if (await page.locator('.keypad__key--ok').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(page); await page.locator('.lock').waitFor({ state: 'detached' }); }
  await page.waitForTimeout(1200);
};
const ids = (page, sel = '.today-grid') => page.evaluate((s) => [...document.querySelectorAll(`${s} > [data-sort-id]`)].filter((e) => e.getBoundingClientRect().height > 0).map((e) => e.dataset.sortId), sel);
// a spot on the card's own padding (top-left corner, inside the padding, no control there)
const grab = async (page, id) => { const b = await page.locator(`[data-sort-id="${id}"]`).first().boundingBox(); return { x: b.x + 6, y: b.y + 6, b }; };
const movable = async (page) => (await ids(page)).filter((i) => i !== 'notes' && i !== 'backup');
const lifted = (page) => page.locator('.sortable-item.is-lifted').count();

// pointer helpers: one API for real touch (CDP), synthetic touch pointers (WebKit) and mouse
function driver(page, kind, cdp) {
  const synth = (type, x, y, pt) => page.evaluate(({ type, x, y, pt }) => {
    const el = document.elementFromPoint(x, y) ?? document.body;
    const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 7, pointerType: pt, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1 };
    (type === 'pointermove' || type === 'pointerup' ? document : el).dispatchEvent(new PointerEvent(type, o));
  }, { type, x, y, pt });
  return {
    async down(x, y) { if (kind === 'touch') await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); else if (kind === 'synth') await synth('pointerdown', x, y, 'touch'); else { await page.mouse.move(x, y); await page.mouse.down(); } },
    async move(x, y) { if (kind === 'touch') await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] }); else if (kind === 'synth') await synth('pointermove', x, y, 'touch'); else await page.mouse.move(x, y); },
    async up(x, y) { if (kind === 'touch') await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else if (kind === 'synth') await synth('pointerup', x, y, 'touch'); else await page.mouse.up(); },
    async drag(from, to, { hold = 600, steps = 14, shot } = {}) {
      await this.down(from.x, from.y); await sleep(hold);
      if (shot) await shot('lift');
      for (let i = 1; i <= steps; i++) { await this.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps); await sleep(30); }
      await sleep(250);
      if (shot) await shot('over');
      await this.up(to.x, to.y); await sleep(450);
    },
  };
}

async function run(name, type) {
  const browser = await type.launch({ headless: true });
  for (const form of ['phone', 'desktop']) {
    const phone = form === 'phone';
    const kind = !phone ? 'mouse' : name === 'chromium' ? 'touch' : 'synth';
    for (const theme of phone ? ['light', 'mono'] : ['light']) {
      const tag = `${name}/${form}/${theme}`;
      const { ctx, page } = await open(browser, { phone, theme });
      const cdp = kind === 'touch' ? await ctx.newCDPSession(page) : null;
      const d = driver(page, kind, cdp);
      const shot = async (n) => { const f = path.join(OUT, `drag-${name}-${form}-${theme}-${n}-${stamp()}.png`); await page.screenshot({ path: f }); console.log('  shot', f); };
      const before = await ids(page);
      check(`${tag}: Today renders sortable cards`, before.length >= 4, before.join(','));
      if (theme === 'light') {
        // tap on a button inside a card still works (a rating face)
        const face = page.locator('.emoji-btn').first(); await face.scrollIntoViewIfNeeded();
        const fb = await face.boundingBox();
        if (kind === 'touch') { await page.touchscreen.tap(fb.x + fb.width / 2, fb.y + fb.height / 2); } else await face.click();
        await page.waitForTimeout(250);
        check(`${tag}: tap on a face button works`, (await page.locator('.emoji-btn[aria-pressed=true]').count()) > 0);
        // long-press on a button does not lift
        const fb2 = await page.locator('.emoji-btn').nth(1).boundingBox();
        await d.down(fb2.x + fb2.width / 2, fb2.y + fb2.height / 2); await sleep(700);
        check(`${tag}: long-press on a button does not lift`, (await lifted(page)) === 0);
        await d.up(fb2.x + fb2.width / 2, fb2.y + fb2.height / 2); await sleep(300);
        await page.evaluate(() => document.querySelector('.shell__main, main')?.scrollTo?.(0, 0)); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200);
      }
      // quick swipe scrolls, never lifts (touch only; a mouse drag selects text instead)
      if (phone) {
        const top0 = await page.evaluate(() => [...document.querySelectorAll('.today-grid > [data-sort-id]')].find((e) => e.getBoundingClientRect().height > 0).getBoundingClientRect().top);
        if (kind === 'touch') { await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: 600, yDistance: -300, speed: 1200 }); }
        else await page.mouse.wheel(0, 300);
        await sleep(500);
        const top1 = await page.evaluate(() => [...document.querySelectorAll('.today-grid > [data-sort-id]')].find((e) => e.getBoundingClientRect().height > 0).getBoundingClientRect().top);
        check(`${tag}: a quick swipe scrolls and does not lift`, top1 < top0 - 50 && (await lifted(page)) === 0, `top ${Math.round(top0)} -> ${Math.round(top1)}`);
        await page.evaluate(() => { document.querySelector('.shell__main')?.scrollTo?.(0, 0); window.scrollTo(0, 0); }); await sleep(300);
      }
      // touch: move > 8 px before 450 ms cancels the lift (a mouse lifts on the move itself)
      if (phone) { const g = await grab(page, (await movable(page))[0]); await d.down(g.x, g.y); await d.move(g.x, g.y + 20); await sleep(650); check(`${tag}: moving before the hold cancels the lift`, (await lifted(page)) === 0); await d.up(g.x, g.y + 20); await sleep(200); }
      // Pills card: tap ticks (black chip), never resizes; all ticked = title changes, card stays
      if (theme === 'light' || phone) {
        const pc = page.locator('[data-testid=pills]');
        if (await pc.count()) {
          await pc.scrollIntoViewIfNeeded();
          const h0 = (await pc.boundingBox()).height; const title0 = await pc.locator('.ui-card__title').textContent();
          await page.screenshot({ path: path.join(OUT, `drag-${name}-${form}-${theme}-pills-none-${stamp()}.png`) });
          const n = await pc.locator('[data-testid=pill]').count();
          for (let i = 0; i < n; i++) { await pc.locator('[data-testid=pill]').nth(i).click(); await sleep(250); }
          const h1 = (await pc.boundingBox()).height; const title1 = await pc.locator('.ui-card__title').textContent();
          check(`${tag}: pills tap ticks all, no resize, title changes`, (await pc.locator('[data-testid=pill-tick]:checked').count()) === n && Math.abs(h0 - h1) < 0.5 && title0 !== title1, `${n} pills, ${h0}->${h1}, "${title0}"->"${title1}"`);
          await page.screenshot({ path: path.join(OUT, `drag-${name}-${form}-${theme}-pills-all-${stamp()}.png`) });
          for (let i = 0; i < n; i++) { await pc.locator('[data-testid=pill]').nth(i).click(); await sleep(200); }
          await page.evaluate(() => { document.querySelector('.shell__main')?.scrollTo?.(0, 0); window.scrollTo(0, 0); }); await sleep(300);
        } else console.log(`SKIP ${tag}: no pills card (no supplements due)`);
      }
      // desktop: drop into the other column
      if (!phone && theme === 'light') {
        const half = await page.evaluate(() => [...document.querySelectorAll('.today-grid > .sortable-item--half')].filter((e) => e.getBoundingClientRect().height > 0).map((e) => ({ id: e.dataset.sortId, x: e.getBoundingClientRect().x })));
        const left = half.find((h) => h.x < 640), right = [...half].reverse().find((h) => h.x > 640);
        if (left && right) {
          const o0 = await ids(page); const gl = await grab(page, left.id); const br = await page.locator(`[data-sort-id="${right.id}"]`).boundingBox();
          const to = { x: br.x + br.width * 0.5, y: br.y + br.height * 0.7 };
          await d.down(gl.x, gl.y); await sleep(600);
          for (let i = 1; i <= 14; i++) { await d.move(gl.x + (to.x - gl.x) * i / 14, gl.y + (to.y - gl.y) * i / 14); await sleep(30); }
          if (process.env.DBG) console.log('DBG mid', (await ids(page)).join(), JSON.stringify(to), JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.today-grid > .sortable-item--half')].map((e) => [e.dataset.sortId, Math.round(e.getBoundingClientRect().x), Math.round(e.getBoundingClientRect().y), Math.round(e.getBoundingClientRect().height)]))));
          for (let i = 0; i < 6; i++) { await d.move(to.x + (i % 2 ? 6 : -6), to.y + (i % 2 ? 6 : -6)); await sleep(60); } // settle: the grid reflows under the pointer
          await sleep(300); await d.up(to.x, to.y); await sleep(450);
          const o1 = await ids(page);
          const nx = (await page.locator(`[data-sort-id="${left.id}"]`).boundingBox()).x;
          check(`${tag}: drop into the other column (${left.id} now at x=${Math.round(nx)})`, nx > 640 && o1.join() !== o0.join(), o1.join(','));
          await shot('cross-column');
          await page.evaluate(() => { location.hash = '#/settings/settings'; }); await sleep(600);
          await page.locator('[data-testid=order-reset-all]').click(); await sleep(300); await page.evaluate(() => { location.hash = '#/'; }); await sleep(900);
        }
      }
      await page.evaluate(() => { for (const e of document.querySelectorAll('*')) if (e.scrollTop) e.scrollTop = 0; window.scrollTo(0, 0); }); await sleep(300);
      // long-press + drag: first card to below the 3rd visible card
      const mv = await movable(page); const src = mv[0], dstId = mv[2];
      const g = await grab(page, src); const t3 = await page.locator(`[data-sort-id="${dstId}"]`).boundingBox();
      const vh = phone ? 844 : 800; await d.drag(g, { x: g.x + 20, y: Math.min(t3.y + t3.height - 8, vh - 110) }, { shot }); // stay out of the auto-scroll edge band
      const after = await ids(page);
      check(`${tag}: drop reorders (${src} moves down)`, after.indexOf(src) > 0 && after.join() !== before.join(), after.join(','));
      await shot('dropped');
      await reload(page);
      const kept = await ids(page);
      check(`${tag}: order survives a reload`, kept.join() === after.join(), kept.join(','));
      if (theme === 'light') {
        // keyboard: Alt+ArrowDown on a focused control inside a card moves that card
        const k0 = await ids(page); const first = k0[0];
        await page.locator(`[data-sort-id="${first}"] button, [data-sort-id="${first}"] a`).first().focus().catch(() => {});
        const hasFocus = await page.evaluate((f) => !!document.activeElement?.closest(`[data-sort-id="${f}"]`), first);
        if (hasFocus) { await page.keyboard.press('Alt+ArrowDown'); await sleep(300); const k1 = await ids(page); check(`${tag}: Alt+Down moves the focused card`, k1.indexOf(first) === 1, k1.join(',')); }
        else console.log(`SKIP ${tag}: first card has no focusable control`);
        const live = await page.locator('[role=status][aria-live=polite]').first().textContent();
        check(`${tag}: change is announced`, !!live, JSON.stringify(live));
        // Customize > Reset order
        await page.evaluate(() => { location.hash = '#/settings/settings'; }); await sleep(600);
        console.log('ORDERCARD', await page.locator('[data-testid=customize-order]').innerText().catch((e) => 'none')); await page.locator('[data-testid=order-reset-all]').click({ timeout: 5000 }); await sleep(300);
        await page.evaluate(() => { location.hash = '#/'; }); await sleep(900);
        const reset = await ids(page);
        check(`${tag}: Reset order restores the default`, reset.join() === before.join(), reset.join(','));
      }
      await ctx.close();
    }
  }
  // reduced motion: lifted card does not scale
  { const phone = true; const { ctx, page } = await open(browser, { phone, reduced: true, touch: name === 'chromium' });
    const d = driver(page, name === 'chromium' ? 'touch' : 'synth', name === 'chromium' ? await ctx.newCDPSession(page) : null);
    const id = (await movable(page))[0]; const g = await grab(page, id);
    await d.down(g.x, g.y); await sleep(700);
    const tr = await page.locator('.sortable-item.is-lifted').first().evaluate((e) => e.style.transform).catch(() => '');
    check(`${name}: reduced motion lifts without scaling`, (await lifted(page)) === 1 && !/scale\(1\.0/.test(tr), tr);
    await d.up(g.x, g.y); await ctx.close(); }
  await browser.close();
}
if (which !== 'webkit') await run('chromium', chromium);
if (which !== 'chromium') await run('webkit', webkit);
console.log(failed ? `FAILED ${failed}` : 'ALL PASS');
process.exit(failed ? 1 : 0);
