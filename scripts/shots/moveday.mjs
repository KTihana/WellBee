// Per-day changes on a repeating item. STAGE=detail|move|moved|scope|undo. Seeds "Evening walk" (every day) via the Add sheet.
import path from 'node:path';
export default async function (page) {
  const stage = process.env.STAGE ?? 'detail';
  const tag = process.env.TAG ?? 'x';
  const shot = async (n) => { const f = path.resolve('screenshots', `moveday-${tag}-${n}.png`); await page.screenshot({ path: f }); console.log(f); };
  await page.locator('[data-testid=cal-add]').click();
  await page.locator('[data-testid=cal-title]').fill('Evening walk');
  await page.locator('[data-testid=cal-more]').click();
  await page.locator('[data-testid=repeat-weekly]').click();
  await page.locator('[data-testid=time-evening]').click();
  await page.locator('[data-testid=cal-save]').click();
  await page.waitForTimeout(500);
  await page.locator('[data-testid=view-day]').click();
  await page.waitForTimeout(400);
  const occ = () => page.locator('.cal-occ__main').first();
  await occ().click(); await page.waitForTimeout(300);
  if (stage === 'detail') return shot('detail');
  if (stage === 'edit') { await page.locator('[data-testid=detail-edit]').click(); await page.locator('[data-testid=cal-more]').click(); await page.locator('[data-testid=time-midday]').click(); await page.waitForTimeout(300); await page.locator('dialog.sheet[open]').evaluate((d) => { d.scrollTop = d.scrollHeight; }); await page.waitForTimeout(200); await shot('scope'); if (process.env.STAGE === 'edit') { await page.locator('[data-testid=cal-save]').click(); await page.waitForTimeout(500); console.log('TODAY:', await page.locator('.cal-occ__text').allInnerTexts()); await page.locator('[data-testid=view-week]').click(); await page.waitForTimeout(400); console.log('WEEK:', (await page.locator('.cal-occ__text').allInnerTexts()).join(' | ')); } return; }
  await page.locator('[data-testid=detail-move]').click(); await page.waitForTimeout(300);
  if (stage === 'move') return shot('move');
  await page.locator('[data-testid=time-morning]').click();
  await page.locator('[data-testid=move-go]').click(); await page.waitForTimeout(500);
  if (stage === 'moved') { await shot('moved-today'); console.log('TODAY:', await page.locator('.cal-occ__text').allInnerTexts()); await page.locator('[data-testid=view-week]').click(); await page.waitForTimeout(400); console.log('WEEK:', (await page.locator('.cal-occ__text').allInnerTexts()).join(' | ')); return shot('moved-week'); }
}
