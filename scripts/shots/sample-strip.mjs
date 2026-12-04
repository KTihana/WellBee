// The "Sample data · Back to my data" strip: phone 390x844, WebKit, light and mono, on Today, a subpage and Settings; checks the strip is there,
// the page content starts below it (same offset on every page), Back to my data returns to real data. Headless. Usage: node scripts/shots/sample-strip.mjs [baseUrl] [lang]
import { webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
const BASE = process.argv[2] ?? 'http://localhost:3000';
const lang = process.argv[3] ?? 'en';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
await mkdir('screenshots', { recursive: true });
const browser = await webkit.launch({ headless: true });
for (const theme of ['light', 'mono']) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addInitScript((l) => { try { if (!sessionStorage.getItem('e2e.seeded')) { sessionStorage.setItem('e2e.seeded', '1'); sessionStorage.setItem('wellbee.sample', '1'); } localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })); } catch { /* */ } }, lang);
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', (e) => { if (!/ResizeObserver/.test(String(e))) errs.push(String(e)); });
  const tops = {};
  for (const [name, route, wait] of [['today', '', '[data-testid=summary], .today-grid'], ['subpage', 'nutrition/diary', '[data-testid=meals]'], ['settings', 'settings/settings', '[data-testid=sample-card]']]) {
    await page.goto(`${BASE}/?theme=${theme}#/${route}`, { waitUntil: 'load' });
    await page.locator('[data-testid=sample-banner]').waitFor({ timeout: 90000 });
    await page.locator(wait).first().waitFor({ timeout: 30000 }); await page.waitForTimeout(1200);
    const b = await page.locator('[data-testid=sample-banner]').boundingBox();
    ok(b && b.y === 0 && b.height >= 40 && b.width === 390, `${theme}/${name}: strip pinned at the top (${JSON.stringify(b)})`);
    tops[name] = await page.evaluate(() => Math.round(document.querySelector('.shell__main')?.getBoundingClientRect().top ?? -1) + Math.round(parseFloat(getComputedStyle(document.querySelector('.shell__main')).paddingTop)));
    await page.evaluate(() => window.scrollTo(0, 400)); await page.waitForTimeout(300);
    ok((await page.locator('[data-testid=sample-banner]').boundingBox()).y === 0, `${theme}/${name}: strip stays while scrolling`);
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(200);
    await page.screenshot({ path: `screenshots/sample-strip-${name}-${lang}-webkit-phone-${theme}-${stamp}.png` });
    console.log(`screenshots/sample-strip-${name}-${lang}-webkit-phone-${theme}-${stamp}.png`);
  }
  ok(new Set(Object.values(tops)).size === 1, `${theme}: the same content offset on every page ${JSON.stringify(tops)}`);
  await page.locator('[data-testid=sample-exit]').tap();
  await page.waitForLoadState('load'); await page.waitForTimeout(1500);
  ok(await page.locator('[data-testid=sample-banner]').count() === 0, `${theme}: one tap on Back to my data removes the strip`);
  ok(errs.length === 0, `${theme}: no page errors ${errs.join('|')}`);
  await ctx.close();
}
await browser.close();
console.log(fails ? `${fails} FAILED` : 'all ok');
process.exit(fails ? 1 : 0);
