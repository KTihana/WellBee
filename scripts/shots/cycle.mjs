// Cycle e2e + screenshots. HEADLESS ONLY. Usage: [BROWSER=webkit] node scripts/shots/cycle.mjs [phone|desktop] [light|night|mono] [en|hr] [stage]
// stages: page (default; day 19 of a 28-day cycle, history seeded) | empty | prompt (Today, 2 days before the period) | period (Today during the period, log card)
//         | sheet (day sheet from the strip) | why (tips with Why? open) | flow (taps the log and checks it saves) | late (period late)
//         | flags (irregular + heavy + pain flags card, Why? open) | missed (no period for 70 days) | ended (period ended today: Edit period)
//         | cal-off | cal-month | cal-mood (+ Mood on) | cal-week | cal-day (Calendar #/calendar with the Period toggle; cal-off leaves it off)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en', stage = 'page'] = process.argv.slice(2);
const phone = form === 'phone';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
await mkdir(OUT, { recursive: true });
const checks = [];
const check = (name, ok, extra = '') => { checks.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch({ headless: true });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript(([l]) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), [lang]);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'lavender' ? '?theme=lavender' : theme === 'mono' ? '?theme=mono' : '';
const route = stage === 'prompt' || stage === 'period' ? '#/' : stage.startsWith('cal-') ? `#/calendar?view=${['cal-off', 'cal-mood'].includes(stage) ? 'month' : stage.slice(4)}${['cal-week', 'cal-day'].includes(stage) ? `&date=${new Date(Date.now() + 10 * 864e5).toLocaleDateString('sv')}` : ''}` : '#/cycle';
await page.goto(`http://localhost:3000/${q}${route}`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);

// days before today -> [offset of the latest start]; earlier cycles 28, 29, 27, 28 days long, 5-day periods
const LATEST = { page: 18, sheet: 18, why: 18, flow: 18, prompt: 26, period: 2, late: 31, flags: 18, missed: 70, ended: 1, 'cal-off': 18, 'cal-month': 18, 'cal-mood': 18, 'cal-week': 18, 'cal-day': 18 }[stage];
if (stage !== 'empty') {
  await page.waitForTimeout(1500); // the database unlocks a moment after the PIN screen goes
  await page.evaluate(async ({ latest, open, flags, ended, calMood }) => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const today = dayKey();
    const gaps = flags ? [24, 39, 27, 36] : [28, 29, 27, 28];
    let off = latest; const starts = [off];
    for (const g of gaps) { off += g; starts.push(off); }
    for (const [i, o] of starts.entries()) {
      const start = addDays(today, -o);
      await logService('periods').create(i === 0 && open ? { start } : { start, end: addDays(start, i === 0 && ended ? 1 : 4) });
    }
    // a few logged days from the previous period
    const prev = addDays(today, -starts[1]);
    await logService('cycleDays').create({ date: prev, flow: 3, symptoms: ['cramps', 'low-energy'] });
    await logService('cycleDays').create({ date: addDays(prev, 1), flow: 2, symptoms: ['cramps'] });
    await logService('cycleDays').create({ date: addDays(today, -latest + 1), flow: 2, symptoms: ['bloating'] });
    if (calMood) {
      const lv = ['great', 'good', 'okay', 'low', 'rough'];
      for (let i = -9; i <= 3; i += 1) if (i % 3 !== 0) await logService('moodLog').create({ date: addDays(today, i), time: '20:00', mood: lv[(i + 9) % 5], colour: '#ffd66b', tags: [] });
    }
    if (flags) for (const o of [starts[0], starts[1]]) for (let i = 0; i < 5; i++) await logService('cycleDays').create({ date: addDays(today, -o + i), flow: i < 2 ? 4 : 2, symptoms: i < 4 ? ['cramps'] : [] });
  }, { latest: LATEST, open: stage === 'period', flags: stage === 'flags', ended: stage === 'ended', calMood: stage === 'cal-mood' });
  await page.waitForTimeout(900);
}
const shot = async (name) => { const f = path.join(OUT, `cycle-${name}-${form}-${theme}-${lang}${process.env.BROWSER === 'webkit' ? '-webkit' : ''}-${ts()}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('SHOT', f); };
const overflow = async (name) => check(`no horizontal scroll (${name})`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

if (stage === 'empty') {
  await shot('empty'); await overflow('empty');
  await page.locator('[data-testid=cycle-earlier]').click(); await page.waitForTimeout(200); await shot('empty-date');
  await page.locator('[data-testid=cycle-start]').click(); await page.waitForTimeout(800);
  check('ring after logging', await page.locator('[data-testid=cycle-ring]').count() === 1);
  await shot('empty-after');
} else if (stage === 'prompt') {
  check('prompt visible', await page.locator('[data-testid=checkin-period]').count() === 1);
  await page.evaluate(() => document.querySelector('[data-testid=checkin-period]')?.scrollIntoView({ block: 'center' }));
  await shot('today-prompt'); await overflow('today');
  const box = () => page.evaluate(() => { const r = document.querySelector('[data-testid^=checkin-period]').getBoundingClientRect(); return [Math.round(r.height * 10) / 10, Math.round(r.width * 10) / 10]; });
  const before = await box();
  await page.locator('[data-testid=period-prompt-yes]').click(); await page.waitForTimeout(800);
  const after = await box();
  check('card keeps its size on Yes', before[0] === after[0] && before[1] === after[1], `${before} -> ${after}`);
  check('log card after Yes', await page.locator('[data-testid=checkin-period-log]').count() === 1);
  await page.evaluate(() => document.querySelector('[data-testid=checkin-period-log]')?.scrollIntoView({ block: 'center' }));
  await shot('today-log-after-yes');
} else if (stage === 'period') {
  check('log card', await page.locator('[data-testid=checkin-period-log]').count() === 1);
  await page.locator('[data-testid=period-details]').click(); await page.waitForTimeout(500);
  await page.locator('[data-testid^=checkin-period] [data-testid=flow-heavy], .sheet [data-testid=flow-heavy]').first().click(); await page.locator('[data-testid=cramps-3]').click(); await page.locator('[data-testid=symptom-headache]').click(); await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('[data-testid=checkin-period-log]')?.scrollIntoView({ block: 'center' }));
  await shot('today-log');
  check('flow 3 selected', (await page.locator('[data-testid^=checkin-period] [data-testid=flow-heavy], .sheet [data-testid=flow-heavy]').first().getAttribute('aria-pressed')) === 'true');
  await page.locator('[data-testid^=checkin-period] [data-testid=flow-heavy], .sheet [data-testid=flow-heavy]').first().click(); await page.waitForTimeout(400);
  check('tap again clears flow', (await page.locator('[data-testid^=checkin-period] [data-testid=flow-heavy], .sheet [data-testid=flow-heavy]').first().getAttribute('aria-pressed')) === 'false');
  await page.evaluate(() => { location.hash = '#/cycle'; }); await page.waitForTimeout(900);
  await shot('page-during');
  await page.locator('[data-testid=cycle-end]').click(); await page.waitForTimeout(600);
  check('ended: no end button', await page.locator('[data-testid=cycle-end]').count() === 0);
} else if (stage.startsWith('cal-')) {
  await page.waitForTimeout(400);
  // leave the Calendar and come back (re-reads the remembered toggles without a reload, which would re-lock the app)
  const remount = async (qs) => { await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(300); await page.evaluate((q) => { location.hash = `#/calendar?view=${q}`; }, qs); await page.waitForTimeout(500); };
  const pressed = (id) => page.locator(`[data-testid=${id}]`).getAttribute('aria-pressed');
  await page.evaluate(() => { try { localStorage.removeItem('wellbee-calendar-mood'); localStorage.removeItem('wellbee-calendar-cycle'); } catch {} });
  await remount('month');
  if (stage !== 'cal-off') { await page.locator('[data-testid=cal-cycle-toggle]').click(); await page.waitForTimeout(150); }
  if (stage === 'cal-mood') {
    check('mood on switches Period off', (await pressed('cal-cycle-toggle')) === 'true');
    await page.locator('[data-testid=cal-mood-toggle]').click(); await page.waitForTimeout(150);
    check('mood on switches Period off', (await pressed('cal-mood-toggle')) === 'true' && (await pressed('cal-cycle-toggle')) === 'false');
    await page.locator('[data-testid=cal-cycle-toggle]').click(); await page.waitForTimeout(150);
    check('period on switches Mood off', (await pressed('cal-cycle-toggle')) === 'true' && (await pressed('cal-mood-toggle')) === 'false');
    await page.locator('[data-testid=cal-mood-toggle]').click(); await page.waitForTimeout(150);
    await remount('month');
    check('remembered state is exclusive', (await pressed('cal-mood-toggle')) === 'true' && (await pressed('cal-cycle-toggle')) === 'false');
    await page.evaluate(() => { localStorage.setItem('wellbee-calendar-cycle', '1'); });
    await remount('month&mood=1');
    check('?mood=1 link switches Period off', (await pressed('cal-mood-toggle')) === 'true' && (await pressed('cal-cycle-toggle')) === 'false');
  }
  await page.waitForTimeout(400);
  const cyc = !['cal-off', 'cal-mood'].includes(stage);
  await shot(stage); await overflow(stage);
  check('cycle marks match the toggle', (await page.locator('.cal-cell[data-cyc], .cycle-chip').count() > 0) === cyc);
  if (cyc) { const gap = await page.evaluate(() => { window.scrollTo(0, 1e6); const k = document.querySelector('[data-testid=cycle-key]').getBoundingClientRect(); const n = document.querySelector('.tabbar')?.getBoundingClientRect(); return n && n.height ? n.top - k.bottom : null; }); check('legend clear of the nav at the page bottom', gap === null || gap >= 0, String(gap)); }
  check('legend visible exactly when on', (await page.locator('[data-testid=cycle-key]').count() > 0) === cyc);
} else {
  await shot(stage === 'page' ? 'page' : stage);
  await overflow('page');
  if (stage !== 'missed') check('ring', await page.locator('[data-testid=cycle-ring]').count() === 1);
  const sg = await page.evaluate(() => { const el = document.querySelector('[data-testid=cycle-strip]'); const t = el?.querySelector('[data-today]'); if (!el || !t) return null; const r = el.getBoundingClientRect(), c = t.getBoundingClientRect(); const cells = [...el.children].map((x) => x.getBoundingClientRect()); const vis = cells.filter((b) => b.right > r.left + 0.5 && b.left < r.right - 0.5); return { n: getComputedStyle(el).getPropertyValue('--n'), todayOffset: Math.abs((c.left + c.width / 2) - (r.left + r.width / 2)), leftClip: vis[0] ? vis[0].left - r.left : null, rightClip: vis.length ? r.right - vis[vis.length - 1].right : null, scroll: el.scrollLeft, w: r.width }; });
  console.log('strip', JSON.stringify(sg));
  if (sg) check('strip: today centred, whole cells at both edges', sg.todayOffset < 1.5 && Math.abs(sg.leftClip) < 1.5 && Math.abs(sg.rightClip) < 1.5);
  if (stage !== 'missed') check('status', (await page.locator('[data-testid=cycle-status]').textContent())?.length > 3, await page.locator('[data-testid=cycle-status]').textContent());
  if (stage === 'flags') {
    check('flags card', await page.locator('[data-testid=cycle-flags]').count() === 1);
    check('irregular + heavy + pain', await page.locator('[data-testid^=flag-]:not([data-testid^=flag-why]):not([data-testid=flag-labs])').count() === 3);
    for (const k of ['irregular', 'heavy', 'pain']) await page.locator(`[data-testid=flag-why-${k}]`).click();
    await page.waitForTimeout(300); await shot('flags-why');
    await page.locator('[data-testid=flag-labs]').click(); await page.waitForTimeout(400);
    check('Labs link works', page.url().includes('/health/labs'));
  }
  if (stage === 'missed') check('missed flag', await page.locator('[data-testid=flag-missed]').count() === 1);
  if (stage === 'ended') { check('Edit period button', await page.locator('[data-testid=cycle-edit]').count() === 1); await page.locator('[data-testid=cycle-edit]').click(); await page.waitForTimeout(500); await shot('ended-sheet'); }
  if (stage === 'page') check('regular cycles: no flags card', await page.locator('[data-testid=cycle-flags]').count() === 0);
  if (stage === 'why') { await page.locator('[data-testid=tip-why-food]').click(); await page.locator('[data-testid=tip-why-sleep]').click(); await page.waitForTimeout(300); await shot('why'); }
  if (stage === 'sheet') {
    await page.evaluate(() => document.querySelector('[data-testid=cycle-strip]')?.scrollIntoView({ block: 'center' }));
    await page.locator('.cycle-day[data-today]').click(); await page.waitForTimeout(500);
    await page.locator('[data-testid=cramps-3]').click(); await page.waitForTimeout(300); await shot('sheet');
  }
  if (stage === 'flow') {
    await page.locator('.cycle-day[data-today]').click(); await page.waitForTimeout(400);
    await page.locator('[data-testid^=checkin-period] [data-testid=flow-medium], .sheet [data-testid=flow-medium]').first().click(); await page.locator('[data-testid^=checkin-period] [data-testid=flow-medium], .sheet [data-testid=flow-medium]').first().click(); await page.locator('[data-testid^=checkin-period] [data-testid=flow-heavy], .sheet [data-testid=flow-heavy]').first().click(); await page.waitForTimeout(500);
    check('rapid taps end on heavy', (await page.locator('[data-testid^=checkin-period] [data-testid=flow-heavy], .sheet [data-testid=flow-heavy]').first().getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-testid^=checkin-period] [data-testid=flow-medium], .sheet [data-testid=flow-medium]').first().getAttribute('aria-pressed')) === 'false');
  }
}
console.log('page errors:', errors.length ? errors : 'none');
await browser.close();
process.exit(checks.every(Boolean) && !errors.length ? 0 : 1);
