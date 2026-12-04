// Croatian completeness. HEADLESS ONLY. Usage: npm run check:i18n [baseUrl]   (dev server must be running)
//  1. en/hr key parity: every key (ignoring plural suffixes) in the merged i18n bundles exists in both languages.
//  2. Renders every route in HR (with ?dnaDemo=1 and seeded cycle/mood/sleep data), in Chromium and WebKit, and flags any visible
//     text node / aria-label / title / placeholder / alt that contains common English words, 12 h times, English month/weekday
//     names or a decimal point next to a unit. Exit 1 on any finding.
// I18N_SKIP=fitness,live skips routes whose names start with those prefixes (areas still being translated). I18N_SHOW=1 prints passes too.
import { chromium, webkit } from 'playwright';

const BASE = process.argv[2] ?? 'http://localhost:3000';
const PIN = '246810';
const ROUTE_MS = Number(process.env.I18N_ROUTE_MS ?? 90000);
const SKIP = (process.env.I18N_SKIP ?? '').split(',').filter(Boolean);
const ROUTES = ['', 'calendar', 'calendar/routines', 'nutrition/diary', 'nutrition/recipes', 'nutrition/inventory', 'nutrition/supplements',
  'fitness/today', 'fitness/plan', 'fitness/routines', 'fitness/progress', 'fitness/body', 'sleep', 'sleep/dreams', 'skincare/today', 'skincare/plan', 'skincare/products', 'skincare/progress', 'skincare/massage', 'skincare/treatments', 'haircare/today', 'haircare/plan', 'haircare/products', 'haircare/progress', 'teeth/today', 'teeth/plan', 'teeth/products', 'teeth/gums', 'teeth/guide', 'cycle', 'cycle/history',
  'dna', 'health/labs', 'health/checkups', 'health/symptoms', 'health/gut', 'health/history', 'health/review', 'health/experiments', 'mind/today', 'mind/journal', 'mind/mood', 'mind/screen', 'mind/calm', 'mind/meditate', 'mind/cold', 'mind/doctor', 'peptides/today', 'peptides/log', 'peptides/supplies', 'peptides/guide', 'settings/settings'];
// Common English words that are not Croatian words. Short ambiguous ones (to, on, in, me, no, a, do, so, more, plan, period) are left out on purpose.
const WORDS = `the and your you yours today tomorrow yesterday add adds added with without for from this that these those are was were not have has had
save cancel delete remove edit next back done skip start stop log tap choose select open close show hide view more_ less all_ none_
day days week weeks month months year years hour hours night morning evening afternoon sleep water meal meals snack breakfast lunch dinner
food foods recipe recipes shopping list item items goal goals daily weekly settings setting language theme notes note note_ time times
how what when where why which who will would can could should may_ might must about after before during every each any some other
no_ yes_ please thanks welcome hello hi_ good great better best low high medium rough okay mood feeling stress tired energy
last first new old now later soon never always just only also very much many most less least
cycle_ phase phases period_ flow symptoms pain cramps skin hair care routine routines workout exercise exercises sets reps rest
zinc eggs oats bananas chickpeas glycinate backup restore import export sync device devices connect connected link code scan scanning barcode
search results result error errors failed try again loading saved
and/or ready usual typical average total target targets left over under between per
`.split(/\s+/).filter((w) => w && !w.endsWith('_') && !w.includes('/'));
const MONTHS = 'january february march april june july august september october november december'.split(' ');
const DAYS = 'monday tuesday wednesday thursday friday saturday sunday'.split(' ');
const ALLOW = [/WellBee/gi, /Open-Meteo/gi, /Open Food Facts/gi, /Open Data/gi, /EFSA/g, /USDA/g, /Wi-?Fi/gi, /QR/g, /Zone 2/gi, /Google Maps/gi, /Apple Health/gi,
  // product brand/names that are English on purpose (catalogue products shown on the skin and hair tabs)
  /The Ordinary/g, /Sulphate 4% Cleanser for Body and Hair/g, /HELLO, GOOD STUFF! 48h INTENSE HYDRO GEL/g, /Nivea Bye Bye Dry Skin Face Mask Nourishing/g, /Colgate Triple Action with original mint/g];
// Texts that are legitimately the same in both languages (units, brand names, loanwords, symbols).
// 'Ne mogu doći...' is a sync error kept as translated text in component state (src/features/sync/DevicesCard.tsx:103): it only goes stale when the language is switched live. Same for the add-to-calendar toast (src/features/calendar/routines.ts:70): a toast keeps the text it was made with, so one left from the HR pass shows unchanged after the check flips to EN.
const SAME_OK = /^(WellBee|DNA|EFSA|USDA|kcal|kg|cm|ml|mg|g|L|h|min|Zone 2|Vitamin [A-Z0-9 +]+|\d+ h( \d+ min)?|\d+ (min|s)|Laptop · .+|Ne mogu doći do kućnog poslužitelja\.|.+ je u tvom kalendaru|Open Food Facts|HIIT|BMI|QR|PIN|OK|Wi-?Fi|[\d\s.,:/%+\u2212–—·()-]+)$/i;
const ENGLISH = new Set([...WORDS, ...MONTHS, ...DAYS]);

function flagText(raw) {
  let s = raw;
  for (const a of ALLOW) s = s.replace(a, ' ');
  const hits = [];
  const words = s.toLowerCase().match(/[a-zčćžšđ]+/g) ?? [];
  const bad = [...new Set(words.filter((w) => ENGLISH.has(w)))];
  if (bad.length) hits.push(`English words: ${bad.join(', ')}`);
  if (/\b\d{1,2}(:\d\d)?\s?(AM|PM|am|pm)\b/.test(s)) hits.push('12 h time');
  if (/\b\d+\.(?!\d{3}\b)\d+\s?(h|kg|L|l|g|cm|kcal|ml|mg|min)\b/.test(s)) hits.push('decimal point');
  return hits;
}

let failed = false;
const lines = [];
const dbg = (...a) => { if (process.env.I18N_DEBUG) console.error(...a); };
const fail = (m) => { failed = true; lines.push(`FAIL ${m}`); };

async function parity(page) {
  const diff = await page.evaluate(async () => {
    const { default: i18n } = await import('/src/i18n/index.ts');
    const flat = (o, p = '', out = new Set()) => { for (const [k, v] of Object.entries(o)) typeof v === 'object' && v && !Array.isArray(v) ? flat(v, `${p}${k}.`, out) : out.add(p + k.replace(/_(zero|one|two|few|many|other)$/, '')); return out; };
    const en = flat(i18n.getResourceBundle('en', 'translation')), hr = flat(i18n.getResourceBundle('hr', 'translation'));
    return { missingHr: [...en].filter((k) => !hr.has(k)), missingEn: [...hr].filter((k) => !en.has(k)), n: en.size };
  });
  return diff;
}

const collect = () => {
  const out = [];
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.nodeValue.trim(); const el = n.parentElement;
    if (!t || !el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) || !vis(el) || el.closest('[data-i18n-skip]')) continue;
    out.push(['text', t]);
  }
  for (const el of document.querySelectorAll('[aria-label],[title],[placeholder],img[alt]')) {
    if (!vis(el)) continue;
    for (const a of ['aria-label', 'title', 'placeholder', 'alt']) { const v = el.getAttribute(a); if (v && v.trim()) out.push([a, v.trim()]); }
  }
  return out;
};

for (const [engName, engine] of [['chromium', chromium], ['webkit', webkit]]) {
  const browser = await engine.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'hr-HR' })).newPage();
  page.setDefaultTimeout(15000);
  const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('wellbee-settings', JSON.stringify({ state: { hiddenSections: ['on:peptides'], lang: 'hr' }, version: 0 })));
  await page.goto(`${BASE}/?dnaDemo=1#/`, { waitUntil: 'networkidle' });
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  // lock screen itself, in HR
  if (await page.locator('[data-testid=create-pin]').waitFor({ timeout: 3000 }).then(() => true, () => false)) {
    for (const [kind, t] of await page.evaluate(collect)) for (const h of flagText(t)) fail(`${engName} lock: ${kind} "${t}" (${h})`);
    await enter(); await page.waitForTimeout(200); await enter(); await page.locator('.lock').waitFor({ state: 'detached' });
  }
  await page.waitForTimeout(500);
  // setup flow: every step
  if (await page.locator('[data-testid=setup-later]').waitFor({ timeout: 3000 }).then(() => true, () => false)) {
    for (let i = 0; i < 12; i++) {
      await page.waitForTimeout(250);
      for (const [kind, t] of await page.evaluate(collect)) for (const h of flagText(t)) fail(`${engName} setup step ${i + 1}: ${kind} "${t}" (${h})`);
      const next = page.locator('.setup__nav .ui-btn--primary').first();
      if (!(await next.isVisible().catch(() => false))) break;
      await next.click().catch(() => {});
    }
    await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(500);
    const later = page.locator('[data-testid=setup-later]');
    if (await later.isVisible().catch(() => false)) await later.click();
  }
  dbg('seed');
  await page.waitForTimeout(800);
  await page.evaluate(async () => {
    const { logService } = await import('/src/lib/log/index.ts');
    const { addDays } = await import('/src/lib/recurrence.ts');
    const { dayKey } = await import('/src/features/water/water.ts');
    const { nightMinutes } = await import('/src/lib/sleep.ts');
    const today = dayKey(); let off = 18; const starts = [off];
    for (const g of [28, 29, 27, 28]) { off += g; starts.push(off); }
    for (const o of starts) { const start = addDays(today, -o); await logService('periods').create({ start, end: addDays(start, 4) }); }
    const lv = ['great', 'good', 'okay', 'low', 'rough'];
    for (let i = -12; i <= 0; i++) await logService('moodLog').create({ date: addDays(today, i), time: '20:00', mood: lv[(i + 12) % 5], colour: '#ffd66b', tags: [], ...(i === 0 ? { stress: 3 } : {}) });
    // ready-made names saved in English must still show in Croatian (display-time labels)
    await logService('supplements').create({ name: 'Zinc', dose: 15, doseUnit: 'mg', schedule: { kind: 'everyNDays', startDate: today, interval: 1 }, timesOfDay: ['noon'], withFood: true, reason: 'guide:zinc', basis: 'self', startedOn: today, pregnancySafe: null });
    await logService('inventory').create({ kind: 'food', name: 'Eggs', quantity: 6, unit: 'pcs', location: 'fridge', prices: [], addedOn: today });
    for (let i = 0; i < 7; i++) { const date = addDays(today, -i); await logService('sleepLog').create({ date, bedTime: '23:10', wakeTime: '07:00', durationMin: nightMinutes(date, '23:10', '07:00'), quality: 3 }); }
  });
  await page.waitForTimeout(800);

  const d = await parity(page);
  if (engName === 'chromium') {
    for (const k of d.missingHr) fail(`key missing in hr: ${k}`);
    for (const k of d.missingEn) fail(`key missing in en: ${k}`);
    lines.push(`keys: ${d.n} en keys, ${d.missingHr.length} missing in hr, ${d.missingEn.length} missing in en`);
  }
  const lang = await page.evaluate(() => document.documentElement.lang);
  if (lang !== 'hr') fail(`${engName}: <html lang> is "${lang}", expected hr`);

  for (const r of ROUTES) {
    if (SKIP.some((p) => r.startsWith(p))) continue;
    dbg('route', r);
    const t0 = Date.now(); // a stuck route fails loudly instead of hanging the whole run
    const watchdog = setTimeout(() => { console.error(`HANG: /${r} in ${engName} took over ${ROUTE_MS / 1000} s`); process.exit(1); }, ROUTE_MS);
    await page.evaluate(() => { location.hash = '#/cycle/history'; }); await page.waitForTimeout(150);
    await page.evaluate((h) => { location.hash = h; }, `#/${r}`);
    await page.waitForLoadState('networkidle'); await page.waitForTimeout(900);
    const found = new Map();
    const scan = async (tag) => { for (const [kind, t] of await page.evaluate(collect)) { const hs = flagText(t); if (hs.length) found.set(`${kind}|${t}`, `${tag} ${kind} "${t.slice(0, 90)}" (${hs.join('; ')})`); } };
    await scan('');
    // also each in-page tab / segmented option / chip once, so hidden-until-clicked panels are checked
    // the EN/HR language switch is not a tab: clicking it would flip the app to English mid-scan
    const tabs = page.locator('.shell__main .seg__btn:not([data-testid^=lang-toggle]), .shell__main .subtabs a, .shell__main [role=tab]');
    const n = Math.min(await tabs.count(), 14);
    for (let i = 0; i < n; i++) { try { await tabs.nth(i).click({ timeout: 800 }); await page.waitForTimeout(250); await scan(`[tab ${i + 1}]`); } catch {} }
    // openers: "Why?", details, add/edit/new sheets. Each one is opened, scanned and closed again.
    const openers = page.locator('.shell__main button:visible', { hasNotText: /kalendar/i, hasText: /^(Zašto\?|Detalji|Više|Dodaj.*|Uredi.*|Novi.*|Nova.*|Zapiši.*|Prikaži.*)$/ });
    const m = Math.min(await openers.count(), 10);
    for (let i = 0; i < m; i++) {
      try {
        await openers.nth(i).click({ timeout: 800 }); await page.waitForTimeout(350); await scan(`[open ${i + 1}]`);
        await page.keyboard.press('Escape'); await page.waitForTimeout(150);
        if (await page.locator('.ui-sheet, [role=dialog]').first().isVisible().catch(() => false)) { await page.locator('.ui-sheet button[aria-label], [role=dialog] button[aria-label]').first().click({ timeout: 500 }).catch(() => {}); }
      } catch {}
    }
    if (engName === 'chromium') {
      const hrTexts = new Map((await page.evaluate(collect)).map(([k, t]) => [`${k}|${t}`, t]));
      await page.evaluate(async () => { const { default: i18n } = await import('/src/i18n/index.ts'); await i18n.changeLanguage('en'); });
      await page.waitForTimeout(500);
      const enTexts = new Set((await page.evaluate(collect)).map(([k, t]) => `${k}|${t}`));
      await page.evaluate(async () => { const { default: i18n } = await import('/src/i18n/index.ts'); await i18n.changeLanguage('hr'); });
      await page.waitForTimeout(400);
      for (const [key, t] of hrTexts) if (enTexts.has(key) && t.split(/\s+/).length >= 2 && /[a-zA-Z]{3}/.test(t) && !SAME_OK.test(t)) found.set(`same|${t}`, `identical in EN and HR: "${t.slice(0, 90)}"`);
    }
    for (const m of found.values()) fail(`${engName} /${r}: ${m}`);
    clearTimeout(watchdog); dbg(`route /${r} ${engName}: ${Date.now() - t0} ms`);
    if (process.env.I18N_SHOW) lines.push(`ok ${engName} /${r}`);
  }
  // Quick add sheet + search palette
  await page.evaluate(() => { location.hash = '#/'; }); await page.waitForTimeout(500);
  for (const sel of ['[data-testid=quick-add], .quickadd__fab, [aria-label="Brzo dodaj"]']) {
    const b = page.locator(sel).first();
    if (await b.isVisible().catch(() => false)) { await b.click(); await page.waitForTimeout(500); for (const [kind, t] of await page.evaluate(collect)) for (const h of flagText(t)) fail(`${engName} quick-add: ${kind} "${t}" (${h})`); await page.keyboard.press('Escape'); }
  }
  if (errors.length) lines.push(`${engName} page errors: ${errors.slice(0, 3).join(' | ')}`);
  await browser.close();
}
console.log(lines.join('\n'));
console.log(failed ? 'check:i18n FAILED' : 'check:i18n OK');
process.exit(failed ? 1 : 0);
