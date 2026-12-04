// Headless check: water + on Diary today/yesterday lands on the right day; Undo removes it. Used via SHOT_SCRIPT.
const tot = (p) => p.locator('[data-testid=water-total]').first().getAttribute('data-ml');
const shot = (p, n) => p.screenshot({ path: `screenshots/water-diary-${n}.png`, fullPage: false });
export default async function (page) {
  const add = () => page.locator('.icon-btn').first().click();
  console.log('today start:', await tot(page));
  await add(); await page.waitForTimeout(500);
  console.log('today after +:', await tot(page)); await shot(page, '1-today-added');
  await page.locator('.snack__action').click(); await page.waitForTimeout(500);
  console.log('today after undo:', await tot(page)); await shot(page, '2-today-undone');
  await add(); await page.waitForTimeout(500);
  console.log('today re-added:', await tot(page));
  await page.locator('.day-switcher__btn').first().click(); await page.waitForTimeout(500);
  console.log('yesterday start:', await tot(page));
  await add(); await page.waitForTimeout(500);
  console.log('yesterday after +:', await tot(page)); await shot(page, '3-yesterday-added');
  await page.locator('.snack__action').click(); await page.waitForTimeout(500);
  console.log('yesterday after undo:', await tot(page)); await shot(page, '4-yesterday-undone');
  await add(); await page.waitForTimeout(500);
  await page.locator('.day-switcher__btn').nth(1).click(); await page.waitForTimeout(500);
  console.log('back on today (expect 250 only):', await tot(page));
  await page.goto(page.url().replace('nutrition', '')); await page.waitForTimeout(800);
  console.log('Today page water:', await tot(page));
}
