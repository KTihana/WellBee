// Fitness > Plan (week strip + day card): phone 390x844 light + mono, EN + HR, desktop 1280x800, with sample data and with an empty profile. Headless WebKit (own profile).
// Usage: node scripts/shots/fit-plan-week.mjs [baseUrl]   -> screenshots/fitplan-<data>-<lang>-<form>-<theme>-<stamp>.png
import { webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { openPlan, seedPlan } from './fit-plan-seed.mjs';
const BASE = process.argv[2] ?? 'http://localhost:3000';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
await mkdir('screenshots', { recursive: true });
const browser = await webkit.launch({ headless: true });
for (const data of ['sample', 'empty']) for (const lang of ['en', 'hr']) for (const [form, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]]) for (const theme of form === 'phone' ? ['light', 'mono'] : ['light']) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: form === 'phone' });
  await ctx.addInitScript(([l, d]) => { try { if (d === 'sample' && !sessionStorage.getItem('e2e.seeded')) { sessionStorage.setItem('e2e.seeded', '1'); sessionStorage.setItem('wellbee.sample', '1'); } localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })); } catch { /* */ } }, [lang, data]);
  const errs = [];
  // data: 'sample' = the sample plan (Mon, Wed, Thu, Sat) seeded on Mon 9 Nov, plus Fri; Sat's walk moved onto Thu; shot on Fri 13 Nov ; 'empty' = a fresh profile, nothing planned
  // the sample data lives only in this tab: seed it on Mon 9 Nov, then move the clock to Fri 13 Nov and reopen the tab
  const page = await openPlan(ctx, BASE, data === 'sample' ? '2026-11-09T10:00:00' : '2026-11-13T10:00:00', theme);
  if (data === 'sample') {
    await seedPlan(page);
    await page.clock.setSystemTime(new Date('2026-11-13T10:00:00'));
    await page.evaluate(() => { location.hash = '/fitness/today'; }); await page.waitForTimeout(800);
    await page.evaluate(() => { location.hash = '/fitness/plan'; }); await page.waitForTimeout(1500);
  }
  page.on('pageerror', (e) => { if (!/ResizeObserver/.test(String(e))) errs.push(String(e)); });
  const shot = async (tag) => { await page.addStyleTag({ content: '.toast-host{display:none!important}' }); const file = `screenshots/fitplan-${data}-${lang}-${form}-${theme}-${tag}-${stamp}.png`; await page.screenshot({ path: file, fullPage: form === 'desktop' }); console.log(file, errs.length ? `ERRORS ${errs.join(' | ')}` : ''); };
  await shot('today');
  if (data === 'sample') {
    const cell = (d) => page.locator(`[data-testid=fit-cell][data-day="${d}"]`);
    // Mon (past): tick every exercise; Wed (walk) is skipped; Thu (past) holds two, both still to do
    await cell('2026-11-09').click(); await page.waitForTimeout(400);
    const ticks = page.locator('[data-testid=fit-ex-tick]');
    for (let i = await ticks.count(); i > 0; i--) { await ticks.nth(i - 1).click({ force: true }); await page.waitForTimeout(500); }
    await page.waitForTimeout(500); await shot('past');
    await cell('2026-11-11').click(); await page.waitForTimeout(400);
    await page.locator('[data-testid=fit-entry-skip]').first().click(); await page.waitForTimeout(1000); await shot('skipped');
    await cell('2026-11-14').click(); await page.waitForTimeout(500); await shot('rest');
    await cell('2026-11-12').click(); await page.waitForTimeout(500); await shot('two');
  }
  await ctx.close();
}
await browser.close();
