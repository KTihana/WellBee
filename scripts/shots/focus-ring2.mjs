// Tap check on Review (Segmented), Nutrition (pill tab, search input), Skin products (input). WebKit phone, light+mono. HEADLESS.
import { webkit } from 'playwright';
const PIN = '246810';
for (const theme of ['light', 'mono']) {
  const b = await webkit.launch({ headless: true });
  const page = await (await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 2 })).newPage();
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 4000 }).then(() => true, () => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  for (const [name, hash, sel] of [['review-seg', '#/health/review', '.seg__btn:not(.seg__btn--on)'], ['nutrition-pill', '#/nutrition/diary', '.ui-chip:not(.ui-chip--active)'], ['addfood-input', '#/nutrition/diary', 'input'], ['skin-input', '#/skincare/products', 'input']]) {
    await page.evaluate((x) => { location.hash = x; }, hash); await page.waitForTimeout(1200);
    if (name === 'addfood-input') { await page.locator('.ui-btn--block', { hasText: /add food/i }).first().click().catch(() => {}); await page.waitForTimeout(800); }
    if (name === 'skin-input') await page.waitForTimeout(1500);
    const all = page.locator(sel); let t = null;
    for (let i = 0; i < await all.count(); i++) if (await all.nth(i).isVisible()) { t = all.nth(i); break; }
    if (!t) { console.log(theme, name, 'none'); continue; }
    const bx = await t.boundingBox(); await t.tap(); await page.waitForTimeout(300);
    const o = await page.evaluate(() => { const e = document.activeElement, s = getComputedStyle(e); return `${e.tagName}.${e.className} outline=${s.outlineStyle} ${s.outlineColor} kbd=${document.documentElement.classList.contains('kbd')}`; });
    const f = `/Volumes/KINGSTON/Projects/Tihana/WellBee/screenshots/focus2-${theme}-${name}.png`;
    await page.screenshot({ path: f, clip: { x: 0, y: 0, width: 390, height: 844 } });
    console.log(theme, name, o, f);
  }
  await b.close();
}
