// Teeth screenshots with 6 months of sample ticks (seedTeeth) in the real database of a throwaway browser profile. Phone light + mono, desktop; Chromium + WebKit.
// Usage: node scripts/shots/teeth.mjs [baseUrl]. Saves screenshots/teeth-seed-<tab>-<size>-<theme>-<engine>.png
import { chromium, webkit } from 'playwright';
const BASE = process.argv[2] ?? 'http://localhost:3000', PIN = '246810';
for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  for (const [size, vp, theme] of [['phone', { width: 390, height: 844 }, ''], ['phone', { width: 390, height: 844 }, 'mono'], ['desk', { width: 1280, height: 800 }, '']]) {
    const page = await (await browser.newContext({ viewport: vp, hasTouch: size === 'phone' })).newPage();
    const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    await page.goto(`${BASE}/${theme ? `?theme=${theme}` : ''}#/`, { waitUntil: 'networkidle' });
    if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
    await page.evaluate(async () => {
      const { repos } = await import('/src/lib/db/repos.ts'); const { seedTeeth } = await import('/src/lib/sample/seedTeeth.ts'); const { rng } = await import('/src/lib/sample/seed.ts');
      const d = new Date(); const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      await seedTeeth(rng(7), repos, { today });
    });
    for (const tab of ['today', 'plan', 'products', 'gums']) {
      await page.goto(`${BASE}/${theme ? `?theme=${theme}` : ''}#/teeth/${tab}`); await page.waitForTimeout(1500);
      await page.screenshot({ path: `screenshots/teeth-seed-${tab}-${size}-${theme || 'light'}-${name}.png`, fullPage: true });
    }
    // a due brush: the nudge on Today, and the product view with its replacement history
    await page.evaluate(async () => {
      const { repos } = await import('/src/lib/db/repos.ts');
      const d = new Date(Date.now() - 100 * 864e5); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      for (const p of await repos.teethShelf.all()) if (p.type === 'brush') await repos.teethShelf.put({ ...p, openedOn: day });
    });
    await page.goto(`${BASE}/${theme ? `?theme=${theme}` : ''}#/teeth/today`); await page.waitForTimeout(1500);
    await page.screenshot({ path: `screenshots/teeth-seed-nudge-${size}-${theme || 'light'}-${name}.png`, fullPage: true });
    await page.goto(`${BASE}/${theme ? `?theme=${theme}` : ''}#/teeth/products`); await page.waitForTimeout(1500);
    await page.screenshot({ path: `screenshots/teeth-seed-products2-${size}-${theme || 'light'}-${name}.png`, fullPage: true });
    await page.locator('[data-testid=teeth-product][data-type=brush] [data-testid=teeth-product-edit]').first().click(); await page.waitForTimeout(600);
    await page.screenshot({ path: `screenshots/teeth-seed-view-${size}-${theme || 'light'}-${name}.png` });
    await page.locator('[data-testid=teeth-new-today]').click(); await page.waitForTimeout(800);
    await page.screenshot({ path: `screenshots/teeth-seed-after-${size}-${theme || 'light'}-${name}.png` });
    await page.close();
  }
  await browser.close();
}
