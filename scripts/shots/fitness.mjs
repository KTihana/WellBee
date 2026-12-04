// Fitness screens, headless. FIT_STAGE:
//   overview | routines | progress   fresh profile (first open makes the ready routines, no questions)
//   builder | builder-dna            the routine builder (new routine with some exercises added; -dna = with DNA picks)
//   schedule                         the Schedule sheet on a routine
//   data-overview | data-progress    after a few seeded past workouts (so the chart, records, week bars and recent list have data)
//   live | rest | finish             live workout: first screen | after ticking sets (rest timer) | the finish summary
//   rest-day                         a day with nothing planned: the hero falls back to the first routine and Start still works
// FIT_QUERY adds a hash query (e.g. ?dnaDemo=1: the synthetic DNA profile, dev only).
// Run: FIT_STAGE=overview SHOT_VIEWPORT=1 SHOT_SCRIPT=scripts/shots/fitness.mjs node scripts/screenshot.js /fitness fit-overview --phone [--mono] [--webkit]
// Type guard: no Fitness text may be bigger than Today's hero title (--text-stat) except the page title (.ui-title / .live-title).
async function typeCheck(page, label) {
  const bad = await page.evaluate(() => {
    const stat = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--text-stat')) || 24;
    const probe = document.createElement('div'); probe.style.fontSize = 'var(--text-stat)'; document.body.appendChild(probe);
    const max = parseFloat(getComputedStyle(probe).fontSize); probe.remove();
    const out = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.closest('.ui-title, .live-title, svg, .toast-host, .shell__sidebar')) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!own) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs > max + 0.5) out.push(`${el.className || el.tagName} ${fs}px > ${max}px`);
    }
    return out;
  });
  if (bad.length) console.error(`TYPE FAIL ${label}:`, bad.join(' | '));
}
export default async function (page) {
  const orig = page.screenshot.bind(page);
  page.screenshot = async (...a) => { await typeCheck(page, process.env.FIT_STAGE ?? 'overview'); return orig(...a); };
  const stage = process.env.FIT_STAGE ?? 'overview';
  const q = process.env.FIT_QUERY ?? '';
  const go = async (hash, wait = 800) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(wait); };
  const iso = (d) => { const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const ago = (n) => iso(new Date(Date.now() - n * 864e5));
  const loaded = async () => { await page.locator('[data-testid=fitness-page]').waitFor({ timeout: 15000 }); await page.waitForTimeout(1200); };

  await go('/fitness/today' + q, 600); await loaded();
  // the first-open routines need a moment (they are made once the profile and DNA are known)
  await page.locator('[data-testid=fit-hero]').waitFor({ timeout: 15000 });
  await page.locator('[data-testid=fit-hero-name]').waitFor({ timeout: 15000 });

  const startAndGetItem = async () => {
    await page.locator('[data-testid=fit-start]').click(); await page.waitForURL(/\/live\//, { timeout: 10000 }); await page.waitForTimeout(700);
    return page.url().split('/live/')[1].split('/')[0];
  };
  const doSets = async (kgBase, opts = {}) => {
    const reps = opts.reps;
    // fill kg for every set of every exercise, tick them all
    for (let guard = 0; guard < 40; guard++) {
      const sets = page.locator('[data-testid=live-set]');
      const n = await sets.count();
      let ticked = 0;
      for (let i = 0; i < n; i++) {
        const kg = sets.nth(i).locator('[data-testid=live-kg]'); const tick = sets.nth(i).locator('[data-testid=live-tick]');
        if ((await tick.getAttribute('aria-pressed')) === 'true') continue;
        if (reps && await sets.nth(i).locator('[data-testid=live-reps]').count()) await sets.nth(i).locator('[data-testid=live-reps]').fill(String(reps)); if (await kg.count()) await kg.fill(String(kgBase)); await tick.click(); await page.waitForTimeout(40); ticked++;
        if (opts.max && opts.max <= ++doSets.count) return;
      }
      const next = page.locator('[data-testid=live-ex-row]:not([data-done])').first();
      if (!(await next.count())) return;
      await next.click(); await page.waitForTimeout(150);
    }
  };
  doSets.count = 0;
  const finishAll = async () => { await page.locator('[data-testid=live-finish]').click(); await page.waitForTimeout(500); await page.locator('[data-testid=live-done]').click(); await page.waitForTimeout(700); };

  if (stage === 'overview') { await page.waitForTimeout(500); return; }
  if (stage === 'routines') { await go('/fitness/plan' + q, 900); return; }
  if (stage === 'progress') { await go('/fitness/progress' + q, 900); return; }
  if (stage === 'schedule') { await go('/fitness/plan' + q, 900); await page.locator('[data-testid=fit-routine-schedule] [data-testid=atc-toggle]').first().click(); await page.waitForTimeout(500); return; }
  if (stage.startsWith('builder')) {
    await go('/fitness/routine/new' + q, 900);
    await page.locator('[data-testid=fit-routine-name]').fill('Leg day');
    const dna = page.locator('[data-testid=fit-add-dna]');
    if (stage === 'builder-dna' && (await dna.count())) await dna.first().click();
    await page.locator('[data-testid=fit-add-basic]').first().click(); await page.waitForTimeout(100);
    await page.locator('[data-testid=fit-add-basic]').first().click(); await page.waitForTimeout(300);
    return;
  }

  // everything below runs a workout from the hero
  const itemId = await startAndGetItem();
  if (stage === 'live') return;
  if (stage === 'rest') { await doSets(40, { max: 2 }); await page.waitForTimeout(700); return; }
  if (stage === 'finish') { await doSets(40); await page.locator('[data-testid=live-finish]').click(); await page.waitForTimeout(700); return; }
  if (stage === 'data-overview' || stage === 'data-progress' || stage === 'data-live') {
    await page.locator('[data-testid=live-close]').click(); await page.waitForTimeout(600);
    const keep = page.locator('[data-testid=live-discard]'); if (await keep.isVisible().catch(() => false)) { await keep.click(); await page.waitForTimeout(500); }
    let kg = 30;
    for (const n of [35, 28, 21, 14, 7, 2]) {
      await go(`/live/${itemId}/${ago(n)}`, 800);
      await doSets(kg, { reps: stage === 'data-live' ? 12 : undefined }); kg += 5;
      await finishAll();
    }
    await page.waitForTimeout(6500); // let the toasts go
    if (stage === 'data-progress') {
      await go('/fitness/body' + q, 900);
      let kgW = 64.2;
      for (const n of [42, 35, 28, 21, 14, 7, 0]) {
        await page.locator('[data-testid=body-add]').click(); await page.waitForTimeout(150);
        await page.locator('[data-testid=body-in-weight]').fill(String(kgW.toFixed(1)));
        if (!(await page.locator('[data-testid=body-day]').isVisible().catch(() => false))) await page.locator('[data-testid=body-more]').click();
        if (n === 42) await page.locator('[data-testid=body-goal]').fill('60');
        await page.locator('[data-testid=body-day]').fill(ago(n));
        await page.locator('[data-testid=body-save]').click(); await page.waitForTimeout(500);
        kgW -= 0.5;
      }
      await page.waitForTimeout(6500);
    }
    await go(stage === 'data-progress' ? '/fitness/body' + q : '/fitness/today' + q, 1200);
    if (stage === 'data-live') { await page.locator('[data-testid=fit-start]').click(); await page.waitForURL(/\/live\//, { timeout: 10000 }); await page.waitForTimeout(900); }
    return;
  }
  if (stage === 'rest-day') { await page.locator('[data-testid=live-close]').click(); await page.waitForTimeout(600); await go('/fitness/today' + q, 900); return; }
}
