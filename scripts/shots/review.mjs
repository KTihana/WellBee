// Review shots: seeds SYNTHETIC logs through the app's own modules (dev server), headless only. REVIEW_SHOT = full | none.
export default async function (page) {
  if ((process.env.REVIEW_SHOT || 'full') === 'none') return;
  await page.evaluate(async () => {
    const d = await import('/src/features/nutrition/diary.ts');
    const fe = await import('/src/features/nutrition/foodEntry.ts');
    const foods = await import('/src/lib/foods/index.ts');
    const log = await import('/src/lib/log/index.ts');
    const food = log.logService('foodLog'), sleep = log.logService('sleepLog'), mood = log.logService('moodLog'), water = log.logService('waterLog'), wk = log.logService('workouts');
    const day = (back) => d.shiftDay(d.dayKeyOf(), -back);
    for (const back of [0, 1, 2, 3, 4, 8, 9, 10, 11]) for (const [id, g, meal, time] of [['u-2346396', 40, 'breakfast', '08:10'], ['u-330137', 156, 'lunch', '13:00']]) {
      const f = await foods.getFood(id); await food.create(fe.entryFromFood(f, g, meal, day(back), time, fe.foodName(f, 'en'), undefined, 'manual'));
    }
    for (const [back, min, q] of [[0, 430, 4], [1, 455, 4], [2, 400, 3], [3, 470, 5], [8, 380, 3], [9, 390, 3], [10, 360, 2], [11, 400, 3]]) await sleep.create({ date: day(back), durationMin: min, quality: q });
    for (const [back, m] of [[0, 'good'], [1, 'good'], [2, 'okay'], [3, 'good']]) await mood.create({ date: day(back), mood: m, colour: '#888888', tags: [] });
    for (const back of [0, 1, 2]) { await water.create({ date: day(back), ml: 750 }); await water.create({ date: day(back), ml: 900 }); }
    for (const [back, min] of [[1, 40], [3, 30]]) await wk.create({ date: day(back), durationMin: min, kind: 'strength', title: 'Full body', exercises: [] });
  });
  await page.waitForTimeout(800);
}
