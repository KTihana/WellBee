// Nutrition "food-fit" pass shots (headless WebKit, own profile, Sample data): diary summary (rate row, why, nutrients), Add food no-match + own food, Just calories prefill,
// Inventory (the one shopping list), Supplements, Recipes, Gut. Usage: node scripts/shots/food-fit.mjs [lang=en] [theme=light] [w=390] [h=844] [only]
import { webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { boot } from './_boot.mjs';

const [lang = 'en', theme = 'light', w = '390', h = '844', only = ''] = process.argv.slice(2);
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
const kind = Number(w) >= 900 ? 'desktop' : 'phone';
await mkdir('screenshots', { recursive: true });
const browser = await webkit.launch({ headless: true });
const { page } = await boot(browser, { w: Number(w), h: Number(h), lang, theme, sample: true, hash: '/nutrition' });
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
const shot = async (name, loc) => { await page.waitForTimeout(350); const path = `screenshots/ff-${name}-webkit-${kind}-${theme}-${lang}-${stamp}.png`; if (loc) await loc.screenshot({ path }); else await page.screenshot({ path, fullPage: true }); console.log(path); };
const want = (n) => !only || only.split(',').includes(n);
const go = async (hash) => { await page.evaluate((x) => { location.hash = x; }, hash); await page.waitForTimeout(1500); };

await page.evaluate(async () => { const u = performance.getEntriesByType('resource').map((r) => r.name).find((n) => n.includes('/profileStore.ts')) ?? '/src/features/setup/profileStore.ts'; const m = await import(/* @vite-ignore */ u); await m.useProfile.getState().save({ goals: ['fatLoss', 'skin', 'energy'] }); });
await page.waitForTimeout(800);
if (want('diary')) {
  await go('/nutrition'); await shot('diary');
  await page.locator('[data-testid=why-toggle]').first().click(); await page.waitForTimeout(300);
  await page.locator('[data-testid=nutrients-toggle]').first().click(); await page.waitForTimeout(400);
  await shot('summary', page.locator('[data-testid=summary]').first());
}
if (want('add')) {
  await go('/nutrition');
  await page.locator('[data-testid=add-food-btn]').first().click(); await page.waitForTimeout(500);
  const q = page.locator('[data-testid=food-search]');
  await q.fill('oat'); await page.waitForTimeout(900); await shot('search-oat');
  await q.fill('zzqxv'); await page.waitForTimeout(900); await shot('nomatch');
  await page.locator('[data-testid=add-own]').click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=own-kcal]').fill('320'); await page.locator('[data-testid=own-more]').click(); await page.locator('[data-testid=own-protein]').fill('18'); await page.waitForTimeout(200); await shot('own');
  await page.locator('[data-testid=own-add]').click(); await page.waitForTimeout(900); await shot('own-logged');
  await page.locator('[data-testid=add-food-btn]').first().click(); await page.waitForTimeout(500);
  await page.locator('[data-testid=food-search]').fill('zzqxv'); await page.waitForTimeout(900); await shot('own-found');
  await page.locator('[data-testid=just-calories]').click(); await page.waitForTimeout(400); await shot('quick-prefill');
}
if (want('pages')) {
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  for (const [n, hsh] of [['inventory', '/nutrition/inventory'], ['supplements', '/nutrition/supplements'], ['recipes', '/nutrition/recipes'], ['gut', '/health/gut']]) { await go(hsh); await shot(n); }
}
console.log(errors.length ? `PAGE ERRORS: ${errors.join(' | ')}` : 'no page errors');
await browser.close();
