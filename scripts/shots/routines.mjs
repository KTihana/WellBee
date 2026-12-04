// Seeds routines through the UI, then shows ROUTINE_STAGE: list | new | newmore | edit | calendar (use path /calendar/routines, or /calendar for "calendar")
export default async function (page) {
  const stage = process.env.ROUTINE_STAGE ?? 'list';
  const create = async (name, o = {}) => {
    await page.locator('[data-testid=routine-new]').click();
    await page.locator('[data-testid=routine-name]').fill(name);
    if (Object.keys(o).length) {
      await page.locator('[data-testid=routine-more]').click();
      if (o.kind) await page.locator(`[data-testid=rkind-${o.kind}]`).click();
      for (const st of o.steps ?? []) { await page.locator('[data-testid=add-step]').click(); await page.locator('.steps__input').last().fill(st); }
      if (o.time) { await page.locator('[data-testid=time-custom]').click(); await page.locator('[data-testid=time-input]').fill(o.time); }
      if (o.repeat) await page.locator(`[data-testid=repeat-${o.repeat}]`).click();
      if (o.days) for (const d of o.days) await page.locator('.cal-day-chip').nth(d - 1).click();
      if (o.dur) { await page.locator('[data-testid=dur-other]').click(); await page.locator('input[type=number]').last().fill(o.dur); }
      if (o.off) await page.locator('[data-testid=routine-oncal]').click();
    }
    await page.locator('[data-testid=routine-save]').click();
    await page.waitForTimeout(350);
  };
  if (stage === 'new' || stage === 'newmore') {
    await page.locator('[data-testid=routine-new]').click();
    await page.locator('[data-testid=routine-name]').fill('Evening wind-down');
    if (stage === 'newmore') { await page.locator('[data-testid=routine-more]').click(); await page.locator('[data-testid=add-step]').click(); await page.locator('.steps__input').last().fill('Cleanse'); await page.locator('[data-testid=add-step]').click(); }
    return;
  }
  if (stage === 'calendar') { await page.goto(page.url().replace(/#.*/, '#/calendar/routines')); await page.waitForTimeout(600); }
  await create('Evening wind-down', { kind: 'skincare', steps: ['Cleanse', 'Retinol serum', 'Moisturiser'], time: '21:30', dur: '25' });
  await create('Morning stretch', { kind: 'workout', off: true, time: '07:15', repeat: 'weekly', days: [3, 5] });
  await create('Vitamin D3', { kind: 'supplement', repeat: 'every' });
  await create('Strength A');
  await page.locator('[data-testid=routine-toggle]').nth(2).click();
  await page.waitForTimeout(400);
  if (stage === 'edit') { await page.locator('.routine-row__main').first().click(); await page.locator('[data-testid=routine-more]').click(); await page.waitForTimeout(300); return; }
  if (stage === 'calendar') { await page.goto(page.url().replace(/#.*/, '#/calendar')); await page.waitForTimeout(600); await page.locator('[data-testid=view-week]').click(); await page.waitForTimeout(300); }
}
