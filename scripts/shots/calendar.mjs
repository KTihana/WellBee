// Seeds a few calendar items through the real UI, then shows CAL_STAGE: month | week | day | add | addmore | detail.
export default async function (page) {
  const stage = process.env.CAL_STAGE ?? 'day';
  const add = async (title, { kind, repeat, days, date, time, dur } = {}) => {
    await page.locator('[data-testid=cal-add]').click();
    await page.locator('[data-testid=cal-title]').fill(title);
    if (kind || repeat || date || time || dur) {
      await page.locator('[data-testid=cal-more]').click();
      if (kind) await page.locator(`[data-testid=kind-${kind}]`).click();
      if (date) await page.locator('input[type=date]').first().fill(date);
      if (time) { await page.locator('[data-testid=time-custom]').click(); await page.locator('[data-testid=time-input]').fill(time); }
      if (dur) { await page.locator('[data-testid=dur-other]').click(); await page.locator('input[type=number]').last().fill(dur); }
      if (repeat) await page.locator(`[data-testid=repeat-${repeat}]`).click();
    }
    await page.locator('[data-testid=cal-save]').click();
    await page.waitForTimeout(300);
  };
  if (stage === 'add' || stage === 'addmore' || stage === 'addevery') {
    await page.locator('[data-testid=cal-add]').click();
    await page.locator('[data-testid=cal-title]').fill('Evening walk');
    if (stage === 'addevery') { await page.locator('[data-testid=cal-more]').click(); await page.locator('[data-testid=repeat-every]').click(); await page.locator('[data-testid=time-evening]').click(); await page.locator('[data-testid=dur-other]').click(); await page.locator('[data-testid=interval]').scrollIntoViewIfNeeded(); }
    if (stage === 'addmore') { await page.locator('[data-testid=cal-more]').click(); await page.locator('[data-testid=repeat-weekly]').click(); }
    return;
  }
  await page.locator('[data-testid=view-day]').click();
  await add('Morning walk', { kind: 'workout', repeat: 'weekly', time: '07:30', date: '2026-11-02' });
  await add('Retinol night', { repeat: 'every', date: '2026-11-03' });
  await add('Vitamin D3');
  await add('Dentist', { date: '2026-11-12', time: '10:00' });
  await add('Yoga flow', { date: '2026-11-09', time: '18:20', dur: '50' });
  await page.locator('[data-testid=cal-tick]').first().click();
  await page.waitForTimeout(300);
  if (stage === 'detail') { await page.locator('[data-testid=cal-open]').nth(2).click(); await page.waitForTimeout(300); return; }
  if (stage === 'editcustom') { await page.locator('[data-testid=cal-open]').nth(2).click(); await page.locator('[data-testid=detail-edit]').click(); await page.locator('[data-testid=cal-more]').click(); await page.waitForTimeout(300); return; }
  if (stage === 'skip') {
    await page.locator('[data-testid=cal-open]').nth(2).click(); await page.locator('[data-testid=detail-skip]').click(); await page.waitForTimeout(400);
    return;
  }
  await page.locator(`[data-testid=view-${stage}]`).click();
  await page.waitForTimeout(300);
}
