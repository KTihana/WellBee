// Mind e2e, headless Chromium + WebKit, phone viewport. Types in the vent box (auto-save), checks Journal + search, answers the check-in (high score shows support line + tap-to-call),
// the Mood tab navigation, a rec action, and the Calm exercise sheet. Usage: node scripts/e2e-mind.mjs [baseUrl]
import { chromium, webkit } from 'playwright';
const BASE = process.argv[2] ?? 'http://localhost:3000', PIN = '246810';
let failed = false;
const ok = (c, m) => { if (!c) { failed = true; console.error('FAIL', m); } else console.log('ok  ', m); };
for (const [name, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage();
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(`${BASE}/#/`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 3000 }).then(() => true, () => false)) await later.click();
  await page.goto(`${BASE}/#/mind/today`); await page.waitForTimeout(600);
  ok(await page.locator('[data-testid=vent-save]').isDisabled(), `${name}: Save disabled while the box is empty`);
  await page.locator('[data-testid=vent-text]').fill('A draft I do not want to keep');
  await page.waitForTimeout(1200);
  await page.locator('.subtabs a[href$="/mind/journal"]').click(); await page.waitForTimeout(400);
  await page.locator('.subtabs a[href$="/mind/today"]').click(); await page.waitForTimeout(400);
  ok((await page.locator('[data-testid=vent-text]').inputValue()) === '', `${name}: leaving the tab drops the draft`);
  await page.locator('.subtabs a[href$="/mind/journal"]').click(); await page.waitForTimeout(400);
  ok(await page.locator('[data-testid=journal-entry]').count() === 0, `${name}: nothing stored without Save`);
  await page.locator('.subtabs a[href$="/mind/today"]').click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=vent-text]').fill('Let this one go'); await page.locator('[data-testid=vent-letgo]').click();
  ok((await page.locator('[data-testid=vent-text]').inputValue()) === '', `${name}: Let it go clears the box`);
  await page.locator('.snack__action').first().click().catch(() => {}); await page.waitForTimeout(300);
  ok((await page.locator('[data-testid=vent-text]').inputValue()) === 'Let this one go', `${name}: Undo brings the text back`);
  await page.locator('[data-testid=vent-text]').fill('Felt overwhelmed at work today, then better after a walk');
  await page.locator('[data-testid=vent-save]').click(); await page.waitForTimeout(500);
  ok((await page.locator('[data-testid=vent-text]').inputValue()) === '', `${name}: Save clears the box`);
  await page.locator('.subtabs a[href$="/mind/journal"]').click(); await page.waitForTimeout(500);
  ok(await page.locator('[data-testid=journal-entry]').count() === 1, `${name}: one journal entry (edit updated it, no duplicate)`);
  ok((await page.locator('[data-testid=journal-entry]').innerText()).includes('then better after a walk'), `${name}: journal shows the latest text`);
  await page.locator('[data-testid=journal-search]').fill('zzz'); ok(await page.locator('[data-testid=journal-entry]').count() === 0, `${name}: search filters`);
  await page.locator('[data-testid=journal-search]').fill('overwhelmed'); ok(await page.locator('[data-testid=journal-entry]').count() === 1, `${name}: search finds`);
  // the same mood/stress controls as Today write the same store
  await page.goto(`${BASE}/#/mind/today`); await page.waitForTimeout(600);
  await page.locator('[data-testid=checkin-mood] .emoji-btn').nth(3).click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=stress-4]').click(); await page.waitForTimeout(400);
  await page.goto(`${BASE}/#/`); await page.waitForTimeout(700);
  ok(await page.locator('[data-testid=checkin-mood] .emoji-btn[aria-pressed=true]').count() === 1, `${name}: mood answered here shows on Today`);
  await page.goto(`${BASE}/#/mind/today`); await page.waitForTimeout(600);
  ok(await page.locator('[data-testid^=rec-act-]').count() >= 1, `${name}: a recommendation with an action`);
  ok((await page.locator('[data-testid=help-plavi]').getAttribute('href')) === 'tel:+38514833888', `${name}: Plavi telefon tap-to-call`);
  await page.locator('[data-testid^=rec-why-]').first().click(); ok(await page.locator('.dna-reason a').count() >= 1, `${name}: Why? shows a source link`);
  // mood tab
  await page.locator('.subtabs a[href$="/mind/mood"]').click(); await page.waitForTimeout(500);
  const label = await page.locator('[data-testid=mood-label]').innerText();
  await page.locator('[data-testid=mood-prev]').click(); await page.waitForTimeout(200);
  ok((await page.locator('[data-testid=mood-label]').innerText()) !== label && await page.locator('[data-testid=mood-next]').isEnabled(), `${name}: previous week`);
  await page.locator('[data-testid=mood-month]').click(); await page.waitForTimeout(200); ok(/20\d\d/.test(await page.locator('[data-testid=mood-label]').innerText()), `${name}: month view`);
  // weekly reflection: one statement per screen, answer advances, Back works, the card never changes size
  await page.goto(`${BASE}/#/mind/today`); await page.waitForTimeout(600);
  ok(await page.locator('[data-testid=week-open]').count() === 0 && await page.locator('[data-testid=mind-stepper]').count() === 0, `${name}: Today shows neither the reflection row nor the stepper (it lives in the Reflection tab only)`);
  ok(/Reflection|Osvrt/.test(await page.locator('.subtabs a[href$="/mind/screen"]').innerText()), `${name}: the tab is named Reflection`);
  await page.locator('.subtabs a[href$="/mind/screen"]').click(); await page.waitForTimeout(500);
  // monthly check (Copenhagen Burnout Inventory, personal burnout): six items, words only, no number, saved as its own row
  ok(await page.locator('[data-testid=burn-stepper]').count() === 1, `${name}: monthly check offered when due`);
  for (const i of [1, 2, 3, 4, 5, 6]) { await page.locator(`[data-testid=burn-stepper] [data-testid=q-b${i}-2]:visible`).click(); await page.waitForTimeout(450); }
  ok((await page.locator('[data-testid=burn-text]').innerText()).length > 10 && !/\d/.test(await page.locator('[data-testid=burn-text]').innerText()), `${name}: monthly check result is words only`);
  const box = async () => { const b = await page.locator('[data-testid=mind-stepper]').boundingBox(); return { ...b, y: b.y + await page.evaluate(() => scrollY) }; }; // page position, not viewport
  const b0 = await box();
  await page.locator('[data-testid=q-calm-4]').click(); await page.waitForTimeout(500);
  ok((await page.locator('[data-testid=mind-stepper]').getAttribute('data-step')) === '1', `${name}: answer advances`);
  await page.locator('[data-testid=mind-stepper] [data-on=true] [data-testid=step-back]').click(); await page.waitForTimeout(200);
  ok((await page.locator('[data-testid=mind-stepper]').getAttribute('data-step')) === '0', `${name}: Back goes back`);
  const answers = { calm: 0, energy: 0, sleep: 0, connected: 0, worries: 4, kind: 0 }; // the hardest week
  for (const [k, v] of Object.entries(answers)) { await page.locator(`[data-testid=q-${k}-${v}]`).click(); await page.waitForTimeout(500); }
  const b1 = await box();
  ok(Math.abs(b0.height - b1.height) < 1 && Math.abs(b0.y - b1.y) < 1, `${name}: card size unchanged from statement 1 to the summary (${b0.height}/${b1.height} y ${b0.y}/${b1.y})`);
  ok((await page.locator('[data-testid=summary-text]').innerText()) === 'This week felt hard.', `${name}: reflection in words (opener)`);
  ok((await page.locator('[data-testid=summary-detail]').innerText()).startsWith('Calm was hard to find'), `${name}: detail built from the real answers`);
  ok((await page.locator('[data-testid=summary-kind]').innerText()) === "It's okay to have weeks like this.", `${name}: one kind line`);
  ok(!/Copenhagen|PHQ|GAD/i.test(await page.locator('[data-testid=mind-screen]').innerText()), `${name}: no Copenhagen / PHQ / GAD jargon on the Reflection screen`);
  const tabText = async () => page.locator('[data-testid=mind-screen]').innerText();
  ok(!/\d+\s*(of|\/)\s*\d+|score|%/i.test(await tabText()), `${name}: no number, score or percentage on the Check-in tab`);
  ok(await page.locator('[data-testid=screen-high]').count() === 1 && await page.locator('[data-testid=help-tesa]').count() === 0, `${name}: hardest band shows the gentle line, the contacts are not repeated on this tab`);
  await page.locator('[data-testid=high-contacts]').click(); await page.waitForTimeout(700);
  ok(page.url().endsWith('/mind/today') && await page.locator('[data-testid=help-tesa]').count() === 1, `${name}: one tap from the gentle line reaches the contacts on Today`);
  ok(await page.locator('[data-testid=week-open]').count() === 0, `${name}: reflection row hidden on Today once done this week`);
  await page.locator('.subtabs a[href$="/mind/screen"]').click(); await page.waitForTimeout(500);
  ok(!/\d+\s*(of|\/)\s*\d+|score|%/i.test(await tabText()), `${name}: still no numbers on the Check-in tab after it is done`);
  // For my doctor: its own page, the validated PHQ-2 + GAD-2, original wording and answers, numbers only here
  await page.locator('[data-testid=doctor-open]').click(); await page.waitForTimeout(500);
  await page.locator('[data-testid=doctor-start]').click(); await page.waitForTimeout(300);
  ok((await page.locator('[data-testid=q-phq1]').innerText()) === 'Little interest or pleasure in doing things', `${name}: PHQ-2 item 1 wording`);
  ok((await page.locator('[data-testid=q-phq1-2]').innerText()) === 'More than half the days', `${name}: original answer wording`);
  for (const k of ['phq1', 'phq2', 'gad1', 'gad2']) { await page.locator(`[data-testid=mind-doctor-stepper] [data-testid=q-${k}-${k === 'phq1' ? 2 : 1}]`).click(); await page.waitForTimeout(500); }
  ok((await page.locator('[data-testid=mind-doctor-stepper] [data-testid=score-phq]').innerText()).includes('3'), `${name}: PHQ-2 total 3 on the doctor page`);
  ok(await page.locator('[data-testid=screen-high]').count() === 0, `${name}: the gentle note is not repeated on the doctor page`);
  // phase 2: energy, company, hard moment, did it help, good things (the evening card needs ?at=20:00)
  await page.goto(`${BASE}/#/mind/today?at=20:00`); await page.waitForTimeout(900);
  const dayBox = async () => { const b = await page.locator('[data-testid=checkin]').boundingBox(); return { ...b, y: b.y + await page.evaluate(() => scrollY) }; };
  ok(await page.locator('[data-testid^=social-][aria-pressed=true]').count() === 0, `${name}: company starts with nothing preselected`);
  ok(await page.locator('[data-testid^=focus-][aria-pressed=true]').count() === 0, `${name}: focus starts with nothing preselected`);
  const d0 = await dayBox();
  await page.locator('[data-testid=energy-4]').click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=focus-2]').click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=social-bit]').click(); await page.waitForTimeout(400);
  const d1 = await dayBox();
  ok(Math.abs(d0.height - d1.height) < 1 && Math.abs(d0.y - d1.y) < 1, `${name}: energy / company card does not change size on a tap (${d0.height}/${d1.height} y ${d0.y}/${d1.y})`);
  ok(await page.locator('[data-testid=energy-4][aria-pressed=true]').count() === 1 && await page.locator('[data-testid=social-bit][aria-pressed=true]').count() === 1, `${name}: energy and company show as selected`);
  ok(await page.locator('[data-testid=focus-2][aria-pressed=true]').count() === 1, `${name}: focus shows as selected`);
  const gb = await page.locator('[data-testid=care-good]').boundingBox();
  await page.locator('[data-testid=good-0]').fill('A walk in the sun'); await page.locator('[data-testid=good-0]').press('Enter'); await page.waitForTimeout(500);
  ok(await page.locator('[data-testid=good-1]').count() === 1 && await page.locator('[data-testid=good-save]').count() === 0, `${name}: Enter saves the first good thing and opens the next line, no Save button`);
  ok((await page.locator('[data-testid=care-good]').boundingBox()).y + await page.evaluate(() => scrollY) > 0 && gb.height > 0, `${name}: good things card present`);
  await page.locator('[data-testid=vent-text]').fill('Needed to say this'); await page.locator('[data-testid=vent-save]').click(); await page.waitForTimeout(500);
  ok(await page.locator('[data-testid=helped-ask]').count() === 1, `${name}: Did it help? after saving a vent`);
  await page.locator('[data-testid=helped-yes]').click(); await page.waitForTimeout(400);
  ok(await page.locator('[data-testid=helped-ask]').count() === 0 && await page.locator('[data-testid=vent-save]').count() === 1, `${name}: answer takes it away, Save is back`);
  await page.locator('[data-testid=hard-open]').click(); await page.waitForTimeout(300);
  await page.locator('[data-testid=hard-t-work]').click(); await page.locator('[data-testid=hard-go]').click();
  await page.locator('[data-testid=calm-sheet]').waitFor({ timeout: 4000 }).then(() => ok(true, `${name}: hard moment opens Calm right away`), () => ok(false, `${name}: hard moment did not open Calm`));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator('.subtabs a[href$="/mind/mood"]').click(); await page.waitForTimeout(600);
  ok(await page.locator('[data-testid=mind-focus]').count() === 1 && (await page.locator('[data-testid=focus-avg]').innerText()).length > 3, `${name}: Mood tab shows the focus trend with a word`);
  ok(await page.locator('[data-testid=hard-row]').count() === 1 && await page.locator('[data-testid=good-row]').count() === 1, `${name}: hard moment and good things listed on Mood`);
  // journal: newest 7, then Show all (a sheet with every entry); date left, time right
  for (let i = 0; i < 8; i++) { await page.goto(`${BASE}/#/mind/today`); await page.waitForTimeout(250); await page.locator('[data-testid=vent-text]').fill(`Entry number ${i}`); await page.locator('[data-testid=vent-save]').click(); await page.waitForTimeout(350); const h = page.locator('[data-testid=helped-yes]'); if (await h.count()) await h.click(); await page.waitForTimeout(150); }
  await page.goto(`${BASE}/#/mind/journal`); await page.waitForTimeout(600);
  ok(await page.locator('[data-testid=journal-list] [data-testid=journal-entry]').count() === 7 && await page.locator('[data-testid=journal-all]').count() === 1, `${name}: journal shows 7 entries and Show all`);
  const hd = await page.locator('[data-testid=journal-entry] .mind-entry__head').first().boundingBox(), tm = await page.locator('[data-testid=journal-entry] .mind-entry__head .mind-entry__time').first().boundingBox();
  ok(Math.abs((tm.x + tm.width) - (hd.x + hd.width)) < 2, `${name}: journal time is right-aligned on the date line`);
  await page.locator('[data-testid=journal-all]').click(); await page.waitForTimeout(400);
  ok(await page.locator('[data-testid=journal-all-sheet] [data-testid=journal-entry]').count() >= 9, `${name}: Show all lists every entry`);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator('[data-testid=journal-search]').fill('number 3'); await page.waitForTimeout(200);
  ok(await page.locator('[data-testid=journal-entry]').count() === 1 && await page.locator('[data-testid=journal-all]').count() === 0, `${name}: a search shows every match without Show all`);
  // calm
  await page.goto(`${BASE}/#/mind/calm`); await page.waitForTimeout(500);
  await page.locator('.subtabs a[href$="/mind/calm"]').click(); await page.waitForTimeout(400);
  await page.locator('[data-testid=mind-calm-breathing]').click(); await page.locator('[data-testid=calm-sheet]').waitFor({ timeout: 4000 }).then(() => ok(true, `${name}: calm sheet opens`), () => ok(false, `${name}: calm sheet opens`));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // meditation: Learn, Try it, manual log, habit tracker
  await page.goto(`${BASE}/#/mind/meditate`); await page.waitForTimeout(700);
  ok(await page.locator('[data-testid=meditation-timer] [data-testid^=preset-]').count() === 5 && await page.locator('[data-testid=len-minus]').count() === 0, `${name}: meditation has 5/10/15/20 + Custom and no always-on stepper`);
  await page.locator('[data-testid=preset-custom]').click(); await page.waitForTimeout(200);
  ok(await page.locator('[data-testid=len-minus]').count() === 1, `${name}: Custom reveals the stepper`);
  await page.locator('[data-testid=preset-600]').click(); await page.waitForTimeout(200);
  await page.locator('[data-testid=learn-metta] .mind-learn__head').click();
  ok((await page.locator('[data-testid=drk-metta]').getAttribute('href')) === 'https://www.youtube.com/watch?v=FQ1d5rC062c' && (await page.locator('[data-testid=drk-metta]').getAttribute('target')) === '_blank', `${name}: Dr K link opens in a new tab`);
  await page.locator('[data-testid=try-metta]').click(); await page.waitForTimeout(400);
  ok(await page.locator('[data-testid^=type-]').count() === 0, `${name}: meditation type chips stay behind More`);
  await page.locator('[data-testid=timer-more]').click(); await page.waitForTimeout(200);
  ok((await page.locator('[data-testid=type-metta][aria-pressed=true]').count()) === 1, `${name}: Try it preselects the type`);
  ok(await page.locator('[data-testid=learn-nidra] [data-testid^=drk-]').count() === 0, `${name}: no Dr K link for a type without a verified one`);
  await page.locator('[data-testid=add-session]').click(); await page.waitForTimeout(300);
  await page.locator('[data-testid=add-length]').fill('12'); await page.locator('[data-testid=add-save]').click(); await page.waitForTimeout(600);
  ok((await page.locator('[data-testid=week-line]').innerText()).includes('1 time'), `${name}: week line counts the day`);
  ok(await page.locator('[data-testid=month-cell][data-done]').count() === 1, `${name}: month grid shows the day done`);
  await page.locator('[data-testid=goal-plus]').click(); await page.locator('[data-testid=goal-plus]').click(); await page.waitForTimeout(400);
  ok((await page.locator('[data-testid=week-line]').innerText()).includes('1 of 2'), `${name}: 1 of 2`);
  ok(!/streak/i.test(await page.locator('[data-testid=mind-meditation]').innerText()), `${name}: no streak wording`);
  // cold shower timer: custom 10 s, logs the real time by itself and lands on the Calendar
  await page.goto(`${BASE}/#/mind/cold`); await page.waitForTimeout(700);
  ok(await page.locator('[data-testid=len-minus]').count() === 0 && await page.locator('[data-testid^=type-]').count() === 0 && await page.locator('[data-testid=month-cell]').count() === 0, `${name}: cold shows only the length segment (no stepper, no type chips, no month grid) until asked`);
  await page.locator('[data-testid=preset-30]').click(); await page.locator('[data-testid=preset-custom]').click(); await page.locator('[data-testid=len-minus]').click(); await page.locator('[data-testid=len-minus]').click();
  ok((await page.locator('[data-testid=len-val]').innerText()) === '10 s', `${name}: stepper sets the length`);
  const h0 = (await page.locator('[data-testid=cold-timer]').boundingBox()).height;
  await page.locator('[data-testid=timer-start]').click(); await page.waitForTimeout(1500);
  ok(Math.abs((await page.locator('[data-testid=cold-timer]').boundingBox()).height - h0) < 1, `${name}: timer card does not change size when it starts`);
  const clockText = await page.locator('[data-testid=timer-clock]').innerText();
  ok(/^0:\d\d$/.test(clockText), `${name}: countdown shows (${clockText})`);
  await page.locator('[data-testid=session-row]').first().waitFor({ timeout: 15000 }).then(() => ok(true, `${name}: finished timer logged the session itself`), () => ok(false, `${name}: finished timer logged the session itself`));
  await page.goto(`${BASE}/#/calendar?view=day`); await page.waitForTimeout(900);
  ok((await page.locator('body').innerText()).includes('Cold shower'), `${name}: session shows in the Calendar`);
  // old route
  await page.goto(`${BASE}/#/calm`); await page.waitForTimeout(500); ok(page.url().endsWith('/mind/calm'), `${name}: /calm redirects`);
  await browser.close();
}
process.exit(failed ? 1 : 0);
