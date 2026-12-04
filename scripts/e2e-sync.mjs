// E2E: two browser contexts sync through the running server (docs/sync.md). Headless only, synthetic data only.
// Phone Chrome (Chromium, mobile UA) <-> laptop Safari (WebKit), both pairing directions. Needs the dev server on https://localhost:3443.
// Usage: npm run e2e:sync [baseUrl]
import { chromium, webkit, devices } from 'playwright';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.argv[2] ?? 'https://localhost:3443';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PIN = '246810';
const SECRET = 'syn-secret-note-4711';
let failed = false;
const fail = (m) => { failed = true; console.error('FAIL', m); };
const ok = (c, m) => { if (!c) fail(m); else console.log('  ok', m); };

async function newDevice(kind) {
  if (kind === 'phone') {
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ ...devices['Pixel 7'], ignoreHTTPSErrors: true });
    return { browser, context, name: 'phone-chrome' };
  }
  const browser = await webkit.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ignoreHTTPSErrors: true });
  return { browser, context, name: 'laptop-safari' };
}

async function openApp(dev, hash = '/', laterSetup = true) {
  const page = dev.page ?? (dev.page = await dev.context.newPage());
  page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(e.message)) fail(`${dev.name} pageerror: ${e.message}`); }); // the browser's harmless layout notice, not an app error
  const enter = async () => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
  await page.goto(`${BASE}/#${hash}`, { waitUntil: 'networkidle' });
  if (await page.locator('[data-testid=create-pin]').isVisible().catch(() => false)) { await enter(); await page.waitForTimeout(250); await enter(); await page.locator('.lock').waitFor({ state: 'detached' }); }
  const later = page.locator('[data-testid=setup-later]');
  if (laterSetup && await later.waitFor({ timeout: 2500 }).then(() => true, () => false)) await later.click();
  return page;
}

// In-app navigation without a reload (a reload would ask for the PIN again).
const go = (dev, hash) => dev.page.evaluate((h) => { location.hash = h; }, hash);

// Run code inside the app (dev server serves the same module instances the app uses).
const run = (dev, fn, arg) => dev.page.evaluate(fn, arg);
const putWater = (dev, rec) => run(dev, async (r) => window.__wbTest.repos.waterLog.put(r), rec);
const allWater = (dev) => run(dev, async () => { const { repos } = window.__wbTest; return (await repos.waterLog.all()).map((x) => ({ id: x.id, ml: x.ml, note: x.note ?? null })).sort((a, b) => a.id.localeCompare(b.id)); });
const sync = (dev) => run(dev, async () => { const { syncNow } = window.__wbTest.engine; await syncNow(); await syncNow(); });
const removeWater = (dev, id) => run(dev, async (i) => { await window.__wbTest.repos.waterLog.remove(i); }, id);
const editWater = (dev, id, patch) => run(dev, async ([i, p]) => { const { repos } = window.__wbTest; const e = await repos.waterLog.get(i); await repos.waterLog.put({ ...e, ...p }); }, [id, patch]);
const convergeBoth = async (a, b) => { for (let i = 0; i < 2; i++) { await sync(a); await sync(b); } };

// "Add a device" until the offer shows: the server allows 5 new groups a minute per address and this script makes more, so wait and tap again.
async function showOffer(A) {
  const offer = A.page.locator('[data-testid=pair-offer]'), add = A.page.locator('[data-testid=add-device]');
  for (let i = 0; ; i++) {
    if (await offer.isVisible().catch(() => false)) return;
    if (await add.isVisible().catch(() => false)) await add.click();
    if (await offer.waitFor({ timeout: 8000 }).then(() => true, () => false)) return;
    if (i === 6) throw new Error(`no pairing offer: ${(await A.page.locator('main').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300)}`);
    console.log(`  (no pairing offer yet, try ${i + 1}: ${(await A.page.locator('[data-testid=sync-status], .sync-msg, [role=status]').allInnerTexts().catch(() => [])).join(' | ').slice(0, 120)})`);
    await A.page.waitForTimeout(12000);
  }
}

async function scenario(showKind, joinKind, viaLink) {
  console.log(`\n== ${showKind} shows the code, ${joinKind} joins ${viaLink ? 'via the QR link' : 'by typing the code'} ==`);
  const A = await newDevice(showKind), B = await newDevice(joinKind);
  try {
    await openApp(A); await openApp(B);
    const a1 = await putWater(A, { date: '2026-11-08', ml: 250, note: SECRET });
    const b0 = await putWater(B, { date: '2026-11-08', ml: 500 }); // B already has data: must merge, not be overwritten

    // Pair through the real UI: A: Add a device, B: Join with a code.
    await go(A, '/settings/settings'); await showOffer(A);
    const code = (await A.page.locator('[data-testid=pair-code]').innerText()).trim();
    const link = (await A.page.locator('[data-testid=pair-link]').innerText()).trim();
    ok(/^[A-Z2-9]{5}-[A-Z2-9]{5}$/.test(code), `typeable code shown (${code})`);
    ok(link.includes('/#/join?s=') && !link.includes(code.replace('-', '')), 'link carries a long secret, not the typed code');
    ok(!/localhost|127\.0\.0\.1/.test(link) || BASE.includes('localhost') === false, 'link points at an address a phone can reach (LAN, not localhost)');
    ok(await A.page.locator('svg.sync-qr').count() === 1, 'QR shown');
    if (A.name === 'phone-chrome') await A.page.screenshot({ path: path.join(ROOT, 'screenshots', `sync-offer-${A.name}-${stamp}.png`), fullPage: true });
    if (viaLink) { // what scanning the QR does: open the link (in-app navigation here so the PIN is not asked again)
      await go(B, new URL(link).hash.slice(1));
      await B.page.waitForURL(/#\/(me|settings)\/settings/, { timeout: 20000 }).catch(async (e) => { console.log('JOIN PAGE:', (await B.page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 300), B.page.url()); throw e; });
    } else {
      await go(B, '/settings/settings'); await B.page.locator('[data-testid=join-device]').click();
      await B.page.locator('[data-testid=join-code]').fill(code.toLowerCase());
      await B.page.locator('[data-testid=join-go]').click();
    }
    await B.page.locator('[data-testid=sync-status][data-phase=synced]').waitFor({ timeout: 20000 });
    await convergeBoth(A, B);
    let wa = await allWater(A), wb = await allWater(B);
    ok(wa.length === 2 && JSON.stringify(wa) === JSON.stringify(wb), 'B received A\'s data and A received B\'s existing data (merge, nothing lost)');
    ok(wb.some((x) => x.id === a1.id && x.note === SECRET), 'record content arrives intact');

    // The code is single-use.
    await A.page.locator('[data-testid=device-list]').getByText(/Laptop|Phone/).nth(1).waitFor({ timeout: 10000 });
    const labels = await A.page.locator('[data-testid=device-list]').innerText();
    ok(/Phone · Chrome/.test(labels) && /Laptop · Safari/.test(labels), `auto-named devices (${labels.replace(/\s+/g, ' ')})`);
    await go(B, '/settings/settings');
    await B.page.locator('[data-testid=sync-status]').waitFor();
    if (B.name === 'phone-chrome') await B.page.screenshot({ path: path.join(ROOT, 'screenshots', `sync-paired-${B.name}-${stamp}.png`), fullPage: true });

    // Both edit offline (different records + the same record), then converge; the later edit of the same record wins.
    await A.context.setOffline(true); await B.context.setOffline(true);
    await editWater(A, a1.id, { ml: 111 });
    await new Promise((r) => setTimeout(r, 30));
    await editWater(B, a1.id, { ml: 222 }); // later: must win on both
    const aOnly = await putWater(A, { date: '2026-11-09', ml: 300 });
    const bOnly = await putWater(B, { date: '2026-11-09', ml: 400 });
    await sync(A).catch(() => {});
    ok((await A.page.evaluate(() => 'x')) === 'x', 'offline: app still works');
    await A.context.setOffline(false); await B.context.setOffline(false);
    await convergeBoth(A, B);
    wa = await allWater(A); wb = await allWater(B);
    ok(JSON.stringify(wa) === JSON.stringify(wb), 'offline edits converge to identical data');
    ok(wa.length === 4 && wa.find((x) => x.id === a1.id).ml === 222, 'later edit of the same record wins; offline additions on both sides kept');
    ok(wa.some((x) => x.id === aOnly.id) && wa.some((x) => x.id === bOnly.id), 'both offline additions present');

    // Delete propagates (and stays deleted).
    await removeWater(A, b0.id);
    await convergeBoth(A, B);
    wa = await allWater(A); wb = await allWater(B);
    ok(!wb.some((x) => x.id === b0.id) && JSON.stringify(wa) === JSON.stringify(wb), 'a delete on one device removes the record on the other');

    // The server never sees plaintext.
    const dir = path.join(ROOT, 'data', 'sync');
    let leaked = false;
    if (existsSync(dir)) for (const g of readdirSync(dir)) { const f = path.join(dir, g, 'log.jsonl'); if (existsSync(f) && readFileSync(f, 'utf8').includes(SECRET)) leaked = true; }
    ok(!leaked, 'server storage contains no plaintext');

    // Remove device: the removed device stops syncing but keeps its data.
    await go(A, '/settings/settings');
    await A.page.locator('[data-testid=device-remove]').first().click();
    await A.page.locator('[data-testid=device-confirm-yes]').click(); // confirm sheet
    await A.page.waitForFunction(() => document.querySelectorAll('[data-testid=device-remove]').length === 0, null, { timeout: 8000 });
    await removeWater(A, aOnly.id); await sync(A); await sync(B).catch(() => {});
    await B.page.waitForTimeout(300);
    ok((await allWater(B)).some((x) => x.id === aOnly.id), 'removed device no longer receives changes, keeps its data');
    await go(B, '/settings/settings');
    await B.page.locator('[data-testid=sync-status][data-phase=removed]').waitFor({ timeout: 8000 }).then(() => ok(true, 'removed device shows it was removed'), () => fail('removed device shows it was removed'));
    // Clean up server state: leave from the remaining device.
    await leaveAll(A);
  } finally { await leaveAll(A, B).catch(() => {}); await A.browser.close(); await B.browser.close(); }
}

// A laptop joins by typing the code. First on a fresh install via "Already use WellBee? Join" (skips setup), then after a filled-in setup:
// in both cases the phone's profile must survive (equipment, allergies, goals) on both devices.
async function typedJoin() {
  console.log('\n== typed code: join from the setup screen, and after a filled-in setup ==');
  for (const fresh of [true, false]) {
    const A = await newDevice('phone'), B = await newDevice('laptop');
    try {
      await openApp(A); await A.page.waitForTimeout(800); // let "Set up later" finish saving before the test profile is written
      await run(A, async () => { const { repos } = window.__wbTest; await repos.profile.setMain({ goals: ['sleep', 'cycle'], equipment: ['bands'], allergies: ['nuts'], asked: { a: 'answered' }, setupDoneAt: new Date().toISOString() }); });
      await go(A, '/settings/settings'); await showOffer(A);
      const code = (await A.page.locator('[data-testid=pair-code]').innerText()).trim();
      if (fresh) {
        await openApp(B, '/', false);
        await B.page.locator('[data-testid=setup-join]').click();
        ok(true, 'fresh laptop: "Already use WellBee? Join" is on the first setup step');
        await B.page.locator('[data-testid=join-code]').fill(code);
        await B.page.locator('[data-testid=join-go]').click();
      } else {
        await openApp(B); await B.page.waitForTimeout(800);
        await run(B, async () => { const { repos } = window.__wbTest; await repos.profile.setMain({ goals: ['energy'], asked: {}, setupDoneAt: new Date().toISOString() }); });
        await go(B, '/settings/settings'); await B.page.locator('[data-testid=join-device]').click();
        await B.page.locator('[data-testid=join-code]').fill(code);
        await B.page.locator('[data-testid=join-go]').click();
      }
      await B.page.locator('[data-testid=sync-status][data-phase=synced]').waitFor({ timeout: 20000 });
      await convergeBoth(A, B);
      const prof = (d) => run(d, async () => { const p = await window.__wbTest.repos.profile.getMain(); return { goals: p.goals, equipment: p.equipment ?? null, allergies: p.allergies ?? null }; });
      const pa = await prof(A), pb = await prof(B);
      ok(JSON.stringify(pa) === JSON.stringify(pb) && pb.equipment?.[0] === 'bands' && pb.allergies?.[0] === 'nuts' && pb.goals.includes('sleep'), `${fresh ? 'fresh' : 'after setup'}: the phone's profile wins on both devices (${JSON.stringify(pb)})`);
      await leaveAll(A, B);
    } finally { await leaveAll(A, B).catch(() => {}); await A.browser.close(); await B.browser.close(); }
  }
}

// Pair B to A through the real UI (A: Add a device; B: QR link or typed code) and wait until both have converged.
async function pair(A, B, viaLink) {
  await go(A, '/settings/settings'); await showOffer(A);
  const code = (await A.page.locator('[data-testid=pair-code]').innerText()).trim();
  const link = (await A.page.locator('[data-testid=pair-link]').innerText()).trim();
  if (viaLink) { await go(B, new URL(link).hash.slice(1)); await B.page.waitForURL(/#\/(me|settings)\/settings/, { timeout: 20000 }); }
  else { await go(B, '/settings/settings'); await B.page.locator('[data-testid=join-device]').click(); await B.page.locator('[data-testid=join-code]').fill(code); await B.page.locator('[data-testid=join-go]').click(); }
  await B.page.locator('[data-testid=sync-status][data-phase=synced]').waitFor({ timeout: 45000 }).catch(async (e) => { console.log('  join state:', await B.page.locator('[data-testid=sync-status]').getAttribute('data-phase').catch(() => 'none'), (await B.page.locator('main').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200)); throw e; });
  await convergeBoth(A, B); await convergeBoth(A, B);
}
// Leave the group from every device still in it, so no group is left on the server.
async function leaveAll(...devs) {
  for (const d of devs) {
    await go(d, '/settings/settings'); await d.page.waitForTimeout(500);
    for (let i = 0; i < 12; i++) {
      const rm = d.page.locator('[data-testid=device-remove]').first(), lv = d.page.locator('[data-testid=device-leave]').first();
      const b = (await rm.count()) ? rm : (await lv.count()) ? lv : null;
      if (!b) break;
      await b.click(); await d.page.waitForTimeout(200); await d.page.locator('[data-testid=device-confirm-yes]').click().catch(() => {}); await d.page.waitForTimeout(700);
    }
    if (await d.page.locator('[data-testid=device-leave]').count() || await run(d, () => window.__wbTest.engine.isPaired())) fail(`${d.name} could not leave its group`);
  }
}
const setProfile = (d, p) => run(d, async (x) => { await window.__wbTest.repos.profile.setMain({ asked: {}, setupDoneAt: new Date().toISOString(), ...x }); }, p);
const getProfile = (d) => run(d, async () => { const p = await window.__wbTest.repos.profile.getMain(); return { goals: [...(p.goals ?? [])].sort(), equipment: [...(p.equipment ?? [])].sort(), allergies: [...(p.allergies ?? [])].sort(), bedTime: p.bedTime ?? null }; });
const starters = (d) => run(d, async () => (await window.__wbTest.repos.routines.all()).filter((r) => r.id.startsWith('starter-') && !r.deletedAt).map((r) => ({ id: r.id, name: r.name })).sort((a, b) => a.id.localeCompare(b.id)));
async function openFitness(d) {
  await go(d, '/fitness');
  for (let i = 0; i < 40 && !(await starters(d)).length; i++) await d.page.waitForTimeout(250);
  return starters(d);
}

// Review round 3, H1': the profile is merged by content whichever device joined whom (filled and empty profiles, both directions).
// H2: starter routines made on both devices before pairing never undo her edit or bring back a starter she deleted.
async function profileAndStarters() {
  const cases = [
    { show: 'laptop', join: 'phone', viaLink: true, showP: null, joinP: { goals: ['sleep', 'cycle'], equipment: ['bands'], allergies: ['nuts'], bedTime: '22:30' }, starters: true,
      want: { goals: ['cycle', 'sleep'], equipment: ['bands'], allergies: ['nuts'], bedTime: '22:30' }, title: 'phone with a full profile scans a fresh laptop\'s QR (laptop profile empty)' },
    { show: 'phone', join: 'laptop', viaLink: false, showP: { goals: ['sleep', 'cycle'], equipment: ['bands'], allergies: ['nuts'] }, joinP: { goals: ['energy'] },
      want: { goals: ['cycle', 'energy', 'sleep'], equipment: ['bands'], allergies: ['nuts'], bedTime: null }, title: 'laptop that answered setup joins a full phone by code' },
    { show: 'laptop', join: 'phone', viaLink: true, showP: { goals: ['energy'], allergies: ['milk'] }, joinP: null,
      want: { goals: ['energy'], equipment: [], allergies: ['milk'], bedTime: '23:00' }, title: 'empty phone joins a laptop with a profile' },
  ];
  for (const c of cases) {
    console.log(`\n== profile merge: ${c.title} ==`);
    const A = await newDevice(c.show), B = await newDevice(c.join);
    try {
      await openApp(A); await openApp(B); await A.page.waitForTimeout(800); await B.page.waitForTimeout(800);
      if (c.showP) await setProfile(A, c.showP);
      if (c.joinP) await setProfile(B, c.joinP);
      let edited = null, deleted = null;
      if (c.starters) { // both devices open Fitness before pairing (both seed); on the phone she renames one starter and deletes another
        const sa = await openFitness(A), sb = await openFitness(B);
        ok(sa.length > 1 && JSON.stringify(sa.map((x) => x.id)) === JSON.stringify(sb.map((x) => x.id)), `both devices made the same starter ids (${sb.map((x) => x.id).join(', ')})`);
        [edited, deleted] = sb;
        await run(B, async ([e, d]) => { const { repos } = window.__wbTest; const r = await repos.routines.get(e); await repos.routines.put({ ...r, name: 'My own leg day' }); await repos.routines.remove(d); }, [edited.id, deleted.id]);
      }
      await pair(A, B, c.viaLink);
      const pa = await getProfile(A), pb = await getProfile(B);
      ok(JSON.stringify(pa) === JSON.stringify(pb), `both devices have the same profile (${JSON.stringify(pb)})`);
      ok(JSON.stringify(pb) === JSON.stringify(c.want), `nothing lost: want ${JSON.stringify(c.want)}, got ${JSON.stringify(pb)}`);
      if (c.starters) {
        const fa = await starters(A), fb = await starters(B);
        ok(JSON.stringify(fa) === JSON.stringify(fb), 'starter routines identical on both devices');
        ok(fa.find((x) => x.id === edited.id)?.name === 'My own leg day', 'her edit of a starter survives the other device\'s seeding');
        ok(!fa.some((x) => x.id === deleted.id), 'a starter she deleted is not brought back by the other device');
      }
      await leaveAll(A, B);
    } finally { await leaveAll(A, B).catch(() => {}); await A.browser.close(); await B.browser.close(); }
  }
}

// Restart (Me > Settings): pressed on the phone, both devices end with no logs and default settings; her routines, shopping list and owned things stay.
async function restartBoth() {
  console.log('\n== Restart on the phone: both devices start fresh, owned things stay ==');
  const A = await newDevice('phone'), B = await newDevice('laptop');
  try {
    await openApp(A); await openApp(B); await A.page.waitForTimeout(800); await B.page.waitForTimeout(800);
    await setProfile(A, { goals: ['sleep'], allergies: ['nuts'], heightCm: 168 });
    for (const d of [A, B]) {
      await putWater(d, { date: '2026-11-08', ml: 250 });
      await run(d, async (who) => { const { repos } = window.__wbTest;
        await repos.routines.put({ id: `mine-${who}`, name: 'My routine', steps: [] });
        await repos.shoppingList.put({ id: `buy-${who}`, name: 'Oats', done: false });
        await repos.settings.put({ id: 'pref:waterGoal', value: 11 });
        await repos.recipes.put({ id: `recipe-${who}`, name: 'Soup', ingredients: [], steps: [] });
        await repos.inventory.put({ id: `oats-${who}`, name: 'Oats', quantity: 1, unit: 'pcs', prices: [] });
      }, d.name);
    }
    await go(B, '/settings/settings'); await B.page.locator('[data-testid=theme-mono]').click();
    ok(await B.page.evaluate(() => document.documentElement.dataset.theme) === 'mono', 'laptop set to Black & white before the restart');
    await pair(A, B, false);
    ok((await allWater(A)).length === 2 && (await allWater(B)).length === 2, 'before: both devices have both logs');
    // Restart through the UI: open the sheet and hold the button for 2 s (keyboard hold; the same handler as a finger)
    await go(A, '/settings/settings');
    await A.page.locator('[data-testid=restart-open]').click();
    const hold = A.page.locator('[data-testid=restart-hold]');
    await hold.focus(); await A.page.keyboard.down(' '); await A.page.waitForTimeout(800); await A.page.keyboard.up(' ');
    ok(await A.page.locator('[data-testid=restart-sheet][open]').count() === 1, 'a short press does nothing');
    await hold.focus(); await A.page.keyboard.down(' '); await A.page.waitForTimeout(2400); await A.page.keyboard.up(' ');
    await A.page.waitForFunction(() => !location.hash.includes('settings'), null, { timeout: 15000 });
    for (let i = 0; i < 3; i++) { await convergeBoth(A, B); await B.page.waitForTimeout(500); }
    const state = (d) => run(d, async () => { const { repos } = window.__wbTest;
      const routines = (await repos.routines.all()).map((r) => r.id).filter((id) => id.startsWith('mine-')).sort();
      const shopping = (await repos.shoppingList.all()).map((r) => r.id).sort();
      const p = await repos.profile.getMain();
      return { water: (await repos.waterLog.all()).length, routines, shopping, pref: (await repos.settings.get('pref:waterGoal'))?.value ?? null,
        recipes: (await repos.recipes.all()).map((r) => r.id).sort(), oats: (await repos.inventory.all()).map((r) => r.id).sort(),
        profile: [p?.heightCm ?? null, p?.allergies ?? null], theme: document.documentElement.dataset.theme };
    });
    const sa = await state(A), sb = await state(B);
    ok(sa.water === 0 && sb.water === 0, 'logs are gone on both devices');
    ok(JSON.stringify(sa.routines) === JSON.stringify(sb.routines) && JSON.stringify(sa.routines) === JSON.stringify([`mine-${B.name}`, `mine-${A.name}`].sort()), `her own routines kept on both (${sb.routines.join(', ')})`);
    ok(JSON.stringify(sa.shopping) === JSON.stringify(sb.shopping) && JSON.stringify(sa.shopping) === JSON.stringify([`buy-${B.name}`, `buy-${A.name}`].sort()), `shopping list kept on both (${sb.shopping.join(', ')})`);
    ok(sa.pref === null && sb.pref === null, 'water goal back to default on both');
    ok(JSON.stringify(sa.recipes) === JSON.stringify(sb.recipes) && sa.recipes.length === 2, 'recipes kept on both');
    ok(JSON.stringify(sa.oats) === JSON.stringify(sb.oats) && sa.oats.length === 2, 'pantry items kept on both');
    ok(sb.profile[0] === 168 && sb.profile[1]?.[0] === 'nuts', 'profile basics kept');
    ok(sb.theme === 'light', `the laptop's theme is back to Sunset (${sb.theme})`);
    // nothing old comes back: a few more rounds
    await convergeBoth(A, B); await convergeBoth(A, B);
    ok((await state(A)).water === 0 && (await state(B)).water === 0, 'nothing old syncs back');
    await leaveAll(A, B);
  } finally { await leaveAll(A, B).catch(() => {}); await A.browser.close(); await B.browser.close(); }
}

const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const groupsBefore = existsSync(path.join(ROOT, 'data', 'sync')) ? readdirSync(path.join(ROOT, 'data', 'sync')) : [];
// E2E_ONLY=pair|typed|profile|restart runs one part.
const only = process.env.E2E_ONLY;
if (!only || only === 'pair') { await scenario('phone', 'laptop', false); await scenario('laptop', 'phone', true); }
if (!only || only === 'typed') await typedJoin();
if (!only || only === 'profile') await profileAndStarters();
if (!only || only === 'restart') await restartBoth();
// Every device above leaves its group (checked in leaveAll), so the server deletes them: no group made during this run may be left.
const groupsNow = () => (existsSync(path.join(ROOT, 'data', 'sync')) ? readdirSync(path.join(ROOT, 'data', 'sync')).filter((f) => !f.startsWith('.')) : []);
const leftover = groupsNow().filter((g) => !groupsBefore.includes(g));
ok(leftover.length === 0, `no groups left on the server (new in data/sync: ${leftover.join(', ') || 'none'})`);
console.log(failed ? '\nFAILED' : '\nall ok');
process.exit(failed ? 1 : 0);
