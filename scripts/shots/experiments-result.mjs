// Finished experiments with real-looking results, headless. Seeds 14 days of sleep + mood before and 14 during, two finished experiments
// (magnesium: clear change in sleep; no screens: no clear change in mood), some daily ticks.
// Run: SHOT_VIEWPORT=1 SHOT_SCRIPT=scripts/shots/experiments-result.mjs node scripts/screenshot.js /health/experiments exp-result --phone [--mono] [--webkit]
export default async function (page) {
  await page.evaluate(async () => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { repos } = await import('/src/lib/db/repos.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const pad = (n) => String(n).padStart(2, '0');
    const d = new Date(); const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const start = addDays(today, -14);
    const sleepQ = [2, 3, 2, 3, 3, 2, 3, 2, 3, 3, 2, 3, 2, 3, 4, 5, 4, 4, 5, 4, 5, 4, 4, 5, 4, 5, 4, 4];
    const moods = ['good', 'okay', 'good', 'low', 'good', 'okay', 'good', 'okay', 'low', 'good', 'good', 'okay', 'good', 'okay'];
    for (let i = 0; i < 28; i++) {
      const date = addDays(start, i - 14);
      await logService('sleepLog').create({ date, durationMin: 420, quality: sleepQ[i] });
      await logService('moodLog').create({ date, mood: moods[(i * 5) % 14], colour: '#999999', tags: [] });
    }
    const mk = async (preset, watch) => {
      const e = await repos.experiments.put({ kind: 'experiment', preset, startDate: start, weeks: 2, watch });
      for (let i = 0; i < 14; i += preset === 'magnesium' ? 1 : 2) await repos.experiments.put({ id: `tick:${e.id}:${addDays(start, i)}`, kind: 'tick', expId: e.id, date: addDays(start, i) });
    };
    await mk('magnesium', ['sleep']);
    await mk('noScreens', ['mood']);
  });
  await page.evaluate(() => { location.hash = '#/'; });
  await page.waitForTimeout(600);
  await page.evaluate(() => { location.hash = '#/health/experiments'; });
  await page.waitForTimeout(1500);
}
