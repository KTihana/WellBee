// Add food in pieces mode. PIECES_ACT = grams | plus (extra click after the portion step opens). Wraps food.mjs (FOOD_SHOT=portion FOOD_Q=...). Headless only.
import food from './food.mjs';
export default async function (page) {
  await food(page);
  const act = process.env.PIECES_ACT;
  if (act === 'grams') await page.locator('[data-testid=unit-g]').click();
  if (act === 'plus') { await page.locator('[data-testid=pieces-plus]').click(); await page.locator('[data-testid=pieces-plus]').click(); }
  if (act === 'add2') { await page.locator('[data-testid=pieces-plus]').click(); await page.locator('[data-testid=portion-add]').click(); await page.waitForTimeout(800); await page.evaluate(() => { const el = document.querySelector('[data-testid=meals]'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 60); }); }
  if (act === 'edit') { await page.locator('[data-testid=pieces-plus]').click(); await page.locator('[data-testid=portion-add]').click(); await page.waitForTimeout(800); await page.locator('[data-testid=diary-item]', { hasText: 'Ferrero' }).first().click(); }
  await page.waitForTimeout(300);
}
