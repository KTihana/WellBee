// E2E: Enter in the search field. HEADLESS ONLY. Usage: node scripts/e2e-search-enter.mjs
// Empty field + nothing highlighted: Enter does nothing. After an arrow key: Enter runs the highlighted item. Typed text: Enter runs the top result.
import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const fail = [];
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) fail.push(name); };
const waterCount = () => page.evaluate(async () => {
  const { logService } = await import('/src/lib/log/index.ts');
  const { dayKey } = await import('/src/features/water/water.ts');
  return (await logService('waterLog').list(dayKey())).length;
});
const openSearch = async () => {
  await page.locator('button.search-btn').first().click();
  await page.locator('dialog.search[open]').waitFor();
  await page.waitForTimeout(300);
};
const closeSearch = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(300); };

await page.goto('http://localhost:3000/#/', { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
else if (await page.locator('[data-testid=unlock]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);

// 1. Empty field, nothing highlighted: Enter does nothing.
let before = await waterCount();
await openSearch();
await page.locator('input.search__input').press('Enter');
await page.waitForTimeout(400);
check('empty field: Enter keeps the search open', await page.locator('dialog.search[open]').count() === 1);
check('empty field: Enter does not log water', (await waterCount()) === before);

// 2. Arrow down then up highlights Log water; Enter runs it.
await page.locator('input.search__input').press('ArrowDown');
await page.locator('input.search__input').press('ArrowUp');
await page.waitForTimeout(200);
await page.locator('input.search__input').press('Enter');
await page.waitForTimeout(800);
check('after arrow keys: Enter runs the highlighted chip (water +1)', (await waterCount()) === before + 1);

// 3. Typed text: Enter runs the top result.
before = await waterCount();
await openSearch();
await page.locator('input.search__input').fill('log wa');
await page.waitForTimeout(300);
await page.locator('input.search__input').press('Enter');
await page.waitForTimeout(800);
check('typed text: Enter runs the top result (water +1)', (await waterCount()) === before + 1);
await closeSearch();

await browser.close();
if (fail.length) { console.log('FAILED:', fail.join('; ')); process.exit(1); }
console.log('ALL PASS');
