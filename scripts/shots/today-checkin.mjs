// Today Check-in card: height assertions + shots. HEADLESS ONLY. The clock is mocked with Playwright (no ?at needed).
// Usage: node scripts/shots/today-checkin.mjs [chromium|webkit|both] [base-url] [old]
//  default: asserts the Check-in card height is identical (+-0.5px) before/after a mood tap, a stress level, a sleep face and Dreamt? Yes/No; prints page heights
//  (empty morning, all answered); shots: phone 390x844 in Sunset/Lavender/Meadow/Mono (morning empty + answered) and desktop 1280x800.
//  "old" = measure the previous layout only (old test ids), for the before/after numbers.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [which = 'both', BASE = 'http://localhost:3000', mode = 'new'] = process.argv.slice(2);
const OLD = mode === 'old';
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };
const stamp = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);

async function open(browser, { form, theme = 'light', hour, lang = 'en', width = 1280 }) {
  const phone = form === 'phone';
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width, height: width > 1280 ? 1080 : 800 }, hasTouch: phone, deviceScaleFactor: 2, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
  await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
  await page.clock.setFixedTime(new Date(2026, 10, 10, hour, 0, 0));
  const q = theme === 'light' ? '' : `?theme=${theme}`;
  await page.goto(`${BASE}/${q}#/`, { waitUntil: 'networkidle' });
  const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
  await page.evaluate(() => { location.hash = '#/calendar'; }); await page.waitForTimeout(300); await page.evaluate(() => { location.hash = '#/'; });
  await page.waitForTimeout(900);
  return { ctx, page };
}
// content height of the Today stack (the page scrolls inside the shell, so scrollHeight of <html> is only the viewport)
const pageH = async (page) => Math.round((await page.locator('.today-grid').boundingBox()).height);
const box = async (loc) => (await loc.boundingBox());

async function run(name, type) {
  const browser = await type.launch({ headless: true });
  // ---- old layout: heights only
  if (OLD) {
    const { ctx, page } = await open(browser, { form: 'phone', hour: 8 });
    const empty = await pageH(page);
    await page.locator('[data-testid=emoji-good]').click(); await page.waitForTimeout(400);
    await page.locator('[data-testid=emoji-4]').click(); await page.waitForTimeout(300);
    await page.locator('[data-testid=dream-prompt-no]').click(); await page.waitForTimeout(400);
    console.log(`${name} OLD phone stack height: empty morning ${empty}, answered ${await pageH(page)}`);
    await ctx.close(); await browser.close(); return;
  }
  // ---- new: height assertions on phone
  {
    const { ctx, page } = await open(browser, { form: 'phone', hour: 8 });
    const card = page.locator('[data-testid=checkin]');
    const h = async () => (await box(card)).height;
    const empty = await pageH(page), h0 = await h();
    const same = async (label, fn) => { const a = await h(); await fn(); await page.waitForTimeout(500); const b = await h(); check(`${name} card height unchanged: ${label}`, Math.abs(a - b) <= 0.5, `${a} -> ${b}`); };
    await same('mood tap', () => page.locator('[data-testid=checkin-mood] [data-testid=emoji-good]').click());
    await same('mood change', () => page.locator('[data-testid=checkin-mood] [data-testid=emoji-rough]').click());
    await same('stress level 4', async () => {
      await page.locator('[data-testid=stress-4]').click(); await page.waitForTimeout(300);
    });
    check(`${name} breathe offer shown in the Stress row`, await page.locator('[data-testid=mood-breathe-start]').isVisible());
    await same('sleep face', () => page.locator('[data-testid=checkin-sleep] [data-testid=emoji-4]').click());
    await same('sleep face change', () => page.locator('[data-testid=checkin-sleep] [data-testid=emoji-2]').click());
    await same('dream No', () => page.locator('[data-testid=dream-prompt-no]').click());
    await same('dream No again (undo)', () => page.locator('[data-testid=dream-prompt-no]').click());
    await same('dream No (final)', () => page.locator('[data-testid=dream-prompt-no]').click());
    check(`${name} a selected face is filled with a mood colour (differs from unselected)`, await page.locator('[data-testid=checkin-mood] .emoji-btn[aria-pressed=true]').evaluate((e) => getComputedStyle(e).backgroundColor !== getComputedStyle(e.parentElement.querySelector('[aria-pressed=false]')).backgroundColor)); // (the mocked clock gives equal createdAt, so which face is 'latest' is not asserted)
    console.log(`${name} NEW phone stack height: empty morning ${empty}, answered ${await pageH(page)}; card ${h0}px`);
    const top = async (id) => (await box(page.locator(`[data-testid=${id}]`)))?.y;
    check(`${name} order at 08:00: check-in above plan`, (await top('checkin')) < (await page.locator('.plan').boundingBox()).y);
    await ctx.close();
    const a = await open(browser, { form: 'phone', hour: 15 });
    check(`${name} order at 15:00: plan above check-in`, (await a.page.locator('.plan').boundingBox()).y < (await a.page.locator('[data-testid=checkin]').boundingBox()).y);
    await a.ctx.close();
  }
  // ---- shots
  for (const theme of ['light', 'lavender', 'meadow', 'mono']) {
    for (const stage of ['empty', 'answered', 'rough']) {
      const { ctx, page } = await open(browser, { form: 'phone', theme, hour: 8 });
      if (stage !== 'empty') {
        const [mk, sk] = stage === 'rough' ? ['rough', '1'] : ['good', '4'];
        await page.locator(`[data-testid=checkin-mood] [data-testid=emoji-${mk}]`).click(); await page.waitForTimeout(300);
        await page.locator(`[data-testid=checkin-sleep] [data-testid=emoji-${sk}]`).click(); await page.waitForTimeout(300);
        await page.locator('[data-testid=dream-prompt-no]').click(); await page.waitForTimeout(600);
      }
      const f = path.join(OUT, `today-checkin-${name}-phone-${theme}-${stage}-${stamp()}.png`);
      await page.screenshot({ path: f, fullPage: true }); console.log(f);
      if (stage === 'rough') { // the Sleep page with the same Awful night
        await page.evaluate(() => { location.hash = '#/sleep'; }); await page.waitForTimeout(900);
        const g = path.join(OUT, `sleep-rough-${name}-phone-${theme}-${stamp()}.png`);
        await page.screenshot({ path: g }); console.log(g);
      }
      await ctx.close();
    }
  }
  for (const width of [1280, 1920]) for (const [hour, tag] of [[8, 'morning'], [15, 'afternoon']]) {
    const { ctx, page } = await open(browser, { form: 'desktop', hour, width });
    if (tag === 'morning') {
      await page.locator('[data-testid=checkin-mood] [data-testid=emoji-okay]').click(); await page.waitForTimeout(300);
      // every face row is five equal tiles across the content width (e201724), so the check is equal tiles per row, not a width cap
      const rows = await page.locator('.emoji-row').evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('.emoji-btn')].map((e) => e.getBoundingClientRect().width)));
      check(`${name} ${width}px: face tiles equal within each row`, rows.length >= 3 && rows.every((r) => Math.max(...r) - Math.min(...r) <= 1), JSON.stringify(rows.map((r) => Math.round(r[0]))));
    }
    const f = path.join(OUT, `today-checkin-${name}-desktop${width}-${tag}-${stamp()}.png`);
    await page.screenshot({ path: f, fullPage: true }); console.log(f);
    if (tag === 'morning') {
      await page.evaluate(() => { location.hash = '#/sleep'; }); await page.waitForTimeout(900);
      const g = path.join(OUT, `sleep-${name}-desktop${width}-${stamp()}.png`);
      await page.screenshot({ path: g, fullPage: true }); console.log(g);
      const rows2 = await page.locator('.emoji-row').evaluateAll((rs) => rs.map((r) => [...r.querySelectorAll('.emoji-btn')].map((e) => e.getBoundingClientRect().width)));
      check(`${name} ${width}px Sleep page: face tiles equal within each row`, rows2.length >= 1 && rows2.every((r) => Math.max(...r) - Math.min(...r) <= 1), JSON.stringify(rows2.map((r) => Math.round(r[0]))));
    }
    await ctx.close();
  }
  await browser.close();
}
if (which !== 'webkit') await run('chromium', chromium);
if (which !== 'chromium') await run('webkit', webkit);
process.exit(failed ? 1 : 0);
