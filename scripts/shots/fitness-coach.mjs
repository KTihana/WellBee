// Progress coach in live workouts. COACH_STAGE: line | why | summary | deload. Seeds a routine and two past sessions through the UI (same exercises, top of the rep range).
// Run: COACH_STAGE=line SHOT_VIEWPORT=1 SHOT_SCRIPT=scripts/shots/fitness-coach.mjs node scripts/screenshot.js / coach-line --phone [--mono] [--webkit]
export default async function (page) {
  const stage = process.env.COACH_STAGE ?? 'line';
  const go = async (hash) => { await page.goto(page.url().replace(/#.*/, '#' + hash)); await page.waitForTimeout(700); };
  const iso = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const ago = (n) => iso(new Date(Date.now() - n * 864e5));
  const steps = [
    { t: 'Barbell row', d: { sets: 3, reps: 12, weightKg: 20, restSec: 90 } },
    { t: 'Back squat', d: { sets: 3, reps: 12, weightKg: 60 } },
    { t: 'Push-ups', d: { sets: 3, reps: 12 } },
  ];
  await go('/calendar/routines');
  await page.locator('[data-testid=routine-new]').click();
  await page.locator('[data-testid=routine-name]').fill('Gym day');
  await page.locator('[data-testid=routine-more]').click();
  await page.locator('[data-testid=rkind-workout]').click();
  for (const st of steps) { await page.locator('[data-testid=add-step]').click(); await page.locator('.steps__input').last().fill(st.t); }
  for (let i = 0; i < steps.length; i++) {
    await page.locator('[data-testid=step-details]').nth(i).click();
    for (const [k, v] of Object.entries(steps[i].d)) await page.locator(`.steps__detail [data-testid=step-${k}]`).fill(String(v));
    await page.locator('[data-testid=step-details]').nth(i).click();
  }
  await page.locator('[data-testid=routine-save]').click(); await page.waitForTimeout(500);
  await go('/');
  await page.locator('[data-testid=live-start-icon]').first().click(); await page.waitForTimeout(600);
  const itemId = page.url().split('/live/')[1].split('/')[0];
  await page.locator('[data-testid=live-close]').click(); await page.waitForTimeout(500);
  const tickAll = async () => { for (let i = 0; i < 12; i++) { const b = page.locator('[data-testid=live-tick][aria-pressed=false]').first(); if (!(await b.count())) break; await b.click(); await page.waitForTimeout(60); } };
  const finish = async () => { await page.locator('[data-testid=live-finish]').click(); await page.waitForTimeout(500); };
  const past = stage === 'deload' ? [21, 14, 7] : [14, 7];
  for (const n of past) {
    await go(`/live/${itemId}/${ago(n)}`);
    if (stage === 'deload') { /* same numbers each time: stalled */ } else if (n === 7) { /* second seed session: same as the first */ }
    await tickAll(); await finish();
    await page.locator('[data-testid=live-done]').click(); await page.waitForTimeout(600);
  }
  await page.waitForTimeout(6500); // let the seeding toasts expire
  await go(`/live/${itemId}/${ago(0)}`);
  await page.waitForTimeout(500);
  if (stage === 'why') await page.locator('[data-testid=live-coach-why]').click();
  if (stage === 'summary') {
    for (let i = 0; i < 3; i++) { const u = page.locator('[data-testid=live-coach-use]'); if (await u.count()) await u.click(); await tickAll(); }
    await finish();
  }
  await page.waitForTimeout(500);
}
