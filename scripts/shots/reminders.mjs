// Reminder UI shots (headless). SCENE=item|itemAllDay|routine|settings  TAG=name  Saves screenshots/remind-<SCENE>-<TAG>.png
// Run: SCENE=item TAG=phone-light SHOT_VIEWPORT=1 SHOT_SCRIPT=scripts/shots/reminders.mjs node scripts/screenshot.js /calendar tmp --phone [--mono]
import path from 'node:path';
export default async function (page) {
  const scene = process.env.SCENE ?? 'item';
  const tag = process.env.TAG ?? 'x';
  // pretend notifications are allowed so the switch turns on (headless Chromium would auto-deny)
  await page.evaluate(() => { Object.defineProperty(Notification, 'permission', { get: () => 'granted', configurable: true }); });
  const dlg = page.locator('dialog.sheet[open]');
  if (scene === 'settings') {
    await page.goto(page.url().replace(/#.*/, '#/settings/settings')); await page.waitForTimeout(600);
    await page.locator('[data-testid=reminders-master]').click(); await page.waitForTimeout(300);
  } else if (scene === 'routine') {
    await page.goto(page.url().replace(/#.*/, '#/calendar/routines')); await page.waitForTimeout(600);
    await page.locator('[data-testid=routine-new]').click();
    await page.locator('[data-testid=routine-name]').fill('Evening wind-down');
    await page.locator('[data-testid=routine-more]').click();
    await page.locator('[data-testid=time-evening]').click();
    await page.locator('[data-testid=remind-switch]').click(); await page.locator('[data-testid=remind-10]').click();
  } else {
    await page.locator('[data-testid=cal-add]').click();
    await page.locator('[data-testid=cal-title]').fill('Evening walk');
    await page.locator('[data-testid=cal-more]').click();
    if (scene === 'item') { await page.locator('[data-testid=time-evening]').click(); await page.locator('[data-testid=remind-switch]').click(); }
  }
  await page.waitForTimeout(400);
  if (scene !== 'settings') await page.locator('[data-testid=remind-switch]').scrollIntoViewIfNeeded();
  const out = path.resolve('screenshots', `remind-${scene}-${tag}.png`);
  await page.screenshot({ path: out }); console.log(out);
}
