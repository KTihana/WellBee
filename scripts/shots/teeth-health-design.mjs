// Teeth > Gums/Plan and Health > Check-ups/Review/My history after the design pass, in sample mode (WebKit by default, headless only).
// Seeds gum chips so "Gums lately" shows. Phone light + mono (EN, HR) and desktop. Saves screenshots/thd-<route>-<lang>-<engine>-<form>-<theme>-<stamp>.png
// Usage: node scripts/shots/teeth-health-design.mjs [webkit|chromium] [baseUrl]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
const [eng = 'webkit', BASE = 'http://localhost:3000'] = process.argv.slice(2);
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
await mkdir('screenshots', { recursive: true });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const ROUTES = [['gums', 'teeth/gums'], ['plan', 'teeth/plan'], ['checkups', 'health/checkups'], ['review', 'health/review'], ['history', 'health/history']];
for (const [form, vp] of [['phone', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]]) for (const theme of form === 'phone' ? ['light', 'mono'] : ['light']) for (const lang of form === 'phone' ? ['en', 'hr'] : ['en']) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: form === 'phone' });
  await ctx.addInitScript((l) => { try { if (!sessionStorage.getItem('e2e.seeded')) { sessionStorage.setItem('e2e.seeded', '1'); sessionStorage.setItem('wellbee.sample', '1'); } localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })); } catch { /* */ } }, lang);
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => { if (!/ResizeObserver/.test(String(e))) errs.push(String(e)); });
  let seeded = false;
  for (const [name, route] of ROUTES) {
    await page.goto(`${BASE}/?theme=${theme}#/${route}`, { waitUntil: 'load' });
    await page.locator('[data-testid=sample-banner]').waitFor({ timeout: 90000 }); await page.waitForTimeout(1800);
    if (!seeded) { // two swollen days and one tender day in the last two weeks; a vaccination with a full date
      await page.evaluate(async () => {
        const { repos } = await import('/src/lib/db/repos.ts'); const { setGum } = await import('/src/features/teeth/actions.ts');
        const day = (n) => { const d = new Date(Date.now() - n * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
        await setGum(day(1), ['swollen']); await setGum(day(4), ['swollen', 'tender']);
        await repos.medicalHistory.put({ kind: 'vaccine', name: 'Tetanus', when: '2024-04-12' }).catch(() => {});
      });
      seeded = true; await page.goto(`${BASE}/?theme=${theme}#/${route === 'teeth/gums' ? 'teeth/plan' : route}`); await page.goto(`${BASE}/?theme=${theme}#/${route}`); await page.waitForTimeout(1500);
    }
    const f = `screenshots/thd-${name}-${lang}-${eng}-${form}-${theme}-${stamp}.png`; await page.screenshot({ path: f, fullPage: true }); console.log(f);
    const txt = await page.locator('main, body').first().innerText();
    if (lang === 'en' && form === 'phone' && theme === 'light') {
      if (name === 'gums') { ok(!/Bars show/.test(txt), 'no bar hint line'); ok(/last 2 weeks/.test(txt), 'window in right label'); ok(/Gums lately/.test(txt) && /Swollen/.test(txt), 'gums lately shows the ticks'); ok(await page.locator('[data-testid=checkup-done]').count() === 1, 'dentist uses the check-up card'); ok(await page.locator('.teeth-bars__x').count() >= 6, 'dates under bars'); }
      if (name === 'plan') ok(!/Brushed twice/.test(txt), 'plan lines name only what differs');
      if (name === 'checkups') { ok(!/Suggested: /.test(txt), 'no Suggested: date repeat'); const y = async (s) => (await page.locator(s).first().boundingBox())?.y ?? 0; ok(Math.abs(await y('[data-testid=checkup-done]') - await y('[data-testid=checkup-atc] .atc__btn')) < 4, 'Done today + Add to calendar on one row'); const h = (await page.locator('[data-testid=checkup-card]').first().boundingBox())?.height ?? 0; ok(h < 175, `check-up card ${Math.round(h)}px`); }
      if (name === 'history') ok(!/\d{4}-\d{2}-\d{2}/.test(txt), 'no ISO dates in My history');
      if (name === 'review') ok(!/has run low/.test(txt), 'iron wording');
    }
  }
  ok(errs.length === 0, `${form}/${theme}/${lang}: no page errors ${errs.join('|')}`);
  await ctx.close();
}
await browser.close(); console.log(fails ? `${fails} FAILED` : 'all ok'); process.exit(fails ? 1 : 0);
