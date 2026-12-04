// Mind section with believable data, headless. Seeds 40 days of mood + stress, short sleep last night, low steps, vent entries, calm moments and three check-ins (the latest high).
// Run: SHOT_VIEWPORT=1 SHOT_SCRIPT=scripts/shots/mind.mjs node scripts/screenshot.js /mind/today mind-today --phone [--mono] [--webkit]
export default async function (page) {
  const due = !!process.env.SHOT_DUE;
  await page.evaluate(async (due) => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { repos } = await import('/src/lib/db/repos.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const pad = (n) => String(n).padStart(2, '0');
    const d = new Date(); const today = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const moods = ['good', 'okay', 'low', 'okay', 'great', 'good', 'rough', 'low', 'low', 'okay'];
    for (let i = 1; i < 40; i++) {
      if (i % 7 === 4) continue;
      const date = addDays(today, -i);
      await repos.moodLog.put({ date, time: '20:00', mood: moods[(i * 3) % 10], colour: '#999', tags: [], stressLevel: ((i * 2) % 5) + 1, ...(i === 2 ? { note: 'Long meeting, felt tense' } : {}) });
    }
    await repos.sleepLog.put({ date: today, durationMin: 310, quality: 2 });
    for (let i = 1; i < 4; i++) await repos.activityLog.put({ date: addDays(today, -i), steps: 1500 + i * 200, source: 'manual' });
    const texts = ['Too much on my plate this week. I keep thinking about the deadline and the move.', 'Slept badly again. Tried the breathing before bed, it helped a little.', 'A good walk after lunch, felt lighter.'];
    for (let i = 0; i < 3; i++) await repos.ventLog.put({ date: addDays(today, -i * 2 - 1), time: `${20 + i}:10`, text: texts[i] });
    await repos.calmLog.put({ date: addDays(today, -1), time: '21:00', kind: 'breathing', pattern: 'calm', durationSec: 60, helped: true });
    await repos.calmLog.put({ date: addDays(today, -3), time: '13:00', kind: 'grounding', durationSec: 150 });
    const mk = (date, phq, gad) => repos.screenings.put({ date, phq2: [phq, 0], gad2: [gad, 0], phqScore: phq, gadScore: gad });
    await mk(addDays(today, -60), 1, 1); await mk(addDays(today, -30), 2, 1); if (!due) await mk(addDays(today, -2), 2, 2);
    const refl = [[3, 3, 3, 3, 1, 3], [2, 2, 2, 3, 2, 2], [1, 1, 2, 2, 3, 1], [3, 2, 3, 3, 1, 3]];
    for (let i = 0; i < 4; i++) if (!(due && i === 3)) await repos.reflections.put({ date: addDays(today, -2 - 7 * (3 - i)), answers: refl[i] });
    const med = [[-1, 600, 'breath'], [-2, 900, 'bodyScan'], [-4, 300, 'guided'], [-5, 600, 'silent'], [-8, 1200, 'breath'], [-9, 600, 'noting'], [-12, 600, 'metta'], [-13, 900, 'breath']];
    for (const [o, sec, type] of med) await repos.practiceLog.put({ kind: 'meditation', date: addDays(today, o), time: '07:30', seconds: sec, plannedSec: sec, type, source: 'timer' });
    for (const [o, sec] of [[0, 60], [-1, 90], [-3, 120], [-4, 60], [-6, 30], [-7, 60], [-10, 90]]) await repos.practiceLog.put({ kind: 'cold', date: addDays(today, o), time: '07:45', seconds: sec, plannedSec: sec, type: 'shower', source: 'timer' });
    await repos.kv.put({ id: 'pref:practiceGoal:meditation', value: '3' });
    await repos.kv.put({ id: 'pref:practiceGoal:cold', value: '4' });
    void logService;
  }, due);
  await page.evaluate((h) => { location.hash = '#/'; }, null);
  await page.waitForTimeout(500);
  await page.evaluate((h) => { location.hash = h; }, process.env.SHOT_HASH || '#/mind/today');
  await page.waitForTimeout(1500);
  if (process.env.SHOT_START) { await page.locator('[data-testid=timer-start]').click(); await page.waitForTimeout(1300); }
  if (process.env.SHOT_OPEN) { await page.locator(`[data-testid=learn-${process.env.SHOT_OPEN}] .mind-learn__head`).click(); await page.waitForTimeout(300); }
  const n = Number(process.env.SHOT_STEP || 0);
  if (n) { await stepThrough(page, n); await page.waitForTimeout(300); }
}

export async function stepThrough(page, n) {
  const ids = ['calm', 'energy', 'sleep', 'connected', 'worries', 'kind'], vals = [3, 3, 2, 3, 1, 3];
  for (let i = 0; i < Math.min(n, 6); i++) { await page.locator(`[data-testid=q-${ids[i]}-${vals[i]}]:visible`).click(); await page.waitForTimeout(450); }
}
