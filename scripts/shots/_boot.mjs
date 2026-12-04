// Shared boot for the one-page Settings / sidebar / calendar / pending shots: fresh headless profile, PIN created (246810), setup skipped, optional Sample data, language + theme preset.
const PIN = '246810';
const enter = async (page) => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
export async function boot(browser, { w = 390, h = 844, lang = 'en', theme = 'light', sample = false, hash = '/' , base = 'http://localhost:3000' } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 900 });
  await ctx.addInitScript(([l, th, s]) => { try { if (s && !sessionStorage.getItem('e2e.seeded')) { sessionStorage.setItem('e2e.seeded', '1'); sessionStorage.setItem('wellbee.sample', '1'); } localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l, theme: th }, version: 0 })); } catch { /* */ } }, [lang, theme, sample]);
  const page = await ctx.newPage();
  await page.goto(`${base}/#${hash}`, { waitUntil: 'commit' });
  const create = page.locator('[data-testid=create-pin]');
  if (await create.waitFor({ timeout: 20000 }).then(() => true, () => false)) { await enter(page); await page.waitForTimeout(200); await enter(page); await page.locator('.lock').waitFor({ state: 'detached', timeout: 30000 }); }
  if (sample) await page.locator('[data-testid=sample-banner]').waitFor({ timeout: 90000 });
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.waitForTimeout(1200);
  return { ctx, page };
}
