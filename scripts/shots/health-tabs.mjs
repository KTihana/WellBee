// Health > Review / Check-ups / Labs and Peptides > Today in sample mode (WebKit, headless only). Phone light+mono (EN, HR) and desktop; lab detail sheet.
// Usage: node scripts/shots/health-tabs.mjs [baseUrl]
import { webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
const BASE = process.argv[2] ?? 'http://localhost:3000';
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
await mkdir('screenshots', { recursive: true });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const browser = await webkit.launch({ headless: true });
const ROUTES = [['peptides', 'peptides/today'], ['review', 'health/review'], ['checkups', 'health/checkups'], ['labs', 'health/labs']];
for (const [form, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]]) for (const theme of form === 'phone' ? ['light', 'mono'] : ['light']) for (const lang of form === 'phone' ? ['en', 'hr'] : ['en']) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: form === 'phone' });
  await ctx.addInitScript((l) => { try { if (!sessionStorage.getItem('e2e.seeded')) { sessionStorage.setItem('e2e.seeded', '1'); sessionStorage.setItem('wellbee.sample', '1'); } localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })); } catch { /* */ } }, lang);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => { if (!/ResizeObserver/.test(String(e))) errs.push(String(e)); });
  for (const [name, route] of ROUTES) {
    await page.goto(`${BASE}/?theme=${theme}#/${route}`, { waitUntil: 'load' });
    await page.locator('[data-testid=sample-banner]').waitFor({ timeout: 90000 }); await page.waitForTimeout(1800);
    const f = `screenshots/ht-${name}-${lang}-webkit-${form}-${theme}-${stamp}.png`; await page.screenshot({ path: f, fullPage: true }); console.log(f);
    const n = async (id) => page.locator(`[data-testid=${id}]`).count();
    if (name === 'peptides' && lang === 'en') { ok(await n('pept-bought') === 1, 'Bought more shown'); ok(await page.locator('[data-testid=pept-log].ui-btn--primary').count() === 0, 'Log dose not primary'); ok(await page.getByText(/fridge/i).count() === 0, 'no fridge line when the vial is empty'); }
    if (name === 'review' && lang === 'en') { ok(await n('review-pdf') === 0 && await n('report-card') === 1, 'one PDF action'); ok(await n('care-sunday') === 0, 'one weekly summary'); ok(!/\/5/.test(await page.locator('[data-testid=review-rows]').innerText()), 'sleep as a word'); }
    if (name === 'checkups' && lang === 'en') { const y = async (s) => (await page.locator(s).first().boundingBox())?.y ?? 1e9; ok(await y('[data-testid=checkup-card]') < await y('[data-testid=reading-add-card], [data-testid=lab-spark], .labs__card'), 'visits above vitals'); }
    if (name === 'labs') {
      ok(await n('lab-row') > 0 && await n('lab-card') === 0, `compact rows ${await n('lab-row')}`);
      if (lang === 'en') { ok(await page.locator('[data-test=glucose]').count() === 0, 'fasting glucose not duplicated'); }
      await page.locator('[data-testid=lab-row]').first().click(); await page.waitForTimeout(600);
      ok(await n('lab-detail') === 1, 'detail sheet opens');
      const g = `screenshots/ht-labs-detail-${lang}-webkit-${form}-${theme}-${stamp}.png`; await page.screenshot({ path: g }); console.log(g);
    }
  }
  ok(errs.length === 0, `${form}/${theme}/${lang}: no page errors ${errs.join('|')}`);
  await ctx.close();
}
await browser.close(); console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
