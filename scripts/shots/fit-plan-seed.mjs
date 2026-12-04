// Seeds a Fitness plan through the Plan tab itself (Plan a workout, Move), with the clock on Mon 9 Nov 2026, then the caller reopens at Fri 13 Nov.
//   Mon every week A | Tue (this day) C, moved to Wed | Wed every week B (so Wed holds B and C) | Fri every week A | Sat nothing | Sun nothing.
// Usage (inside a script): const page = await openPlan(ctx, BASE, '2026-11-09T10:00:00'); await seedPlan(page);
export async function openPlan(ctx, base, time, theme = 'light', onError) {
  const page = await ctx.newPage();
  if (onError) page.on('pageerror', (e) => { if (!/ResizeObserver/.test(String(e))) onError(e.message); });
  await page.clock.install({ time: new Date(time) });
  const enter = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(`${base}/?theme=${theme}#/`, { waitUntil: 'load' });
  await page.waitForTimeout(800);
  if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  else if (await page.locator('[data-testid=unlock]').isVisible().catch(() => false)) await enter();
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.evaluate(() => { location.hash = '/fitness/plan'; });
  await page.locator('[data-testid=fit-strip]').waitFor({ timeout: 60000 });
  await page.waitForTimeout(1500);
  return page;
}
/** A fresh profile already plans its ready routines (Mon, Wed, Thu, Sat). On Mon 9 Nov add Fri (every week) and move Saturday's walk onto Thursday, so Thu holds two and Tue / Sat / Sun are rest. */
export async function seedPlan(page) {
  const cell = (d) => page.locator(`[data-testid=fit-cell][data-day="${d}"]`);
  await cell('2026-11-13').click(); await page.waitForTimeout(300);
  await page.locator('[data-testid=fit-plan-add]').click(); await page.waitForTimeout(500);
  await page.locator('[data-testid=fit-scope-every]').click();
  await page.locator('[data-testid=fit-plan-pick]').nth(0).click(); await page.waitForTimeout(1200);
  await cell('2026-11-14').click(); await page.waitForTimeout(300);
  await page.locator('[data-testid=fit-entry-move]').first().click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=fit-move-to]:not([disabled])').filter({ hasText: /\b12\b/ }).first().click(); await page.waitForTimeout(1200);
}
