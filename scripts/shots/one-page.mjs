// One Settings page + Backup in one line + Calendar key/More + compact "ready to add" row: checks and shots.
// WebKit headless, phone 390x844 light + mono, EN + HR, desktop 1280x800. Usage: node scripts/shots/one-page.mjs [baseUrl]
import { webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { boot } from './_boot.mjs';
const BASE = process.argv[2] ?? 'http://localhost:3000';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
await mkdir('screenshots', { recursive: true });
const shot = async (page, name, full = true) => { const p = `screenshots/onepage-${name}-${stamp}.png`; await page.screenshot({ path: p, fullPage: full }); console.log(p); };
const browser = await webkit.launch({ headless: true });
const runs = [['ph', 390, 844, 'light', 'en'], ['ph', 390, 844, 'mono', 'en'], ['ph', 390, 844, 'light', 'hr'], ['ph', 390, 844, 'mono', 'hr'], ['dk', 1280, 800, 'light', 'en'], ['dk', 1280, 800, 'light', 'hr']];
for (const [dev, w, h, theme, lang] of runs) {
  const tag = `${dev}-${theme}-${lang}`;
  const errs = [];
  const { ctx, page } = await boot(browser, { w, h, lang, theme, hash: '/', base: BASE });
  page.on('pageerror', (e) => { if (!/ResizeObserver/.test(String(e))) errs.push(String(e)); });
  // Today: the compact pending row, then the sheet
  const card = page.locator('[data-testid=pending-card]');
  if (await card.waitFor({ timeout: 15000 }).then(() => true, () => false)) {
    const b = await card.boundingBox();
    ok(b.height <= 90, `${tag}: pending card is one compact row (${Math.round(b.height)}px)`);
    ok((await page.locator('[data-testid=pending-title]').innerText()).includes('11'), `${tag}: says 11 ready`);
    await shot(page, `today-${tag}`, false);
    await page.locator('[data-testid=pending-review]').click(); await page.waitForTimeout(500);
    ok(await page.locator('[data-testid=pending-row]').count() === 11, `${tag}: Review opens the list (11 rows)`);
    await shot(page, `pending-sheet-${tag}`, false);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  } else ok(false, `${tag}: pending card missing`);
  // Settings
  await page.evaluate(() => { location.hash = '#/settings/settings'; }); await page.waitForTimeout(1200);
  ok(!/\b(common|calendar|routines|settings|backup|pending|customize|sleep|reminders|a11y)\.[a-zA-Z]+/.test(await page.locator('body').innerText()), `${tag}: no raw i18n keys on Settings`);
  ok(await page.locator('[data-testid=settings-prefs] [data-testid^=lang-]').count() === 2, `${tag}: one language control`);
  ok(!/Jezik \/ Language/.test(await page.locator('body').innerText()), `${tag}: no duplicate bilingual language card`);
  ok(await page.locator('.subtabs').count() === 0, `${tag}: no sub-tab row on Settings`);
  ok(await page.locator('[data-testid=settings-prefs] [data-testid^=theme-]').count() === 4, `${tag}: theme next to language`);
  const titles = await page.locator('.ui-card__title').allInnerTexts();
  console.log(`   order: ${titles.join(' | ')}`);
  ok(!/House rules|Kućna pravila/.test(titles.join(' ')), `${tag}: no House rules`);
  const bk = page.locator('#backup');
  ok(await bk.locator('[data-testid=backup-status]').count() === 1 && await bk.locator('.ui-btn').count() <= 2, `${tag}: backup default = status + button (+ More)`);
  ok(await bk.locator('.list-row, .ui-list-row').count() === 0, `${tag}: backup rows are hidden under More`);
  await shot(page, `settings-${tag}`);
  await bk.scrollIntoViewIfNeeded(); await bk.locator('.sheet__more').click(); await page.waitForTimeout(400);
  await bk.screenshot({ path: `screenshots/onepage-backup-more-${tag}-${stamp}.png` }); console.log(`screenshots/onepage-backup-more-${tag}-${stamp}.png`);
  // Calendar
  await page.evaluate(() => { location.hash = '#/calendar?view=month'; }); await page.waitForTimeout(1200);
  const monthBtn = page.locator('[data-testid=view-month]'); if (await monthBtn.count()) await monthBtn.click().catch(() => {});
  await page.waitForTimeout(600);
  ok(!/\b(common|calendar|routines|settings|backup|pending|customize|sleep|reminders|a11y)\.[a-zA-Z]+/.test(await page.locator('body').innerText()), `${tag}: no raw i18n keys on Calendar`);
  ok(await page.locator('[data-testid=cal-key]').count() === 1, `${tag}: calendar key`);
  ok(await page.locator('[data-testid=cal-export]').count() === 0, `${tag}: Export hidden until More`);
  await shot(page, `calendar-${tag}`);
  await page.locator('[data-testid=cal-more]').click(); await page.waitForTimeout(300);
  ok(await page.locator('[data-testid=cal-export]').count() === 1, `${tag}: More shows Export`);
  // Routines list: suggestions say "Add" like every other row
  await page.evaluate(() => { location.hash = '#/calendar/routines'; }); await page.waitForTimeout(1200);
  const sug = page.locator('[data-testid=routine-suggestion] .routine-toggle');
  ok(await sug.count() >= 1 && (await sug.allInnerTexts()).every((x) => /^(Add|Dodaj)$/.test(x.trim())), `${tag}: suggestion rows say Add`);
  await shot(page, `routines-${tag}`, false);
  ok(errs.length === 0, `${tag}: no page errors ${errs.join('|')}`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
