// Live routine mode shots. LIVE_STAGE: workout | summary | steps | editor | detail | today. Seeds routines via the UI first.
// Run: LIVE_STAGE=workout SHOT_VIEWPORT=1 SHOT_SCRIPT=scripts/shots/live.mjs node scripts/screenshot.js / live-workout --phone [--mono]
export default async function (page) {
  const stage = process.env.LIVE_STAGE ?? 'workout';
  const go = async (hash) => { await page.goto(page.url().replace(/#.*/, '#' + hash)); await page.waitForTimeout(700); };
  const create = async (name, kind, steps) => {
    await go('/calendar/routines');
    await page.locator('[data-testid=routine-new]').click();
    await page.locator('[data-testid=routine-name]').fill(name);
    await page.locator('[data-testid=routine-more]').click();
    await page.locator(`[data-testid=rkind-${kind}]`).click();
    for (const st of steps) { await page.locator('[data-testid=add-step]').click(); await page.locator('.steps__input').last().fill(st.t); }
    for (let i = 0; i < steps.length; i++) {
      const d = steps[i].d; if (!d) continue;
      await page.locator('[data-testid=step-details]').nth(i).click();
      for (const [k, v] of Object.entries(d)) await page.locator(`.steps__detail [data-testid=step-${k}]`).fill(String(v));
      await page.locator('[data-testid=step-details]').nth(i).click();
    }
    if (stage === 'editor') { await page.locator('[data-testid=step-details]').first().click(); await page.waitForTimeout(300); return 'editor'; }
    await page.locator('[data-testid=routine-save]').click();
    await page.waitForTimeout(500);
  };
  if (stage === 'steps') {
    await create('Retinol night', 'skincare', [{ t: 'Cleanse your face' }, { t: 'Retinol, 3-4 drops', d: { durationSec: 45 } }, { t: 'Moisturiser' }, { t: 'SPF lip balm' }]);
    await go('/');
    await page.locator('[data-testid=live-start-icon]').first().click(); await page.waitForTimeout(500);
    await page.locator('[data-testid=live-next]').click(); await page.waitForTimeout(300);
    await page.locator('[data-testid=step-timer-start]').click(); await page.waitForTimeout(1500);
    return;
  }
  const lifts = [{ t: 'Hip thrust', d: { sets: 4, reps: 10, weightKg: 40, restSec: 90 } }, { t: 'Romanian deadlift', d: { sets: 3, reps: 8, weightKg: 30 } }, { t: 'Walking lunge' }];
  if (await create('Leg day', 'workout', lifts) === 'editor') return;
  if (stage === 'plan') { await go('/'); return; }
  if (stage === 'start') { await go('/calendar'); await page.locator('[data-testid=view-day]').click(); await page.waitForTimeout(300); await page.locator('[data-testid=cal-open]').first().click(); await page.waitForTimeout(500); return; }
  await go('/');
  await page.locator('[data-testid=live-start-icon]').first().click(); await page.waitForTimeout(600);
  const itemId = page.url().split('/live/')[1].split('/')[0];
  const tick = async (n) => { for (let i = 0; i < n; i++) { await page.locator('[data-testid=live-tick]').nth(i).click(); await page.waitForTimeout(80); } };
  await tick(3);
  if (stage === 'detail' || stage === 'summary' || stage === 'today') {
    await page.locator('[data-testid=live-finish]').click(); await page.waitForTimeout(600);
    if (stage === 'summary') return;
    await page.locator('[data-testid=live-done]').click(); await page.waitForTimeout(800);
    if (stage === 'today') return;
    await go('/calendar'); await page.locator('[data-testid=cal-open]').first().click().catch(() => {}); await page.waitForTimeout(500);
    return;
  }
  // second session (tomorrow, prefilled from today's): finish session one first
  await page.locator('[data-testid=live-finish]').click(); await page.waitForTimeout(500);
  await page.locator('[data-testid=live-done]').click(); await page.waitForTimeout(500);
  const t = new Date(Date.now() + 864e5); const p = (n) => String(n).padStart(2, '0');
  await go(`/live/${itemId}/${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`);
  await tick(2);
  await page.waitForTimeout(1200);
  if (process.env.LIVE_SCROLL) { await page.evaluate(() => window.scrollTo(0, 1e5)); await page.waitForTimeout(300); }
}
