// Add/Edit sheet shots (routine + calendar item). SHEET=routine|item  TAG=name  Saves screenshots/sheet-<SHEET>-<TAG>-<repeat>-<top|bottom>.png
// Run: SHEET=routine TAG=phone SHOT_VIEWPORT=1 SHOT_SCRIPT=scripts/shots/sheets.mjs node scripts/screenshot.js /calendar/routines tmp --phone
import path from 'node:path';
export default async function (page) {
  const sheet = process.env.SHEET ?? 'routine';
  const tag = process.env.TAG ?? 'x';
  const only = process.env.REPEATS ? process.env.REPEATS.split(',') : ['default'];
  const dlg = page.locator('dialog.sheet[open]');
  if (sheet === 'routine') {
    await page.locator('[data-testid=routine-new]').click();
    await page.locator('[data-testid=routine-name]').fill('Evening wind-down');
    await page.locator('[data-testid=routine-more]').click();
    for (const st of ['Cleanse', 'Retinol serum']) { await page.locator('[data-testid=add-step]').click(); await page.locator('.steps__input').last().fill(st); }
  } else {
    await page.locator('[data-testid=cal-add]').click();
    await page.locator('[data-testid=cal-title]').fill('Evening walk');
    await page.locator('[data-testid=cal-more]').click();
  }
  await page.waitForTimeout(300);
  const out = (r, pos) => path.resolve('screenshots', `sheet-${sheet}-${tag}-${r}-${pos}.png`);
  for (const r of only) {
    if (r !== 'default') await page.locator(`[data-testid=repeat-${r}]`).click();
    await page.waitForTimeout(200);
    await dlg.evaluate((d) => { d.scrollTop = 0; });
    await page.screenshot({ path: out(r, 'top') }); console.log(out(r, 'top'));
    await dlg.evaluate((d) => { d.scrollTop = d.scrollHeight; });
    await page.waitForTimeout(200);
    await page.screenshot({ path: out(r, 'bottom') }); console.log(out(r, 'bottom'));
  }
}
