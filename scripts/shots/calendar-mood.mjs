// Seeds a few items + mood entries (via the app's own log layer), turns the Mood overlay on, shows MOOD_VIEW: month | week | day.
export default async function (page) {
  const view = process.env.MOOD_VIEW ?? 'month';
  await page.evaluate(async () => {
    const { logCreate } = await import('/src/lib/log/index.ts');
    const days = ['2026-11-02:great', '2026-11-03:good', '2026-11-04:okay', '2026-11-05:low', '2026-11-06:rough', '2026-11-07:good', '2026-11-08:great', '2026-11-09:okay', '2026-11-10:low'];
    const colours = { great: '#ffd66b', good: '#ffb87a', okay: '#c9c2d9', low: '#9b7fd6', rough: '#e8457f' };
    for (const d of days) { const [date, mood] = d.split(':'); await logCreate('moodLog', { date, time: '20:00', mood, colour: colours[mood], tags: [] }); }
    await logCreate('moodLog', { date: '2026-11-09', time: '07:00', mood: 'rough', colour: colours.rough, tags: [] }); // earlier same day: latest (okay) wins
    await logCreate('calendarItems', { title: 'Morning walk', type: 'workout', time: '07:30', recurrence: { kind: 'weekdays', startDate: '2026-11-02', days: [1, 3, 5] } });
    await logCreate('calendarItems', { title: 'Retinol night', type: 'skincare', recurrence: { kind: 'everyNDays', startDate: '2026-11-03', interval: 3 } });
  });
  await page.waitForTimeout(600);
  await page.locator(`[data-testid=view-${view}]`).click();
  await page.locator('[data-testid=cal-mood-toggle]').click();
  await page.waitForTimeout(500);
}
