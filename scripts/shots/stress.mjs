// Stress e2e + screenshots. HEADLESS ONLY. Usage: node scripts/shots/stress.mjs [chromium|webkit|both] [matrix|quick]
//  matrix (default): phone light, phone night, desktop light (+ phone HR in chromium). quick: phone light only.
//  Per config: empty (Today with no data: tap flow mood -> stress -> clear, checks the saved entry), seeded (30 days of moods with stress,
//  sleep, workouts, cycle, steps, coffee, busy calendar days: Today, Calendar Month/Day with Mood on and the patterns card), nudge (stress >= 3 and a
//  "helped before" history -> the Breathe nudge offers that exercise), better (look-around run, "Feel better?" Yes saves helped).
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [which = 'both', mode = 'matrix'] = process.argv.slice(2);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
await mkdir(OUT, { recursive: true });
const ts = () => new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14).replace(/^(\d{8})(\d{6})$/, '$1-$2');
let failed = 0;
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${extra}`); };

const seed = async (page, { moods = true } = {}) => {
  await page.evaluate(async ({ moods }) => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const today = dayKey();
    const colour = '#ffd66b';
    const C = (s, x) => logService(s).create(x);
    await C('periods', { start: addDays(today, -45), end: addDays(today, -41) });
    await C('periods', { start: addDays(today, -17), end: addDays(today, -13) });
    for (let i = 30; i >= 1; i--) {
      const date = addDays(today, -i);
      const short = i % 3 === 0;
      const lateLuteal = i >= 18 && i <= 24;
      const busy = i % 5 === 0;
      await C('sleepLog', { date, durationMin: short ? 330 : 465, quality: short ? 2 : 4 });
      if (moods) {
        const low = short || lateLuteal ? i % 2 === 0 || lateLuteal : i % 11 === 0;
        const mood = low ? (i % 4 === 0 ? 'rough' : 'low') : ['great', 'good', 'okay', 'good'][i % 4];
        const stress = low ? (busy ? 4 : 3) : i % 4 === 1 ? 1 : 2;
        await C('moodLog', { date, time: '20:00', mood, colour, stress, tags: low && busy ? ['work', 'money'] : stress >= 3 ? ['family'] : [] });
      }
      if (i % 4 === 1) await C('workouts', { date, durationMin: 40, kind: 'strength', title: 'Strength', exercises: [] });
      await C('activityLog', { date, steps: i % 4 === 1 ? 9500 : 4200, source: 'manual' });
      if (i % 3 !== 0) await C('foodLog', { date, time: '17:30', meal: 'snack', name: 'Coffee', grams: 200 });
      if (busy) for (const n of [1, 2, 3, 4]) await C('calendarItems', { title: `Task ${n}`, type: 'custom', time: `${8 + n}:00`, recurrence: { kind: 'once', startDate: date } });
    }
    await C('calendarItems', { title: 'Morning walk', type: 'workout', time: '07:30', recurrence: { kind: 'weekdays', startDate: addDays(today, -40), days: [1, 3, 5] } });
  }, { moods });
  await page.waitForTimeout(900);
};

async function run(name, browserType, { form, theme, lang }) {
  const phone = form === 'phone';
  const browser = await browserType.launch({ headless: true });
  const tag = `${name}-${form}-${theme}-${lang}`;
  const errors = [];
  const newPage = async () => {
    const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone && name === 'chromium', deviceScaleFactor: 2 }); // fresh storage per stage
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
    return page;
  };
  const q = theme === 'mono' ? '?theme=mono' : '';
  const open = async (page, hash) => {
    await page.goto(`http://localhost:3000/${q}#${hash}`, { waitUntil: 'networkidle' });
    const PIN = '246810';
    const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
    if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
    const later = page.locator('[data-testid=setup-later]');
    if (await later.waitFor({ timeout: 2000 }).then(() => true, () => false)) await later.click();
    await page.waitForTimeout(500);
  };
  const go = async (page, hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(700); };
  const shot = async (page, label, { el } = {}) => {
    const f = path.join(OUT, `stress-${label}-${tag}-${ts()}.png`);
    if (el) { await page.evaluate((s) => document.querySelector(s)?.scrollIntoView({ block: 'center' }), el); await page.waitForTimeout(200); }
    await page.screenshot({ path: f, fullPage: !el }); console.log('SHOT', f);
  };
  const overflow = async (page, label) => check(`${tag} no horizontal scroll (${label})`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  const moodRows = (page) => page.evaluate(async () => { const { logService } = await import('/src/lib/log/index.ts'); const { dayKey } = await import('/src/features/water/water.ts'); return (await logService('moodLog').list(dayKey())).filter((m) => !m.deletedAt); });

  // ---- empty + tap flow
  let page = await newPage();
  await open(page, '/');
  check(`${tag} stress faces disabled before a mood`, await page.locator('[data-testid=stress-3]').isDisabled());
  await shot(page, 'today-empty');
  await page.locator('[data-testid=checkin-mood] [data-testid=emoji-low]').click(); await page.waitForTimeout(600);
  check(`${tag} stress faces enabled after the mood tap`, await page.locator('[data-testid=stress-3]').isEnabled());
  await shot(page, 'mood-stress-row', { el: '[data-testid=checkin]' });
  { const bx = async (sel) => (await page.locator(sel).first().boundingBox()); const m = await bx('[data-testid=checkin-mood] [data-testid=emoji-low]'), s = await bx('[data-testid=stress-3]');
    check(`${tag} stress faces same size as mood faces`, m && s && Math.abs(m.width - s.width) <= 1 && Math.abs(m.height - s.height) <= 1, JSON.stringify([m && [m.width, m.height], s && [s.width, s.height]])); }
  await shot(page, 'stress-inline', { el: '[data-testid=checkin]' });
  await page.locator('[data-testid=stress-4]').click(); await page.waitForTimeout(600);
  let rows = await moodRows(page);
  check(`${tag} stress saved on the same entry`, rows.length === 1 && rows[0].stressLevel === 4, JSON.stringify(rows.map((r) => [r.mood, r.stressLevel])));
  check(`${tag} breathe suggestion at stress High (4)`, await page.locator('[data-testid=mood-breathe-start]').isVisible());
  rows = await moodRows(page);
  await overflow(page, 'today-flow');
  await page.locator('[data-testid=checkin-mood] [data-testid=emoji-good]').click(); await page.waitForTimeout(600);
  rows = await moodRows(page);
  const latest = rows.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt)).at(-1);
  check(`${tag} changing the mood keeps the stress`, latest.mood === 'good' && latest.stressLevel === 4, JSON.stringify([latest.mood, latest.stressLevel]));
  await page.locator('[data-testid=stress-4]').click(); await page.waitForTimeout(600);
  rows = await moodRows(page);
  check(`${tag} tapping the level again clears it`, rows.sort((a, b) => (a.time ?? '').localeCompare(b.time ?? '') || a.createdAt.localeCompare(b.createdAt)).at(-1).stressLevel == null);
  await page.locator('[data-testid=stress-2]').click(); await page.waitForTimeout(500);
  await page.close();

  // ---- seeded: Today, Calendar month + day
  page = await newPage();
  await open(page, '/');
  await seed(page);
  await go(page, '/calendar'); await go(page, '/');
  await page.locator('[data-testid=checkin-mood] [data-testid=emoji-low]').click(); await page.waitForTimeout(500);
  await page.locator('[data-testid=stress-4]').click(); await page.waitForTimeout(700);
  check(`${tag} Today link says Patterns`, /pattern|obrasc/i.test(await page.locator('[data-testid=mood-see-calendar]').textContent()), await page.locator('[data-testid=mood-see-calendar]').textContent());
  await shot(page, 'today-seeded');
  await overflow(page, 'today-seeded');
  await page.locator('[data-testid=mood-see-calendar]').click(); await page.waitForTimeout(900);
  check(`${tag} link opens the Calendar with Mood on`, (await page.locator('[data-testid=cal-mood-toggle]').getAttribute('aria-pressed')) === 'true' && page.url().includes('mood=1'));
  const n = await page.locator('[data-testid=mood-pattern]').count();
  check(`${tag} 1-3 pattern lines`, n >= 1 && n <= 3, String(n));
  console.log('PATTERNS', JSON.stringify(await page.locator('[data-testid=mood-pattern]').allTextContents()));
  await page.waitForTimeout(6500); await shot(page, 'cal-month-patterns');
  await page.locator('[data-testid=mood-patterns-why-toggle]').click(); await page.waitForTimeout(300);
  check(`${tag} Why? shows the method`, await page.locator('[data-testid=mood-patterns-why]').count() === 1);
  await shot(page, 'cal-month-patterns-why', { el: '[data-testid=mood-patterns]' });
  await overflow(page, 'cal-month');
  const legendAbove = await page.evaluate(() => { const l = document.querySelector('[data-testid=mood-legend]').getBoundingClientRect(); const p = document.querySelector('[data-testid=mood-patterns]').getBoundingClientRect(); return p.top >= l.bottom; });
  check(`${tag} patterns card is below the mood legend`, legendAbove);
  await page.locator('[data-testid=view-day]').click(); await page.waitForTimeout(600);
  check(`${tag} day view shows the stress row in the mood picker`, await page.locator('[data-testid=cal-mood-picker] [data-testid=stress-row]').count() === 1);
  await shot(page, 'cal-day');
  await overflow(page, 'cal-day');
  await page.close();

  // ---- nudge: stress >= 3 today, calm history says grounding helps
  page = await newPage();
  await open(page, '/');
  await page.evaluate(async () => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const today = dayKey();
    await logService('moodLog').create({ date: today, time: '09:00', mood: 'okay', colour: '#ccc', stress: 3, tags: ['work'] });
    for (const h of [true, true, false]) await logService('calmLog').create({ date: today, time: '08:00', kind: 'grounding', durationSec: 60, helped: h });
    await logService('calmLog').create({ date: today, time: '08:10', kind: 'breathing', pattern: 'calm', durationSec: 60, helped: false });
    localStorage.removeItem('wellbee-calm-nudge');
  });
  await go(page, '/calendar'); await go(page, '/');
  check(`${tag} stress nudge shown`, await page.locator('[data-testid=calm-nudge]').count() === 1);
  check(`${tag} nudge says what helped before`, await page.locator('[data-testid=calm-nudge-helped]').count() === 1, await page.locator('[data-testid=calm-nudge]').textContent());
  await shot(page, 'nudge', { el: '[data-testid=calm-nudge]' });
  await page.locator('[data-testid=calm-nudge] .ui-btn--primary').click(); await page.waitForTimeout(700);
  check(`${tag} sheet preselects grounding`, (await page.locator('[data-testid=calm-opt-grounding]').getAttribute('aria-checked')) === 'true');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await go(page, '/calendar'); await go(page, '/');
  check(`${tag} at most once a day (hidden after Start)`, await page.locator('[data-testid=calm-nudge]').count() === 0);
  await page.close();

  // ---- better: finish a look-around, answer "Feel better?"
  page = await newPage();
  await open(page, '/');
  await page.evaluate(async () => { // a stressed day and look-around has helped twice: the nudge opens it
    const { logService } = await import('/src/lib/log/index.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const date = dayKey();
    await logService('moodLog').create({ date, time: '09:00', mood: 'okay', colour: '#ccc', stress: 4, tags: [] });
    for (const h of [true, true]) await logService('calmLog').create({ date, time: '08:00', kind: 'lookAround', durationSec: 5, helped: h });
  });
  await go(page, '/calendar'); await go(page, '/');
  await page.locator('[data-testid=calm-nudge] .ui-btn--primary').click(); await page.waitForTimeout(700);
  await page.locator('[data-testid=calm-start]').click();
  await page.locator('.calm-run__cta:not([disabled])').waitFor({ timeout: 9000 });
  await page.locator('.calm-run__cta').click(); await page.waitForTimeout(500);
  check(`${tag} Feel better? shown`, await page.locator('[data-testid=calm-better-yes]').count() === 1);
  await shot(page, 'calm-done');
  await page.locator('[data-testid=calm-better-yes]').click(); await page.waitForTimeout(800);
  const calm = await page.evaluate(async () => { const { logService } = await import('/src/lib/log/index.ts'); return (await logService('calmLog').list()).filter((c) => !c.deletedAt); });
  check(`${tag} one tap saved helped=true with the session`, calm.length === 3 && calm.every((c) => c.helped === true), JSON.stringify(calm.map((c) => [c.kind, c.helped])));
  await page.close();

  check(`${tag} no page errors`, errors.length === 0, errors.join(' | '));
  await browser.close();
}

const engines = which === 'both' ? [['chromium', chromium], ['webkit', webkit]] : [[which, which === 'webkit' ? webkit : chromium]];
for (const [name, type] of engines) {
  const configs = mode === 'quick' ? [{ form: 'phone', theme: 'light', lang: 'en' }] : [{ form: 'phone', theme: 'light', lang: 'en' }, { form: 'phone', theme: 'mono', lang: 'en' }, { form: 'desktop', theme: 'light', lang: 'en' }, ...(name === 'chromium' ? [{ form: 'phone', theme: 'light', lang: 'hr' }] : [])];
  for (const c of configs) await run(name, type, c);
}
console.log(failed ? `\n${failed} CHECK(S) FAILED` : '\nALL CHECKS PASSED');
process.exit(failed ? 1 : 0);
