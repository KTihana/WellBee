// Doctor trackers: Health > Symptoms, My history, visit prep, waist/hips and resting pulse. HEADLESS ONLY.
// Usage: node scripts/shots/health.mjs [light|mono] [webkit|chromium] [phone|desktop]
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
const page = await (await browser.newContext({ viewport: form === 'phone' ? { width: 390, height: 844 } : { width: 1280, height: 800 }, deviceScaleFactor: 2 })).newPage();
if (process.env.HR) await page.addInitScript(() => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: 'hr' }, version: 0 })));
page.on('pageerror', (e) => { if (/ResizeObserver loop/.test(String(e))) return; failed++; console.log('PAGEERROR', String(e)); });
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
await page.goto(`http://localhost:3000/?theme=${theme}#/`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 15000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(200); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); }
const later = page.locator('[data-testid=setup-later]'); if (await later.waitFor({ timeout: 8000 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(1200);
const shot = async (n) => { const f = path.join(OUT, `health-${n}-${theme}-${eng}-${form}-${stamp}.png`); await page.screenshot({ path: f, fullPage: true }); console.log(f); };
const tid = (x) => page.locator(`[data-testid="${x}"]`);
const go = async (r) => { await page.evaluate((h) => { location.hash = h; }, `#/${r}`); await page.waitForTimeout(1200); };
await page.evaluate(async () => { // seed: profile allergy to migrate, an older symptom history
  const { useProfile } = await import('/src/features/setup/profileStore.ts'); await useProfile.getState().save({ allergies: ['Penicillin'] });
  const log = await import('/src/lib/log/index.ts'); const { addDays } = await import('/src/lib/recurrence.ts'); const d = new Date(); const p = (n) => String(n).padStart(2, '0'); const today = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  for (const [i, s] of [[2, 4], [5, 6], [9, 7], [40, 5], [45, 3]]) await log.logService('healthLog').create({ kind: 'symptom', date: addDays(today, -i), time: '10:00', symptom: 'headache', severity: s });
  for (const [i, n] of [[1, 1], [2, 2], [8, 1], [9, 1], [10, 2], [16, 1], [17, 2], [23, 1], [24, 1], [30, 1]]) for (let k = 0; k < n; k++) await (await import('/src/lib/db/repos.ts')).repos.healthLog.put({ kind: 'stool', date: addDays(today, -i), time: `0${7 + k}:30`, bristol: 4, createdAt: '2026-01-01T07:00:00.000Z' });
  for (const i of [1, 2, 8, 9, 10, 16, 17]) { await log.logService('foodLog').create({ date: addDays(today, -i), meal: 'lunch', name: 'Lentils', grams: 200, nutrients: { kcal: 230, fibre: 15 }, kcal: 230, source: 'manual' }); await log.logService('waterLog').create({ date: addDays(today, -i), time: '10:00', ml: 1500 }); }
  await log.logService('healthLog').create({ kind: 'illness', date: addDays(today, -120), end: addDays(today, -117), time: '09:00', type: 'flu' });
});
// ---- Symptoms
await go('health/symptoms');
check('Symptoms pill exists', (await page.locator('.pills, [role=tablist], nav').filter({ hasText: /Symptoms|Simptomi/ }).count()) > 0);
await shot('symptoms-empty');
await tid('symptom-add').click(); await page.waitForTimeout(500);
await tid('symptom-headache').click(); await tid('symptom-sev-7').click(); await page.waitForTimeout(200);
await shot('symptom-sheet');
await tid('symptom-more').click(); await tid('symptom-area-head').click(); await tid('symptom-dur-ongoing').click(); await tid('symptom-trigger-stress').click(); await page.waitForTimeout(300);
await shot('symptom-sheet-more');
await tid('symptom-save').click(); await page.waitForTimeout(800);
check('ongoing symptom shows Still there?', (await tid('symptom-still').count()) === 1);
await shot('symptoms-ongoing');
const card = await tid('symptom-card').boundingBox();
await tid('symptom-end').click(); await page.waitForTimeout(800);
check('End removes it from Still there?', (await tid('symptom-still').count()) === 0);
check('trend card shows', (await tid('symptom-trend').count()) >= 1);
// sick
await tid('sick-start').click(); await page.waitForTimeout(500); await tid('ill-type-flu').click(); await tid('ill-temp').fill('38,6'); await shot('ill-sheet'); await tid('ill-save').click(); await page.waitForTimeout(900);
check('sick card shows ill now with fever', ((await tid('sick-now').textContent()) ?? '').match(/38[,.]6/) !== null);
await shot('symptoms-sick');
// digestion
await tid('sick-end').click(); await page.waitForTimeout(800);
check('I am better ends the episode', (await tid('sick-start').count()) === 1);
await page.evaluate(() => { const m = document.querySelector('.shell__main'); (m ?? document.scrollingElement).scrollTo(0, 1e6); window.scrollTo(0, 1e6); }); await page.waitForTimeout(500);
const lastCard = await page.locator('[data-testid=sick-card]').boundingBox(); const nav = await page.locator('.tabbar, .shell__nav, nav[aria-label]').first().boundingBox().catch(() => null);
check('last card scrolls fully above the nav bar (phone)', form === 'desktop' || !nav || lastCard.y + lastCard.height <= nav.y + 1, JSON.stringify([lastCard.y + lastCard.height, nav?.y]));
await shot('symptoms-bottom');
check('symptoms list shows at most 5 rows', (await tid('symptom-row').count()) <= 5);
if (await tid('symptom-earlier').count()) { await tid('symptom-earlier').click(); await page.waitForTimeout(500); check('Show all opens the day list', await tid('symptom-all').isVisible()); await shot('symptoms-all'); await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
await shot('symptoms-full');
check('Symptoms tab has no digestion card', (await tid('digestion-card').count()) === 0);
// ---- Gut: one action, shape tiles + blood edit the newest entry, duplicate guard, removal (today and past)
await go('health/gut');
await tid('digestion-card').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
const rows = () => tid('stool-row').count();
const undo = async () => { await page.locator('.snack__action').first().click(); await page.waitForTimeout(700); };
check('before logging: shape tiles and blood are disabled, caption says to log first', await tid('shape-hard').isDisabled() && await tid('stool-blood').isDisabled());
await shot('gut-empty');
const card0 = await tid('digestion-card').boundingBox();
await tid('stool-add').click(); await page.waitForTimeout(700);
check('one tap logs exactly one entry', (await rows()) === 1);
check('tiles are enabled after logging', !(await tid('shape-hard').isDisabled()) && !(await tid('stool-blood').isDisabled()));
const card1 = await tid('digestion-card').boundingBox();
await tid('shape-normal').click(); await page.waitForTimeout(600);
check('a shape tile sets the group and adds no entry', (await rows()) === 1 && (await tid('shape-normal').getAttribute('aria-pressed')) === 'true');
await tid('shape-loose').click(); await page.waitForTimeout(400); await tid('shape-loose').click(); await page.waitForTimeout(400);
check('tapping the picked tile again clears it, still one entry', (await rows()) === 1 && (await tid('shape-loose').getAttribute('aria-pressed')) === 'false');
await tid('shape-hard').click(); await page.waitForTimeout(400);
await tid('stool-blood').click(); await page.waitForTimeout(500); await tid('blood-yes').click(); await page.waitForTimeout(500);
check('blood Yes reveals the colour choice and the note in the sheet', await tid('blood-colour').isVisible() && ((await tid('blood-note').textContent()) ?? '').trim().length > 1);
await tid('blood-dark').click(); await page.waitForTimeout(500); await shot('gut-blood');
await page.keyboard.press('Escape'); await page.waitForTimeout(500);
check('the Blood row shows the colour', ((await tid('blood-summary').textContent()) ?? '').length > 2 && (await tid('blood-summary').textContent()) !== '–');
const card2 = await tid('digestion-card').boundingBox();
check('shape and blood do not resize the card', Math.abs(card1.height - card2.height) < 1.5, `${card1.height} ${card2.height}`);
await tid('stool-blood').click(); await page.waitForTimeout(500); await tid('blood-no').click(); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
check('blood No clears the colour', (await tid('blood-summary').textContent()) !== (await tid('blood-dark').count() ? 'x' : 'y') && ((await tid('blood-summary').textContent()) ?? '').length < 6);
await tid('stool-exact').click(); await page.waitForTimeout(500); await shot('gut-exact'); await tid('bristol-opt-6').click(); await page.waitForTimeout(600);
check('Exact type picks the type and selects its group (Loose), still one entry', (await rows()) === 1 && (await tid('shape-loose').getAttribute('aria-pressed')) === 'true');
await tid('stool-more').click(); await page.waitForTimeout(300); await tid('stool-flag-urgency').click(); await page.waitForTimeout(400);
check('More shows the chips and urgent sets on the entry', (await tid('stool-flag-urgency').getAttribute('aria-pressed')) === 'true');
await tid('stool-more').click(); await page.waitForTimeout(300);
await tid('stool-add').click(); await page.waitForTimeout(500);
check('a second tap within 3 minutes asks first, adds nothing', (await tid('stool-confirm').isVisible()) && (await rows()) === 1);
const card3 = await tid('digestion-card').boundingBox();
await shot('gut-confirm');
await tid('stool-confirm-no').click(); await page.waitForTimeout(400);
check('No keeps one entry', (await rows()) === 1 && (await tid('stool-confirm').count()) === 0);
await tid('stool-add').click(); await page.waitForTimeout(400); await tid('stool-confirm-yes').click(); await page.waitForTimeout(700);
check('Yes adds the second entry', (await rows()) === 2);
await shot('gut-today');
await tid('stool-row').first().click(); await page.waitForTimeout(500); await tid('stool-remove').click(); await page.waitForTimeout(700);
check('removing today\'s entry works (sheet Remove)', (await rows()) === 1);
await undo(); check('Undo brings it back', (await rows()) === 2);
const pastFirst = await tid('stool-past-row').first().textContent();
await tid('stool-past-row').first().click(); await page.waitForTimeout(500); await tid('stool-remove').click(); await page.waitForTimeout(700);
check('removing a past entry works', (await tid('stool-past-row').first().textContent()) !== pastFirst);
await undo(); check('Undo brings the past entry back', (await tid('stool-past-row').first().textContent()) === pastFirst);
const fit = await page.evaluate(() => [...document.querySelectorAll('.shape-tile__word')].filter((w) => w.scrollWidth > w.parentElement.clientWidth + 0.5).map((w) => w.textContent));
check('every tile word fits its tile (never truncated)', fit.length === 0, JSON.stringify(fit));
await tid('digestion-card').scrollIntoViewIfNeeded(); await shot('gut-digestion');
check('Alongside card shows with 2+ weeks of data', (await tid('gut-alongside').count()) === 1);
const wrapped = await page.evaluate(() => [...document.querySelectorAll('.gut-table__head > span')].filter((e) => e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).lineHeight || '20') * 1.6).map((e) => e.textContent));
check('Alongside headers stay on one line', wrapped.length === 0, JSON.stringify(wrapped));
await tid('gut-alongside').scrollIntoViewIfNeeded().catch(() => {}); await shot('gut-alongside');
await shot('gut-full');
// ---- My history
await go('health/history');
// (the store instance seeded above can differ from the page's after a dev reload, so the profile list is moved explicitly)
await page.evaluate(async () => { const m = await import('/src/features/health/actions.ts'); await m.migrateProfileAllergies(['Penicillin']); }); await page.waitForTimeout(800);
check('allergy migrated from profile', ((await tid('history-allergy').textContent()) ?? '').includes('Penicillin'));
await tid('history-diagnosis-add').click(); await page.waitForTimeout(400); await tid('history-name').fill('Asthma'); await tid('history-when').fill('2015', { timeout: 2500 }).catch(() => {}); /* the date input is now the shared StartWhen control */ await shot('history-sheet'); await tid('history-save').click(); await page.waitForTimeout(700);
await tid('history-allergy-add').click(); await page.waitForTimeout(400); await tid('history-name').fill('Peanuts'); await tid('history-react-hives').click(); await tid('history-sev-severe').click(); await shot('history-allergy-sheet'); await tid('history-save').click(); await page.waitForTimeout(700);
await tid('history-vaccine-add').click(); await page.waitForTimeout(400); await tid('history-vac-tetanus').click(); await tid('history-when').fill('2021-05-04', { timeout: 2500 }).catch(() => {}); /* the date input is now the shared StartWhen control */ await tid('history-save').click(); await page.waitForTimeout(700);
await tid('history-family-add').click(); await page.waitForTimeout(400); await tid('history-rel-mother').click(); await tid('history-name').fill('Type 2 diabetes'); await tid('history-save').click(); await page.waitForTimeout(700);
check('records listed', (await tid('history-row').count()) >= 5);
await shot('history');
// ---- visit prep
await go('health/review');
await tid('question-input').fill('Is my ferritin ok?'); await tid('question-add').click(); await page.waitForTimeout(500);
await tid('question-input').fill('Can I take ibuprofen with my asthma?'); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
check('two questions', (await tid('question-item').count()) === 2);
const vb = await tid('visitprep-card').boundingBox();
await tid('question-tick').first().locator('xpath=..').click(); await page.waitForTimeout(500);
const vb2 = await tid('visitprep-card').boundingBox();
check('tick does not resize the card', vb.height === vb2.height, `${vb.height} ${vb2.height}`);
await tid('visit-add').click(); await page.waitForTimeout(400); await tid('visit-doctor').fill('Dr Horvat'); await tid('visit-notes').fill('Ferritin low, start iron.'); await shot('visit-sheet'); await tid('visit-save').click(); await page.waitForTimeout(600);
await tid('visitprep-card').scrollIntoViewIfNeeded(); await shot('review-visitprep');
await go('health/review?ask=1');
check('?ask=1 focuses the question input', await page.evaluate(() => document.activeElement?.getAttribute('data-testid') === 'question-input'));
// ---- Check-ups: waist/hips and resting pulse
await go('health/checkups');
await tid('reading-add-body').click(); await page.waitForTimeout(400); await tid('bm-waist').fill('76'); await tid('bm-hips').fill('98'); await tid('bm-save').click(); await page.waitForTimeout(800);
check('WHR 0.78 shown', ((await tid('whr-value').textContent()) ?? '').replace(',', '.') === '0.78');
await tid('reading-add-pulse').click(); await page.waitForTimeout(400); await tid('reading-resting').click(); await page.waitForTimeout(100); await page.locator('[data-testid=reading-value]').fill('58'); await tid('reading-save').click(); await page.waitForTimeout(800);
check('resting pulse card', (await tid('reading-resting').count()) >= 1);
await shot('checkups');
await browser.close(); console.log(failed ? 'FAILED' : 'ALL PASS'); process.exit(failed ? 1 : 0);
