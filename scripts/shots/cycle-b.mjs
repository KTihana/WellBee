// Cycle phase B part 2: pattern insights card + phase tips in Nutrition / Fitness / Sleep / Skincare. HEADLESS ONLY.
// Usage: [BROWSER=webkit] node scripts/shots/cycle-b.mjs [phone|desktop] [light|night] [en|hr] [empty]
// Seeds 6 cycles of 28 days (today = day 19, luteal), headache around day 26-28 and cramps on day 1-2 in most cycles, and ~170 nights that are 50 min shorter in the luteal phase.
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en', stage = 'full'] = process.argv.slice(2);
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
await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
const PIN = '246810';
const pin = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'mono' ? '?theme=mono' : '';
await page.goto(`http://localhost:3000/${q}#/cycle`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);

if (stage !== 'empty') {
  await page.evaluate(async (stage) => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const today = dayKey();
    const latest = stage === 'today' ? 24 : 18; // day 25 (heads-up) / day 19
    const starts = []; for (let i = 0; i < 6; i++) starts.push(latest + 28 * i);
    const abs = (o) => addDays(today, -o);
    for (const o of starts) await logService('periods').create({ start: abs(o), end: addDays(abs(o), 4) });
    // symptoms: cramps day 1-2 (5 cycles), headache day 26-28 (4 of the finished cycles), bloating once
    for (const [i, o] of starts.entries()) {
      const s = abs(o);
      if (i > 0 || true) await logService('cycleDays').create({ date: s, flow: 3, symptoms: i < 5 ? ['cramps'] : [] });
      if (i >= 1 && i <= 4) await logService('cycleDays').create({ date: addDays(s, 25 + (i % 3)), symptoms: ['headache'] });
    }
    await logService('cycleDays').create({ date: addDays(abs(starts[2]), 12), symptoms: ['bloating'] });
    // nights: wake dates for the last 160 days, 50 min shorter in the luteal phase (eve day 16..28), quality 3 vs 4
    for (let k = 1; k <= 160; k++) {
      const wake = addDays(today, -k);
      const eve = addDays(wake, -1);
      const dayOfCycle = ((((latest + 28 * 7) - k + 1) % 28) + 28) % 28 || 28; // eve's cycle day (approx; the cycle repeats every 28 days)
      const eveDay = (((-(k + 1) + latest) % 28) + 28) % 28 + 1;
      const luteal = eveDay >= 17;
      const dur = luteal ? 400 + (k % 3) * 10 : 450 + (k % 3) * 10;
      await logService('sleepLog').create({ date: wake, bedTime: '23:00', wakeTime: '06:40', durationMin: dur, quality: luteal ? (k % 2 ? 3 : 2) : (k % 2 ? 4 : 5) });
    }
  }, stage);
  await page.waitForTimeout(1200);
}
const shot = async (name) => { const f = path.join(OUT, `cyclebp2-${name}-${form}-${theme}-${lang}${process.env.BROWSER === 'webkit' ? '-webkit' : ''}-${ts()}.png`); await page.screenshot({ path: f, fullPage: true }); console.log('SHOT', f); };
const go = async (hash) => { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(1200); };
const overflow = async (name) => check(`no horizontal scroll (${name})`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

if (stage === 'today') {
  await go('#/');
  const hu = page.locator('[data-testid=checkin-headsup]');
  check('heads-up on Today', await hu.count() === 1, await hu.textContent().catch(() => ''));
  await hu.scrollIntoViewIfNeeded().catch(() => {}); await shot('today-headsup'); await overflow('today');
  const box = () => hu.evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.height * 10) / 10, Math.round(r.width * 10) / 10, Math.round(r.top + scrollY), document.documentElement.scrollHeight]; });
  const before = await box();
  await page.locator('[data-testid=headsup-ok]').click(); await page.waitForTimeout(400);
  check('card stays in place after OK (same box, page height)', await hu.count() === 1 && JSON.stringify(await box()) === JSON.stringify(before), JSON.stringify([before, await box()]));
  check('OK is greyed out', await page.locator('[data-testid=headsup-ok]').isDisabled());
  await shot('today-headsup-ok');
  await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
  check('gone on the next visit (reload)', await page.locator('[data-testid=checkin-headsup]').count() === 0);
} else if (stage === 'empty') {
  check('no patterns card without data', await page.locator('[data-testid=cycle-patterns]').count() === 0);
  for (const [tab, hash] of [['nutrition', '#/nutrition/diary'], ['fitness', '#/fitness'], ['sleep', '#/sleep'], ['skincare', '#/skincare']]) { await go(hash); check(`no tip without data (${tab})`, await page.locator(`[data-testid=phase-tip-${tab}]`).count() === 0); }
} else {
  await go('#/cycle');
  const card = page.locator('[data-testid=cycle-patterns]');
  check('patterns card', await card.count() === 1);
  const items = await page.locator('[data-testid=pattern-item]').evaluateAll((els) => els.map((e) => `${e.dataset.symptom}:${e.dataset.strength}:${e.textContent}`));
  console.log(items);
  check('at most 3 symptom patterns', items.length >= 1 && items.length <= 3);
  check('headache pattern present', items.some((s) => s.startsWith('headache')));
  check('sleep by phase line', await page.locator('[data-testid=pattern-sleep]').count() === 1, await page.locator('[data-testid=pattern-sleep]').textContent().catch(() => ''));
  await card.scrollIntoViewIfNeeded(); await shot('cycle-patterns'); await overflow('cycle');
  await page.locator('[data-testid=patterns-why-toggle]').click(); await page.waitForTimeout(250); await shot('cycle-patterns-why');
  for (const [tab, hash] of [['nutrition', '#/nutrition/diary'], ['fitness', '#/fitness'], ['sleep', '#/sleep'], ['skincare', '#/skincare']]) {
    await go(hash);
    const tip = page.locator(`[data-testid=phase-tip-${tab}]`);
    check(`tip on ${tab}`, await tip.count() === 1);
    await tip.scrollIntoViewIfNeeded().catch(() => {});
    await shot(`tip-${tab}`); await overflow(tab);
    await page.locator(`[data-testid=phase-tip-why-${tab}]`).click(); await page.waitForTimeout(250);
    check(`why shows evidence on ${tab}`, await tip.locator('.dna-badge').count() === 1);
    await shot(`tip-${tab}-why`);
  }
}
console.log('page errors:', errors.length ? errors : 'none');
await browser.close();
process.exit(checks.every(Boolean) && !errors.length ? 0 : 1);
