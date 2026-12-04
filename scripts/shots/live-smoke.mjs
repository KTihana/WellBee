// Smoke test of live mode interactions (headless): swap, add exercise/set, leave confirm + resume, finish. Throws on failure.
export default async function (page) {
  const go = async (h) => { await page.goto(page.url().replace(/#.*/, '#' + h)); await page.waitForTimeout(600); };
  await go('/calendar/routines');
  await page.locator('[data-testid=routine-new]').click();
  await page.locator('[data-testid=routine-name]').fill('Push');
  await page.locator('[data-testid=routine-more]').click();
  await page.locator('[data-testid=rkind-workout]').click();
  await page.locator('[data-testid=add-step]').click(); await page.locator('.steps__input').last().fill('Bench press');
  await page.locator('[data-testid=routine-save]').click(); await page.waitForTimeout(500);
  await go('/');
  await page.locator('[data-testid=live-start-icon]').first().click(); await page.waitForTimeout(500);
  const ok = (c, m) => { if (!c) throw new Error('FAIL ' + m); console.log('ok', m); };
  ok((await page.locator('[data-testid=live-set]').count()) === 3, 'default 3 sets');
  await page.locator('[data-testid=live-swap]').click();
  await page.locator('[data-testid=live-swap-input]').fill('Push-up');
  await page.locator('[data-testid=live-swap-routine]').click(); await page.waitForTimeout(500);
  ok((await page.locator('[data-testid=live-ex-name]').textContent()) === 'Push-up', 'swap renames');
  await page.locator('[data-testid=live-add-set]').click();
  ok((await page.locator('[data-testid=live-set]').count()) === 4, 'add set');
  await page.locator('[data-testid=live-add-ex]').click(); await page.locator('[data-testid=live-name-input]').fill('Dips'); await page.locator('[data-testid=live-name-ok]').click();
  ok((await page.locator('[data-testid=live-ex-name]').textContent()) === 'Dips', 'add exercise opens it');
  await page.locator('[data-testid=live-kg]').first().fill('12.5');
  await page.locator('[data-testid=live-tick]').first().click();
  ok(await page.locator('[data-testid=rest-bar]').isVisible(), 'rest bar after tick');
  await page.locator('[data-testid=rest-skip]').click();
  ok(!(await page.locator('[data-testid=rest-bar]').count()), 'rest skipped');
  await page.locator('[data-testid=live-close]').click(); await page.waitForTimeout(300);
  ok(await page.locator('[data-testid=live-leave]').isVisible(), 'leave confirm');
  await page.locator('[data-testid=live-leave]').click(); await page.waitForTimeout(600);
  ok(!page.url().includes('/live/'), 'left');
  ok((await page.locator('[data-testid=live-start-icon]').getAttribute('aria-label')) === 'Continue', 'resume label');
  await page.locator('[data-testid=live-start-icon]').first().click(); await page.waitForTimeout(500);
  await page.locator('[data-testid=live-ex-row]').first().click();
  ok((await page.locator('[data-testid=live-kg]').first().inputValue()) === '12.5', 'progress kept');
  await page.locator('[data-testid=live-finish]').click(); await page.waitForTimeout(500);
  ok(await page.locator('[data-testid=live-summary]').isVisible(), 'summary');
  await page.locator('[data-testid=live-done]').click(); await page.waitForTimeout(600);
  ok((await page.locator('[data-testid=plan-progress]').textContent()).startsWith('1 of 1'), 'occurrence done on Today');
  // routine title was updated by "also in routine"
  await go('/calendar/routines'); await page.locator('.routine-row__main').first().click(); await page.locator('[data-testid=routine-more]').click();
  ok((await page.locator('.steps__input').first().inputValue()) === 'Push-up', 'routine step updated');
}
