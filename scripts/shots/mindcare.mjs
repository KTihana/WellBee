// Mind phase 2 with believable data, headless. Seeds sample mind rows (energy, company, cycle mood, hard moments, helped, good things, monthly check),
// two periods so today is in the second half of the cycle, and mood entries. Run: SHOT_VIEWPORT=1 SHOT_SCRIPT=scripts/shots/mindcare.mjs node scripts/screenshot.js "/mind/today?at=20:00" mindcare-today --phone [--mono] [--webkit]
export default async function (page) {
  await page.evaluate(async () => {
    const { repos } = await import('/src/lib/db/repos.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { makeCtx } = await import('/src/lib/sample/seed.ts');
    const { seedMindCare } = await import('/src/lib/sample/seedMind.ts');
    const pad = (n) => String(n).padStart(2, '0');
    const d = new Date(); const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const c = makeCtx(today, 7, document.documentElement.lang === 'hr' ? 'hr' : 'en');
    c.periodStarts = [addDays(today, -78), addDays(today, -49), addDays(today, -20)];
    for (const s of c.periodStarts) await repos.periods.put({ start: s, end: addDays(s, 4) });
    const moods = ['good', 'okay', 'low', 'okay', 'great', 'good', 'rough', 'low', 'okay', 'good'];
    for (let i = 0; i < 80; i++) await repos.moodLog.put({ date: addDays(today, -i), time: '20:00', mood: moods[(i * 3 + (i % 20 > 12 ? 3 : 0)) % 10], colour: '#999', tags: [] });
    await seedMindCare(c);
    // a clear focus pattern for the Review: short nights, foggy days (the later time wins over the random sample tap)
    for (let i = 1; i < 41; i++) { const date = addDays(today, -i), short = i % 2 === 0; await repos.sleepLog.put({ date, durationMin: short ? 330 : 450 }); await repos.mindLog.put({ kind: 'focus', date, time: '23:30', level: short ? 2 : 4 }); }
    await repos.calmLog.put({ date: addDays(today, -1), time: '21:00', kind: 'breathing', pattern: 'calm', durationSec: 60, helped: true });
    await repos.calmLog.put({ date: addDays(today, -2), time: '21:00', kind: 'breathing', pattern: 'calm', durationSec: 60, helped: true });
  });
  await page.evaluate(() => { location.hash = '#/'; });
  await page.waitForTimeout(500);
  await page.evaluate((h) => { location.hash = h; }, process.env.SHOT_HASH || '#/mind/today');
  await page.waitForTimeout(1800);
  if (process.env.SHOT_SCROLL) { await page.locator(`[data-testid=${process.env.SHOT_SCROLL}]`).scrollIntoViewIfNeeded(); await page.evaluate(() => window.scrollBy(0, -200)); await page.waitForTimeout(300); }
  if (process.env.SHOT_NONAV) await page.addStyleTag({ content: '.tabbar, .tabbar__row { display: none !important; }' }); // the floating bar covers the cards in a full-page shot
  if (process.env.SHOT_HARD) { await page.locator('[data-testid=hard-open]').click(); await page.waitForTimeout(500); }
}
