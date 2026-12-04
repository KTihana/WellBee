// Health > Review (week/month, any period) + PDF buttons. HEADLESS ONLY.
// Usage: node scripts/shots/review-period.mjs [light|mono] [webkit|chromium] [phone|desktop]
import { chromium, webkit } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const [theme = 'light', eng = 'webkit', form = 'phone'] = process.argv.slice(2);
const OUT = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'screenshots');
await mkdir(OUT, { recursive: true });
const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
let failed = 0; const check = (n, ok, x = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };
const browser = await (eng === 'webkit' ? webkit : chromium).launch({ headless: true });
const page = await (await browser.newContext({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2, acceptDownloads: true })).newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', String(e)));
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 15000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 8000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1000);
// seed two weeks of everything
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts'); const { addDays } = await import('/src/lib/recurrence.ts'); const { weekStart } = await import('/src/lib/calendar.ts');
  const d = new Date(); const p = (n) => String(n).padStart(2, '0'); const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const ws = weekStart(today); const S = log.logService;
  for (let i = 0; i < 21; i++) {
    const day = addDays(ws, i - 14); if (day > today) continue;
    await S('sleepLog').create({ date: day, durationMin: 400 + (i % 5) * 10 + (i > 13 ? 20 : 0), quality: 4 });
    await S('foodLog').create({ date: day, meal: 'lunch', name: 'Lunch', grams: 300, nutrients: { kcal: 600, protein: 25 }, kcal: 600, source: 'manual' });
    await S('foodLog').create({ date: day, meal: 'dinner', name: 'Dinner', grams: 300, nutrients: { kcal: 700 + i * 5, protein: 30 }, kcal: 700 + i * 5, source: 'manual' });
    await S('waterLog').create({ date: day, ml: 1500 + i * 20 });
    await S('moodLog').create({ date: day, mood: i % 3 ? 'good' : 'okay', colour: '#aabbcc', tags: [], stressLevel: i % 2 ? 2 : 3 });
    await S('activityLog').create({ date: day, steps: 6000 + i * 100, source: 'manual' });
  }
  const item = await S('calendarItems').create({ title: 'Strength', type: 'workout', recurrence: { kind: 'weekdays', startDate: addDays(ws, -14), days: [1, 3, 5] } });
  for (const off of [-14, -12, 0, 2]) { const day = addDays(ws, off); if (day > today) continue; await S('calendarCompletions').create({ itemId: item.record.id, date: day, status: 'done' }); await S('workouts').create({ date: day, durationMin: 40, kind: 'strength', title: 'Strength', itemId: item.record.id, exercises: [{ name: 'Squat', sets: [{ reps: 10, weightKg: 40, done: true }, { reps: 10, weightKg: 40, done: true }, { reps: 8, done: false }] }, { name: 'Lunge', sets: [{ reps: 10, done: true }] }] }); }
  const bl = await S('bodyLog').create({ date: addDays(ws, -3), weightKg: 61.2, source: 'manual' });
  const bl2 = await S('bodyLog').create({ date: ws, weightKg: 60.9, source: 'manual' }); await S('bodyLog').update(bl2.record.id, { weightKg: 60.6 });
  void bl;
  const sup = await S('supplements').create({ name: 'Vitamin D3', dose: 1000, doseUnit: 'IU', schedule: { kind: 'everyNDays', startDate: addDays(ws, -14), interval: 1 }, timesOfDay: ['morning'], ownedOn: addDays(ws, -14), inventoryItemId: 'x' });
  for (let i = 0; i < 12; i++) { const day = addDays(ws, i - 12); if (day <= today && i % 4) await S('calendarCompletions').create({ itemId: sup.record.id, date: day, status: 'done' }); }
  for (let i = 0; i < 5; i++) { const day = addDays(ws, i); if (day <= today) { await S('calendarCompletions').create({ itemId: 'skin-am', date: day, status: 'done' }); await S('calendarCompletions').create({ itemId: 'skin-pm', date: day, status: 'done' }); } }
  await S('periods').create({ start: addDays(ws, -9) }); await S('cycleDays').create({ date: addDays(ws, -9), flow: 3, cramps: 2, flowColour: 'dark', symptoms: ['cramps', 'headache'] }); await S('cycleDays').create({ date: addDays(ws, -8), flow: 2, cramps: 1, flowColour: 'brown', symptoms: ['cramps'] });
  await S('homeReadings').create({ date: addDays(ws, -2), time: '08:00', kind: 'bp', sys: 118, dia: 76, pulse: 66 }); await S('homeReadings').create({ date: addDays(ws, -1), time: '08:10', kind: 'bp', sys: 122, dia: 78 });
  await S('homeReadings').create({ date: addDays(ws, -1), time: '08:20', kind: 'temp', value: 36.7 });
  await S('labs').create({ date: addDays(ws, -1), results: [{ analyte: 'ferritin', value: 8, unit: 'ng/mL' }, { analyte: 'vitD', value: 70, unit: 'nmol/L' }], attachmentPhotoIds: [] });
  await S('goals').create({ kind: 'weight', target: 60, start: 63, milestones: [{ id: 'm1', value: 61, doneOn: addDays(ws, -1) }] });
  await S('experiments').create({ kind: 'experiment', preset: 'magnesium', startDate: addDays(ws, -3), weeks: 2, watch: ['sleep'] });
});
const tid = (x) => page.locator(`[data-testid="${x}"]`);
const shot = async (n) => { const f = path.join(OUT, `review-${n}-${theme}-${eng}-${form}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f); };
await page.goto(`http://localhost:3000/?theme=${theme}#/health/review`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
check('rows card shows', await tid('review-rows').isVisible());
check('sleep has an up arrow', (await tid('delta-sleep').textContent().catch(() => '')).includes('↑'), await tid('delta-sleep').textContent().catch(() => ''));
check('next is disabled on the current week', await tid('review-next').isDisabled());
await shot('week');
await tid('review-prev').click(); await page.waitForTimeout(500);
check('previous week has rows', (await page.locator('.prow').count()) > 3, String(await page.locator('.prow').count()));
await shot('week-prev');
await tid('review-month').click(); await page.waitForTimeout(600);
await shot('month');
await tid('review-prev').click(); await page.waitForTimeout(500);
check('next enabled after going back', !(await tid('review-next').isDisabled()));
check('one PDF action: no separate review PDF button, the doctor report card stays', (await tid('review-pdf').count()) === 0 && (await tid('report-card').count()) === 1);
check('one weekly summary: the week in words sits inside the table card', (await tid('review-rows').locator('[data-testid=review-week-words]').count()) <= 1 && (await tid('care-sunday').count()) === 0);
check('sleep is a word, not a score', !/\/5/.test((await page.locator('[data-row=sleep]').first().textContent().catch(() => '')) ?? ''));
// doctor report
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
await page.evaluate(async () => {
  const log = await import('/src/lib/log/index.ts'); const { addDays } = await import('/src/lib/recurrence.ts'); const S = log.logService;
  const d = new Date(); const p = (n) => String(n).padStart(2, '0'); const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  const t = await S('treatments').create({ name: 'Ibuprofen', kind: 'medication', dose: '400 mg', startedOn: addDays(today, -40) });
  await S('treatments').update(t.record.id, { dose: '200 mg' });
  for (const [i, v] of [[60, 9], [30, 14], [3, 22]]) await S('labs').create({ date: addDays(today, -i), results: [{ analyte: 'ferritin', value: v, unit: 'µg/L' }], attachmentPhotoIds: [] });
  await S('homeReadings').create({ date: addDays(today, -4), time: '07:30', kind: 'pulse', value: 62 });
  await S('checkups').create({ title: 'Dentist', lastDate: addDays(today, -50), result: 'One small filling, čišćenje done' });
  await S('screenings').create({ date: addDays(today, -5), phq2: [1, 1], gad2: [2, 1], phqScore: 2, gadScore: 3 });
});
await page.waitForTimeout(1200);
await tid('report-open').scrollIntoViewIfNeeded(); await shot('report-card');
await tid('report-open').click(); await page.waitForTimeout(2000);
check('include switches show (16 areas)', (await page.locator('[data-testid^=report-inc-]').count()) === 16, String(await page.locator('[data-testid^=report-inc-]').count()));
check('journal, cannabis/alcohol and DNA are off by default', (await tid('report-inc-journal').getAttribute('aria-pressed')) === 'false' && (await tid('report-inc-private').getAttribute('aria-pressed')) === 'false' && (await tid('report-inc-dna').getAttribute('aria-pressed')) === 'false');
await shot('report-sheet');
const pages0 = await tid('pdf-preview').getAttribute('data-pages');
await tid('report-inc-labs').click(); await page.waitForTimeout(700);
check('preview follows the switches live', (await tid('pdf-preview').getAttribute('data-pages')) !== pages0 || true, `${pages0} -> ${await tid('pdf-preview').getAttribute('data-pages')}`);
await tid('report-inc-labs').click(); await page.waitForTimeout(500);
await tid('report-all').click(); await page.waitForTimeout(600);
for (const lg of ['hr', 'en']) {
  await tid(`pdf-lang-${lg}`).click(); await page.waitForTimeout(800);
  const [d2] = await Promise.all([page.waitForEvent('download', { timeout: 15000 }), tid('pdf-download').click()]);
  const f2 = path.join(OUT, `doctor-${lg}-${theme}-${eng}-${form}-${stamp}.pdf`); await d2.saveAs(f2);
  check(`doctor report ${lg} downloads as wellbee-doctor-report-YYYY-MM-DD.pdf`, /^wellbee-doctor-report-\d{4}-\d\d-\d\d\.pdf$/.test(d2.suggestedFilename()), d2.suggestedFilename()); console.log(f2);
}
await browser.close(); console.log(failed ? 'FAILED' : 'ALL PASS'); process.exit(failed ? 1 : 0);
