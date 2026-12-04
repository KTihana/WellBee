// Sleep phase B e2e + screenshots: insights card, dream diary, dream edit sheet, voice dictation, night/nap edit + remove + Undo. HEADLESS ONLY.
// Usage: node scripts/shots/sleep-b.mjs [phone|desktop] [light|night] [en|hr] [stage]
// stages: all (default, checks + the main shots) | voice (dictation with a fake microphone: set AUDIO=/abs/path/clip.wav, optional VLANG=en|hr) | empty (no insights card)
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [form = 'phone', theme = 'light', lang = 'en', stage = 'all'] = process.argv.slice(2);
const phone = form === 'phone';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'screenshots');
const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
await mkdir(OUT, { recursive: true });
let bad = 0;
const check = (n, ok, x = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${x}`); };

const args = process.env.AUDIO ? ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${process.env.AUDIO}`] : [];
const browser = await chromium.launch({ headless: true, args });
const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, hasTouch: phone, isMobile: phone, deviceScaleFactor: 2, permissions: process.env.AUDIO ? ['microphone'] : [] });
const page = await ctx.newPage();
const errors = [];
if (phone) await (await ctx.newCDPSession(page)).send('Emulation.setEmulatedMedia', { features: [{ name: 'hover', value: 'none' }, { name: 'any-hover', value: 'none' }, { name: 'pointer', value: 'coarse' }] }); // a real phone has no hover
page.on('pageerror', (e) => errors.push(String(e)));
const hosts = new Set();
page.on('request', (r) => { try { hosts.add(new URL(r.url()).host); } catch { /* data: */ } });
await page.addInitScript((l) => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { lang: l }, version: 0 })), lang);
const pin = async () => { for (const d of '246810') await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
const q = theme === 'mono' ? '?theme=mono' : '';
const at = stage === 'today' ? (q ? '&at=08:00' : '?at=08:00') : '';
await page.goto(`http://localhost:3000/${q}${at}#/${stage === 'today' ? '' : 'sleep'}`, { waitUntil: 'networkidle' });
if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) { await pin(); await page.waitForTimeout(150); await pin(); await page.locator('.lock').waitFor({ state: 'detached' }); await page.waitForLoadState('networkidle'); }
const later = page.locator('[data-testid=setup-later]');
if (await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
await page.waitForTimeout(500);

await page.evaluate(async ([empty, skipToday]) => {
  const { logService } = await import('/src/lib/log/index.ts');
  const { addDays } = await import('/src/lib/recurrence.ts');
  const { dayKey } = await import('/src/features/water/water.ts');
  const { nightMinutes, napEntry } = await import('/src/lib/sleep.ts');
  const today = dayKey();
  const N = empty ? 3 : 30;
  for (let i = 0; i < N - (skipToday ? 1 : 0); i++) {
    const date = addDays(today, i - (N - 1));
    const drink = i % 3 === 0, late = i % 4 === 0;
    const bed = drink ? '00:10' : '23:10', wake = '07:00';
    await logService('sleepLog').create({ date, bedTime: bed, wakeTime: wake, durationMin: nightMinutes(date, bed, wake) - (i % 2) * 5, quality: drink ? 2 : 4 - (i % 2), ...(drink ? { disturbances: ['alcohol'] } : { disturbances: [] }) });
    const eve = addDays(date, -1);
    await logService('foodLog').create({ date: eve, time: late ? '22:30' : '19:00', meal: 'dinner', name: 'Pasta', grams: 200, nutrients: {}, kcal: 300, source: 'manual' });
    await logService('moodLog').create({ date: eve, time: '20:00', mood: i % 5 === 0 ? 'low' : 'good', colour: '#888', tags: [] });
  }
  for (const s of ['-70', '-42', '-14']) await logService('periods').create({ start: addDays(today, Number(s)), end: addDays(today, Number(s) + 4) });
  await logService('workouts').create({ date: addDays(today, -1), durationMin: 30, kind: 'walk', title: 'Walk', exercises: [] });
  await logService('sleepLog').create(napEntry(today, '14:10', 20));
  const d = logService('dreams');
  await d.create({ date: today, text: 'I was flying over the sea and then I met my grandmother in a garden.', lucid: true, vividness: 4, tags: ['sea', 'flying'] });
  await d.create({ date: addDays(today, -1), text: 'A long corridor, doors that would not open.', lucid: false, nightmare: true, vividness: 3, tags: ['doors'] });
  await d.create({ date: addDays(today, -3), text: 'Baking bread with friends.', lucid: false, tags: [] });
  await d.create({ date: addDays(today, -6), text: 'Swimming under a bridge, very calm.', lucid: true, tags: ['sea'] });
}, [stage === 'empty', stage === 'today']);
await page.waitForTimeout(900);

const shot = async (name, opts = {}) => { const h = await page.addStyleTag({ content: '.snack,.snack-host{visibility:hidden!important}' }).catch(() => null); await page.waitForTimeout(250); const f = path.join(OUT, `sleepb-${name}-${form}-${theme}-${lang}-${stamp}.png`); if (phone && !opts.viewport) { // a tall viewport instead of fullPage: Playwright's fullPage capture drops the hover:none emulation
    const h = await page.evaluate(() => Math.ceil(document.documentElement.scrollHeight));
    await page.setViewportSize({ width: 390, height: Math.min(h, 4000) }); await page.waitForTimeout(250);
    await page.screenshot({ path: f }); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(250);
  } else await page.screenshot({ path: f, fullPage: !opts.viewport }); console.log('SHOT', f); await h?.evaluate((e) => e.remove()); };
const wait = (ms = 450) => page.waitForTimeout(ms);
const go = async (hash) => { await page.evaluate((h) => { location.hash = `#/${h}`; }, hash); await wait(700); };
const sheetShot = async (name) => { await wait(400); await shot(name, { viewport: true }); };
const closeSheet = async () => { await page.keyboard.press('Escape'); await wait(300); };
const undo = async () => { await page.locator('.snack__action').click(); await wait(); };

if (stage === 'empty') {
  await go('sleep');
  check('insights hidden with 3 nights', (await page.locator('[data-testid=sleep-insights]').count()) === 0);
  await browser.close(); process.exit(bad ? 1 : 0);
}

if (stage === 'voice') {
  await go('sleep');
  await shot('voice-idle', { viewport: true });
  const hostsBefore = [...hosts];
  await page.locator('[data-testid=dream-mic]').click(); // one tap: loads the voice quietly if needed, then records
  await page.locator('[data-testid=voice-status]').waitFor({ timeout: 5000 });
  const seen = new Set();
  const t0 = Date.now(); let shotted = false;
  while (Date.now() - t0 < 240000) {
    const s = await page.locator('[data-testid=voice-status]').innerText().catch(() => '');
    if (s) seen.add(s.replace(/\d+%/, 'N%'));
    if (!shotted && /%/.test(s)) { await shot('voice-downloading', { viewport: true }); shotted = true; }
    if ((await page.locator('[data-testid=dream-mic]').getAttribute('aria-pressed')) === 'true') break;
    await page.waitForTimeout(500);
  }
  check('recording starts after one tap (no second tap, no dialog)', (await page.locator('[data-testid=dream-mic]').getAttribute('aria-pressed')) === 'true' && (await page.locator('dialog[open]').count()) === 0, JSON.stringify([...seen]));
  await shot('voice-listening', { viewport: true });
  const text = page.locator('[data-testid=dream-text]');
  const t1 = Date.now();
  while (Date.now() - t1 < 60000 && !(await text.innerText()).trim()) await page.waitForTimeout(500);
  const got = await text.innerText();
  check('text appeared on the page while listening', !!got.trim(), JSON.stringify(got));
  await text.click(); await page.keyboard.type(' (edited)');
  check('text stays editable', (await text.innerText()).includes('(edited)'));
  await page.locator('[data-testid=dream-mic]').last().click(); await wait(2500);
  check('stopped', (await page.locator('[data-testid=dream-mic]').last().getAttribute('aria-pressed')) !== 'true');
  const all = [...hosts].filter((h) => h && !/^localhost:3000$/.test(h));
  check('no third-party host contacted', all.length === 0, all.join(','));
  console.log('hosts:', [...hosts].join(', '));
  const keys = await page.evaluate(async () => { const out = []; for (const k of await caches.keys()) out.push(k, (await (await caches.open(k)).keys()).length); return out; });
  console.log('cache storage', JSON.stringify(keys));
  // second visit: model comes from cache, no re-download of the big files
  const before = await page.evaluate(() => performance.getEntriesByType('resource').length);
  console.log('typed text:', got);
  await browser.close(); 
console.log(errors.length ? `PAGE ERRORS ${errors.join(' | ')}` : 'no page errors'); process.exit(bad ? 1 : 0);
}

if (stage === 'today') {
  await wait(800);
  const card = page.locator('[data-testid=checkin-sleep]');
  check('Today sleep check-in is shown', await card.count() === 1);
  await card.locator('.face-row button, [role=radio], button').filter({ hasText: /Good|Dobro/ }).first().click(); await wait(600);
  check('the tapped face is selected after logging', await card.locator('[aria-pressed=true]').count() === 1);
  await card.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await shot('today-logged', { viewport: true });
  await undo(); await wait(500);
  check('Undo removes the logged night (no face selected)', await card.locator('[aria-pressed=true]').count() === 0);
  await browser.close(); console.log(errors.length ? `PAGE ERRORS ${errors.join(' | ')}` : 'no page errors'); process.exit(bad ? 1 : 0);
}

/* ---------- sleep page with insights ---------- */
await go('sleep');
const ins = page.locator('[data-testid=sleep-insights]');
check('insights card shows with enough nights', await ins.count() === 1);
const items = await ins.locator('[data-testid=ins-item]').evaluateAll((els) => els.map((e) => `${e.dataset.factor}:${e.dataset.strength}:${e.innerText.replace(/\n/g, ' | ')}`));
console.log(items.join('\n'));
check('alcohol shows up as hurts with n counts', items.some((x) => (x.startsWith('alcohol')) && /nights|noći/.test(x)));
await ins.locator('[data-testid=ins-why-toggle]').click(); await wait(200);
check('Why? explains correlation not proof', /not proof|ne dokaz/.test(await page.locator('[data-testid=ins-why]').innerText()));
await shot('page');
await ins.locator('[data-testid=ins-why-toggle]').click();

/* ---------- nap time sits on the card padding edge like the other rows ---------- */
const edge = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect().right; const card = document.querySelector('[data-testid=sleep-night]'); const cs = getComputedStyle(card); return { time: r('[data-testid=nap-row] .water__time'), content: card.getBoundingClientRect().right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth), hover: matchMedia('(hover: hover)').matches }; });
console.log('nap edge', JSON.stringify(edge));
check('nap time is right-aligned to the card padding edge', edge.hover || Math.abs(edge.time - edge.content) <= 1);

/* ---------- night: edit, remove, undo ---------- */
const lenBefore = await page.locator('[data-testid=night-len]').innerText();
await page.locator('[data-testid=night-edit]').click(); await wait(500);
check('night sheet has Remove next to Save', await page.locator('[data-testid=night-remove]').isVisible() && await page.locator('[data-testid=night-save]').isVisible());
await sheetShot('night-sheet');
await page.locator('[data-testid=night-remove]').click(); await wait(600);
check('night removed (card empty)', await page.locator('[data-testid=night-len]').count() === 0);
await page.locator('.snack').waitFor({ timeout: 3000 });
await undo();
check('Undo brings the night back', (await page.locator('[data-testid=night-len]').innerText()) === lenBefore);

/* ---------- nap: tap to edit, swipe/hover remove ---------- */
await page.locator('[data-testid=nap-open]').click(); await wait(500);
check('nap sheet opens pre-filled', (await page.locator('[data-testid=nap-start] [data-testid=time-input]').inputValue()) === '14:10');
await page.locator('[data-testid=nap-len-60]').click();
await sheetShot('nap-sheet');
await page.locator('[data-testid=nap-save]').click(); await wait(500);
check('nap length updated', /60/.test(await page.locator('[data-testid=nap-row]').innerText()));
if (phone) {
  const row = page.locator('[data-testid=nap-row] .entry__front');
  const b = await row.boundingBox();
  await page.locator('[data-testid=nap-row]').evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const b2 = await row.boundingBox();
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: b2.y + b2.height / 2 }] });
  await touch('touchStart', b2.x + b2.width - 20); await touch('touchMove', b2.x + b2.width - 70); await touch('touchMove', b2.x + b2.width - 120); await touch('touchEnd', 0); await wait(500);
  check('swipe reveals Remove on the nap row', await page.locator('[data-testid=nap-row] [data-testid=swipe-remove]').evaluate((e) => e.getBoundingClientRect().width > 40));
  await shot('nap-swipe');
  await page.locator('[data-testid=nap-row] [data-testid=swipe-remove]').click(); await wait(500);
} else {
  await page.locator('[data-testid=nap-row]').hover(); await shot('nap-hover', { viewport: true });
  await page.locator('[data-testid=nap-row] [data-testid=hover-remove]').click(); await wait(500);
}
check('nap removed', await page.locator('[data-testid=nap-row]').count() === 0);
await undo();
check('nap Undo', await page.locator('[data-testid=nap-row]').count() === 1);

/* ---------- dream: written and edited right on the page (no sheet) ---------- */
const dreamCount = () => page.evaluate(async () => (await (await import('/src/lib/log/index.ts')).logService('dreams').list()).filter((d) => !d.deletedAt).length);
const book = page.locator('[data-testid=sleep-dream]');
const bookText = book.locator('[data-testid=dream-text]');
check('page shows today\'s dream text in place (no dialog)', /flying/i.test(await bookText.innerText()) && (await page.locator('dialog[open]').count()) === 0);
check('sleep sticker on the page', await book.locator('[data-testid=dream-sticker]').count() >= 1);
await bookText.fill('Flying over the sea, edited'); await wait(1400);
await go('sleep');
check('typed text autosaved', /edited/.test(await bookText.innerText()));
await shot('dream-page-edit');
await book.locator('[data-testid=vivid-5]').click(); await book.locator('[data-testid=dream-vivid]').click(); await wait(1400);
await go('sleep');
check('stamp and vividness tapped on the page are saved', (await book.locator('[data-testid=dream-vivid]').getAttribute('aria-pressed')) === 'true' && (await book.locator('[data-testid=vivid-5]').getAttribute('aria-pressed')) === 'true');
await book.locator('[data-testid=dream-tag-input]').fill('night'); await book.locator('[data-testid=dream-tag-input]').press('Enter'); await wait(300);
check('tag added inline (handwritten, no form)', /#night/.test(await book.innerText()));
await wait(1200);
const n0 = await dreamCount();
check('no "Write a new entry" button', (await page.locator('[data-testid=dream-add]').count()) === 0);
await book.locator('.dblock').click({ position: { x: 20, y: 5 } }); await wait(200);
check('tapping the page puts the cursor in the text', await bookText.evaluate((e) => document.activeElement === e));
await shot('dream-page-typing');
await bookText.fill(''); await book.locator('[data-testid=dream-vivid]').click(); await book.locator('[data-testid=dream-lucid]').click(); // clear everything
for (const k of ['vivid', 'lucid']) if ((await book.locator(`[data-testid=dream-${k}]`).getAttribute('aria-pressed')) === 'true') await book.locator(`[data-testid=dream-${k}]`).click();
await book.locator('[data-testid=vivid-5]').click();
await book.locator('[data-testid=dream-title]').click(); await page.keyboard.press('Tab');
while (await book.locator('.jpage__tag').count()) { await book.locator('.jpage__tag').first().click(); await book.locator('[data-testid=dream-tag-x]').click(); }
await bookText.click(); await page.mouse.click(5, 5); await wait(1500);
check('clearing everything on a page removes the dream (Undo toast)', (await dreamCount()) === n0 - 1);
await undo(); await wait(500);
check('Undo brings it back', (await dreamCount()) === n0);
check('no trash button on or under the page', (await page.locator('[data-testid=dream-remove]').count()) === 0);
/* tags: first tap arms a small x, tapping elsewhere cancels, the x removes */
await book.locator('[data-testid=dream-tag-input]').fill('zzz'); await book.locator('[data-testid=dream-tag-input]').press('Enter'); await wait(300);
const tagBtn = book.locator('.jpage__tag', { hasText: '#zzz' });
await tagBtn.click(); await wait(200);
check('first tap on a tag shows an x (tag stays)', (await book.locator('[data-testid=dream-tag-x]').count()) === 1 && (await tagBtn.count()) === 1);
await shot('tag-x', { viewport: true });
await page.mouse.click(5, 5); await wait(200);
check('tapping elsewhere cancels the x', (await book.locator('[data-testid=dream-tag-x]').count()) === 0 && (await tagBtn.count()) === 1);
await tagBtn.click(); await book.locator('[data-testid=dream-tag-x]').click(); await wait(300);
check('tapping the x removes the tag', (await tagBtn.count()) === 0);
/* flipping by night */
const heading0 = await book.locator('.jpage__date').innerText();
check('no forward link beyond today', (await book.locator('.jpage__nav--next').count()) === 0, (await book.locator('.jpage__foot').innerText().catch(() => '')).replace(/\n/g, ' | '));
const prevBtn = book.locator('.jpage__nav--prev');
check('back link has a comfortable tap target', (await prevBtn.boundingBox()).height >= 43);
await prevBtn.click(); await wait(500);
check('flip back moves to the night before (even without a dream)', (await book.locator('.jpage__date').innerText()) !== heading0);
await page.keyboard.press('ArrowRight'); await wait(400);
check('arrow key flips forward', (await book.locator('.jpage__date').innerText()) === heading0);
await book.locator('.jpage__nav--prev').click(); await wait(400);
await book.locator('.jpage__nav--prev').click(); await wait(400);
await shot('dream-page-flipped');
check('flip forward link appears', (await book.locator('.jpage__nav--next').count()) === 1);
await book.locator('.jpage__nav--next').click(); await book.locator('.jpage__nav--next').click(); await wait(400);

/* ---------- diary (journal page + "All pages" list) ---------- */
await page.locator('[data-testid=dream-see-all]').click(); await wait(800);
check('diary shows the newest dream as a page', await page.locator('[data-testid=dream-page]').count() >= 1);
await page.locator('[data-testid=dream-diary-pages] [data-testid=dream-text]').first().fill('Diary page edited in place'); await wait(1400);
check('diary page edits itself without a sheet', (await page.locator('dialog[open]').count()) === 0);
await shot('diary');
const emptyTab = page.locator('.journal__tab:not(.has)').first();
check('empty-day tab is enabled', await emptyTab.isEnabled() && (await emptyTab.boundingBox()).height >= 43);
await emptyTab.click(); await wait(400);
check('empty-day tab selects that day (blank page, tab current)', (await emptyTab.getAttribute('aria-current')) === 'true' && await page.locator('[data-testid=dream-diary-pages] [data-testid=dream-text]').first().innerText() === '');
await shot('diary-empty-day');
const idx = page.locator('[data-testid=dream-index-open]');
await page.locator('[data-testid=dream-all-pages]').click(); await wait(500);
check('all pages lists dreams', (await idx.count()) === 4);
await sheetShot('diary-all-pages');
await page.locator('[data-testid=filter-lucid]').click(); await wait(300);
check('lucid filter', (await idx.count()) === 2);
await page.locator('[data-testid=filter-vivid]').click(); await wait(300);
check('vivid filter', (await idx.count()) === 1);
await page.locator('[data-testid=filter-all]').click();
await page.locator('[data-testid=dream-tag-chip]').first().click(); await wait(300);
check('tag chip filters the list', (await idx.count()) >= 1 && (await idx.count()) < 4);
await sheetShot('diary-all-pages-tag');
await page.locator('[data-testid=dream-tag-chip]').first().click(); await wait(300);
await page.locator('[data-testid=dream-index-search]').fill('nightmare'); await wait(300);
check('old nightmare flag became a #nightmare tag', (await idx.count()) === 1);
await page.locator('[data-testid=dream-index-search]').fill('bread'); await wait(300);
check('search', (await idx.count()) === 1);
await page.locator('[data-testid=dream-index-search]').fill('zzzz'); await wait(300);
check('no match message', await page.locator('[data-testid=dream-none]').isVisible());
await page.locator('[data-testid=dream-index-search]').fill('sea'); await wait(300);
check('search finds tags', (await idx.count()) === 2);
await page.locator('[data-testid=dream-index-search]').fill(''); await wait(200);
await idx.nth(1).click(); await wait(600); // a row opens that page and closes the list
check('a list row opens that page', (await page.locator('[data-testid=dream-all-pages]').isVisible()) && (await page.locator('dialog[open]').count()) === 0);
await page.locator('[data-testid=dream-all-pages]').click(); await wait(500);
const rm = idx.nth(0).locator('xpath=ancestor::li');
if (phone) {
  const fr = rm.locator('.entry__front'); const bb = await fr.boundingBox();
  const cdp2 = await ctx.newCDPSession(page); const ty = bb.y + bb.height / 2;
  const tc = (type, x) => cdp2.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: ty }] });
  await tc('touchStart', bb.x + bb.width - 20); await tc('touchMove', bb.x + bb.width - 70); await tc('touchMove', bb.x + bb.width - 120); await tc('touchEnd', 0); await wait(500);
  check('swipe reveals Remove on an All pages row', await rm.locator('[data-testid=swipe-remove]').evaluate((e) => e.getBoundingClientRect().width > 40));
  await sheetShot('all-pages-swipe');
  await rm.locator('[data-testid=swipe-remove]').click();
} else { await rm.hover(); await sheetShot('all-pages-hover'); await rm.locator('[data-testid=hover-remove]').click(); }
await wait(600);
check('dream removed from diary', (await idx.count()) === 3);
await closeSheet();
await undo();
await page.locator('[data-testid=dream-all-pages]').click(); await wait(500);
check('dream Undo', (await idx.count()) === 4);
await closeSheet();

/* ---------- insights follow removals ---------- */
await go('sleep');
const before = await ins.locator('[data-testid=ins-item]').count();
check('insights present before removal', before > 0);
await page.evaluate(async () => {
  const { logService } = await import('/src/lib/log/index.ts');
  const s = logService('sleepLog');
  for (const e of await s.list()) if (!e.kind) await s.remove(e.id);
});
await wait(700);
check('insights card disappears when nights are removed', await page.locator('[data-testid=sleep-insights]').count() === 0);

/* ---------- Sleep page: an empty-day tab moves the selected day ---------- */
await go('sleep');
const stab = page.locator('[data-testid=sleep-dream] .journal__tab:not(.has)').first();
check('sleep page: empty-day tab enabled', await stab.isEnabled());
await stab.click(); await wait(400);
check('sleep page: empty-day tab selects that day', (await stab.getAttribute('aria-current')) === 'true' && (await page.locator('[data-testid=sleep-dream] [data-testid=dream-text]').innerText()) === '');
await shot('sleep-empty-day');


/* ---------- a long dream flows across the pages; several dreams in one night ---------- */
await go('sleep/dreams');
{
  const dd = page.locator('[data-testid=dream-diary-pages]');
  const ddText = dd.locator('[data-testid=dream-text]');
  const lines = Array.from({ length: 70 }, (_, i) => `Line ${i + 1} of a very long dream`).join('\n');
  await ddText.first().fill(lines); await wait(1500);
  const setCaretEnd = () => ddText.first().evaluate((el) => { el.focus(); const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); });
  await setCaretEnd(); await page.keyboard.type(' ZZ'); await wait(300);
  check('typing at the end of a long dream keeps the caret and the text', (await ddText.first().innerText()).endsWith(' ZZ') && await ddText.first().evaluate((el) => document.activeElement === el));
  await shot('long-dream', { viewport: true });
  if (!phone) {
    const spans = await dd.evaluate((root) => { const el = root.querySelector('[data-testid=dream-text]'); const r = document.createRange(); r.selectNodeContents(el); const mid = root.querySelector('.journal__book').getBoundingClientRect(); return [...r.getClientRects()].some((q) => q.left > mid.left + mid.width / 2); });
    check('a long dream continues on the right page', spans);
    const count = await dd.locator('[data-testid=dream-count]').innerText();
    check('the footer shows the spread count', /^\d\/\d/.test(count), count);
    const date0 = await dd.locator('[data-testid=dream-date]').first().boundingBox();
    await dd.locator('.jpage__nav--next').click(); await wait(500);
    check('next flips to the next spread of the same night', /^2\//.test(await dd.locator('[data-testid=dream-count]').innerText()));
    await shot('long-dream-spread2', { viewport: true });
    await dd.locator('.jpage__nav--prev').click(); await wait(500);
    check('prev flips back to the first spread', /^1\//.test(await dd.locator('[data-testid=dream-count]').innerText()) && !!(await dd.locator('[data-testid=dream-date]').first().boundingBox()));
  } else check('a long dream grows the page (no spread on the phone)', (await dd.locator('[data-testid=dream-page]').boundingBox()).height > 900);
  /* a second dream from the same night */
  const c0 = await dreamCount();
  await dd.locator('[data-testid=dream-another]').click(); await wait(500);
  check('"Another dream" opens a fresh focused page', await page.evaluate(() => document.activeElement?.dataset.testid === 'dream-text' && document.activeElement.innerText.trim() === ''));
  await page.keyboard.type('The second dream of the night'); await dd.locator('[data-testid=dream-title]').last().fill('Second one'); await wait(1600);
  check('the second dream is saved for the same night', (await dreamCount()) === c0 + 1);
  const dates = await page.evaluate(async () => { const { dayKey } = await import('/src/features/water/water.ts'); const l = (await (await import('/src/lib/log/index.ts')).logService('dreams').list()).filter((d) => !d.deletedAt && d.date === dayKey()); return l.length; });
  check('two dreams share one night', dates === 2, String(dates));
  check('"Another dream" line returns after the last dream', (await dd.locator('[data-testid=dream-another]').count()) === 1);
  await shot('two-dreams', { viewport: true });
  /* flip order: pages of the night first, then the night before */
  const head = async () => dd.locator('[data-testid=dream-date]').first().innerText().catch(() => '');
  const countTxt = async () => dd.locator('[data-testid=dream-count]').innerText().catch(() => '');
  const [cur0, total] = ((await countTxt()).match(/(\d+)\/(\d+)/) ?? []).slice(1).map(Number);
  check('the night has several pages (counter)', total >= 2, await countTxt());
  for (let i = cur0; i < total; i++) { await dd.locator('.jpage__nav--next').click(); await wait(400); }
  check('flipping forward reaches the last page of the night', (await countTxt()).startsWith(`${total}/`));
  check('the second dream is on that page', await dd.locator('[data-testid=dream-title]').last().evaluate((el) => { const r = el.getBoundingClientRect(), b = document.querySelector('[data-testid=dream-diary-pages] .journal__book').getBoundingClientRect(); return r.right > b.left && r.left < b.right && r.width > 0; }));
  await shot('two-dreams-last', { viewport: true });
  for (let i = total; i > 1; i--) { await dd.locator('.jpage__nav--prev').click(); await wait(400); }
  const h1 = await head();
  await dd.locator('.jpage__nav--prev').click(); await wait(500);
  check('prev from the first page goes to the night before', (await head()) !== h1);
  await dd.locator('.jpage__nav--next').click(); await wait(500);
  check('next comes back to the night', (await head()) === h1);
  /* clearing the second dream removes it (Undo) */
  await dd.locator('.jpage__nav--next').click(); await wait(300).catch(() => {});
  const secondText = dd.locator('[data-testid=dream-text]').last();
  await secondText.fill(''); await dd.locator('[data-testid=dream-title]').last().fill(''); await wait(1800);
  check('clearing the second dream removes only that dream', (await dreamCount()) === c0);
  await undo(); await wait(600);
  check('Undo brings the second dream back', (await dreamCount()) === c0 + 1);
  await page.evaluate(async () => { const { logService } = await import('/src/lib/log/index.ts'); const { dayKey } = await import('/src/features/water/water.ts'); const s = logService('dreams'); const l = (await s.list()).filter((d) => !d.deletedAt && d.date === dayKey()).sort((a, b) => a.createdAt.localeCompare(b.createdAt)); for (const d of l.slice(1)) await s.remove(d.id); await s.update(l[0].id, { text: 'Flying over the sea, edited' }); });
  await wait(600);
}

/* ---------- tags: tapping one lists every dream with it ---------- */
await go('sleep/dreams');
await page.evaluate(async () => { const { logService } = await import('/src/lib/log/index.ts'); const { addDays } = await import('/src/lib/recurrence.ts'); const { dayKey } = await import('/src/features/water/water.ts'); const d = logService('dreams');
  await d.create({ date: addDays(dayKey(), -20), text: 'cat one', lucid: false, tags: ['meow'] }); await d.create({ date: addDays(dayKey(), -40), text: 'cat two', lucid: false, tags: ['Meow'] }); await d.create({ date: addDays(dayKey(), -60), text: 'cat three #meow', lucid: false, tags: [] }); });
await wait(600);
await page.locator('[data-testid=dream-all-pages]').click(); await wait(500);
console.log('DBG', (await page.locator('[data-testid=dream-index]').innerText().catch((e) => 'none')).replace(/\n/g, ' | ').slice(0, 600));
await page.locator('[data-testid=dream-tag-chip]', { hasText: /^meow$/ }).click(); await wait(300);
check('tag chip "meow" lists exactly the 3 dreams that share it (any date)', (await idx.count()) === 3);
await idx.nth(2).click(); await wait(600);
check('a tag-filtered row opens that page', /cat three/.test(await page.locator('[data-testid=dream-diary-pages] [data-testid=dream-text]').first().innerText()));
await page.locator('[data-testid=dream-all-pages]').click(); await wait(500);
await page.locator('[data-testid=dream-tag-chip]', { hasText: /^meow$/ }).click(); await wait(300);
check('tag chip toggles off', (await idx.count()) >= 7);
await closeSheet();

console.log(errors.length ? `PAGE ERRORS ${errors.join(' | ')}` : 'no page errors');
await browser.close();
process.exit(bad || errors.length ? 1 : 0);
