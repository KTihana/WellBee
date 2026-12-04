// Phase-aware plan + Past cycles shots. HEADLESS ONLY. Usage: [BROWSER=webkit] node scripts/shots/cycle-plan.mjs [phone|desktop] [light|night] [en|hr] [stage]
// stages: luteal (Today, 3 days before the period: lighter workout) | heavy (Today, period day, flow 3, short night: lighter + wind-down + iron idea) | keep (heavy, taps Keep original) | history (#/cycle/history) | link (Cycle page link)
// stages: page (default; day 19 of a 28-day cycle, history seeded) | empty | prompt (Today, 2 days before the period) | period (Today during the period, log card)
//         | sheet (day sheet from the strip) | why (tips with Why? open) | flow (taps the log and checks it saves) | late (period late)
//         | flags (irregular + heavy + pain flags card, Why? open) | missed (no period for 70 days) | ended (period ended today: Edit period)
//         | cal-off | cal-month | cal-mood (+ Mood on) | cal-week | cal-day (Calendar #/calendar with the Period toggle; cal-off leaves it off)
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en', stage = 'luteal'] = process.argv.slice(2);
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
const route = stage === 'history' ? '#/cycle/history' : stage === 'link' ? '#/cycle' : '#/';
await page.goto(`http://localhost:3000/${q}${route}`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);


const LATEST = { luteal: 25, heavy: 2, keep: 2, 'heavy-why': 2, history: 18, link: 18 }[stage];
await page.evaluate(async ({ latest, open, stage }) => {
  const { logService } = await import('/src/lib/log/index.ts');
  const { addDays } = await import('/src/lib/recurrence.ts');
  const { dayKey } = await import('/src/features/water/water.ts');
  const today = dayKey();
  const gaps = [28, 29, 27, 28];
  let off = latest; const starts = [off];
  for (const g of gaps) { off += g; starts.push(off); }
  for (const [i, o] of starts.entries()) { const start = addDays(today, -o); await logService('periods').create(i === 0 && open ? { start } : { start, end: addDays(start, 4) }); }
  const prev = addDays(today, -starts[1]);
  await logService('cycleDays').create({ date: prev, flow: 3, symptoms: ['cramps', 'low-energy'] });
  await logService('cycleDays').create({ date: addDays(prev, 1), flow: 4, symptoms: ['cramps', 'bloating'] });
  await logService('cycleDays').create({ date: addDays(prev, 12), symptoms: ['bloating', 'headache'] });
  const p2 = addDays(today, -starts[2]);
  await logService('cycleDays').create({ date: p2, flow: 2, symptoms: ['cramps', 'breakouts', 'poor-sleep'] });
  await logService('cycleDays').create({ date: addDays(p2, 2), flow: 1, symptoms: ['cramps'] });
  if (stage === 'history' || stage === 'link') return;
  const rule = { kind: 'everyNDays', startDate: addDays(today, -3), interval: 1 };
  await logService('calendarItems').create({ title: 'Strength training, 45 min', type: 'workout', time: '18:00', recurrence: rule });
  await logService('calendarItems').create({ title: 'Retinol night', type: 'skincare', time: '21:00', recurrence: rule });
  await logService('calendarItems').create({ title: 'Vitamin D', type: 'supplement', time: '08:00', recurrence: rule });
  if (stage === 'luteal') return;
  const wd = await logService('routines').create({ kind: 'custom', name: 'Wind-down', source: 'wellbee', defaultTime: '22:00', steps: [{ id: 'wd1', title: 'Lights low' }, { id: 'wd2', title: 'Breathing', durationSec: 180, exerciseRef: 'calm:breathing' }] });
  await logService('calendarItems').create({ title: 'Wind-down', type: 'custom', time: '22:00', routineId: wd.record.id, recurrence: rule });
  await logService('cycleDays').create({ date: today, flow: 3, symptoms: ['cramps'] });
  await logService('sleepLog').create({ date: today, bedTime: '00:10', wakeTime: '06:10', durationMin: 360, quality: 2 });
}, { latest: LATEST, open: stage === 'heavy' || stage === 'heavy-why' || stage === 'keep', stage });
await page.waitForTimeout(1200);
const shot = async (name) => { const f = path.join(OUT, `cycleplan-${name}-${form}-${theme}-${lang}${process.env.BROWSER === 'webkit' ? '-webkit' : ''}-${ts()}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('SHOT', f); };
const overflow = async (name) => check(`no horizontal scroll (${name})`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
const cnt = (sel) => page.locator(sel).count();

if (stage === 'luteal') {
  check('lighter note', await cnt('[data-testid=plan-note-lighter]') === 1);
  check('no iron idea', await cnt('[data-testid=plan-idea]') === 0);
  check('no wind-down note', await cnt('[data-testid=plan-note-windDown]') === 0);
  await page.locator('[data-testid=plan-why-lighter]').click(); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector('[data-testid=your-plan]')?.scrollIntoView({ block: 'start' }));
  await shot('luteal-why'); await overflow('today');
} else if (stage === 'heavy' || stage === 'heavy-why' || stage === 'keep') {
  check('lighter note', await cnt('[data-testid=plan-note-lighter]') === 1);
  check('wind-down note', await cnt('[data-testid=plan-note-windDown]') === 1);
  check('iron idea', await cnt('[data-testid=plan-idea]') === 1);
  if (stage === 'heavy-why') { await page.locator('[data-testid=plan-why-windDown]').click(); await page.locator('[data-testid=plan-why-ironMeal]').click(); await page.waitForTimeout(300); }
  if (stage === 'heavy') check('Why? collapsed by default', await cnt('.plan__why') === 0);
  await page.evaluate(() => document.querySelector('[data-testid=your-plan]')?.scrollIntoView({ block: 'start' }));
  await shot(stage); await overflow('today');
  if (stage === 'keep') {
    await page.locator('[data-testid=plan-keep-lighter]').click(); await page.waitForTimeout(400);
    check('kept original', await cnt('[data-testid=plan-note-lighter]') === 0 && (await page.locator('.plan__title', { hasText: 'Strength training' }).count()) === 1);
    await shot('keep-after');
    await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
    const lock = await page.locator('.keypad__key').count();
    if (lock) { await pin(); }
    await page.waitForTimeout(800);
    check('kept after reload (same day)', await cnt('[data-testid=plan-note-lighter]') === 0);
  }
} else if (stage === 'history') {
  check('summary', await cnt('[data-testid=hist-summary]') === 1);
  check('cards', await cnt('[data-testid=hist-card]') === 5, String(await cnt('[data-testid=hist-card]')));
  await shot('history'); await overflow('history');
  await page.locator('[data-testid=hist-card]').nth(1).locator('button').click(); await page.waitForTimeout(500);
  check('day sheet opens', await cnt('.sheet [data-testid=daylog]') === 1);
  await shot('history-edit');
} else if (stage === 'link') {
  await page.locator('[data-testid=cycle-history-link]').scrollIntoViewIfNeeded(); await shot('link');
  await page.locator('[data-testid=cycle-history-link]').click(); await page.waitForTimeout(600);
  check('history route', page.url().endsWith('#/cycle/history') && await cnt('[data-testid=hist-summary]') === 1);
}
console.log('page errors:', errors.length ? errors : 'none');
await browser.close();
process.exit(checks.every(Boolean) && !errors.length ? 0 : 1);
