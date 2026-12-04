// Dev-only screenshot steps for the Nutrition diary. FOOD_SHOT = empty | seed | search | portion | out | nutrients (| seed-past: seeds only).
// Seeds through the app's own modules (dev server), so data is encrypted like real data. Headless only.
export default async function (page) {
  const mode = process.env.FOOD_SHOT || 'seed';
  const seed = mode !== 'empty';
  if (seed) {
    await page.evaluate(async () => {
      const d = await import('/src/features/nutrition/diary.ts');
      const fe = await import('/src/features/nutrition/foodEntry.ts');
      const foods = await import('/src/lib/foods/index.ts');
      const log = await import('/src/lib/log/index.ts');
      const svc = log.logService('foodLog');
      const slot = d.mealForHour(new Date().getHours());
      const mk = async (id, grams, meal, back, time, hr) => {
        const f = await foods.getFood(id);
        const e = fe.entryFromFood(f, grams, meal, d.shiftDay(d.dayKeyOf(), -back), time, fe.foodName(f, hr ? 'hr' : 'en'), undefined, 'manual');
        await svc.create(e);
      };
      const hr = document.documentElement.lang === 'hr';
      for (const back of [1, 2, 3]) {
        await mk('u-2346396', 40, slot, back, '08:10', hr);
        await mk('u-330137', 156, slot, back, '08:12', hr);
      }
      await mk('u-1105314', 115, slot, 1, '08:15', hr);
      const todayPlan = { breakfast: [['u-2346396', 40], ['u-1105314', 115]], lunch: [['u-335240', 64], ['u-321358', 34], ['u-2644288', 120]], dinner: [['u-1999633', 80], ['u-2512380', 60]], snack: [['u-1750341', 180]] };
      for (const m of ['breakfast', 'lunch', 'snack']) if (m !== slot) for (const [id, g] of todayPlan[m]) await mk(id, g, m, 0, m === 'breakfast' ? '08:05' : m === 'lunch' ? '13:00' : '16:00', hr);
      if (slot !== 'dinner') { const e = d.eatingOutEntry('dinner', 'M', d.dayKeyOf(), '19:30', hr ? 'Jela sam vani' : 'Ate out'); await svc.create(e); }
    });
    await page.waitForTimeout(800);
  }
  const click = (sel) => page.locator(sel).first().click();
  if (mode === 'search' || mode === 'portion' || mode === 'out') {
    await click('[data-testid=add-food-btn]');
    await page.waitForTimeout(400);
    if (mode === 'search') { await page.locator('[data-testid=food-search]').fill(process.env.FOOD_Q || 'zob'); await page.waitForTimeout(900); }
    if (mode === 'portion') { await page.locator('[data-testid=food-search]').fill(process.env.FOOD_Q || 'zob'); await page.waitForTimeout(900); await click('[data-testid=food-row]'); await page.waitForTimeout(400); }
    if (mode === 'out') { await click('[data-testid=ate-out]'); await page.waitForTimeout(400); }
  }
  if (mode === 'nutrients') { await click('[data-testid=nutrients-toggle]'); await page.waitForTimeout(400); await page.locator('[data-testid=summary]').scrollIntoViewIfNeeded(); await page.evaluate(() => { const el = document.querySelector('[data-testid=summary]'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 60); }); }
  if (mode === 'nbottom') { await click('[data-testid=nutrients-toggle]'); await page.waitForTimeout(300); await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); }
  if (mode === 'bottom') await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  if (mode === 'why') { await click('[data-testid=add-food-btn]'); await page.waitForTimeout(300); await click('[data-testid=ate-out]'); await click('[data-testid=out-why]'); await page.waitForTimeout(300); }
  if (mode === 'meals') await page.evaluate(() => { const el = document.querySelector('[data-testid=meals]'); window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 60); });
  await page.waitForTimeout(300);
}
