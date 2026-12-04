// End-to-end test of the stable release flow (docs/stable.md). HEADLESS ONLY (WebKit + Chromium), spare ports, throwaway folders:
// it never touches releases/, data/ or the servers on 3000/3443/3001/3444.
//   node scripts/e2e-stable.mjs [--ref <commit>]   (the commit's server.js must read DATA_DIR; default HEAD)
// Flow: release 1 -> fresh profile per browser: PIN, water, reload, lock/unlock, data kept -> release 2 (same code + one marker file,
// a commit object made with git plumbing, no branch) -> "Updated" toast on next open, old shell cache gone, data kept -> rollback
// -> toast, data kept -> pair WebKit and Chromium through the stable server and sync water -> two more releases: only 3 kept ->
// a release with a higher DB_VERSION cannot be rolled back below it, and an older-database commit cannot be released over it.
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const ref = args.includes('--ref') ? args[args.indexOf('--ref') + 1] : 'HEAD';
const PORT = 3290, HTTPS_PORT = 3291, SMOKE = 3292;
const BASE = `https://localhost:${HTTPS_PORT}`;
const PIN = '246810';
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-e2e-stable-'));
const REL = path.join(work, 'releases'), DATA = path.join(work, 'data');
let failed = 0;
const ok = (c, m) => { console.log(`  ${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) failed++; };
const git = (a, input) => { const r = spawnSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', '--no-pager', ...a], { cwd: ROOT, encoding: 'utf8', input }); if (r.status) throw new Error(r.stderr); return r.stdout.trim(); };

function release(...extra) {
  const expectFail = extra[0] === 'expect-fail' && extra.shift();
  const r = spawnSync(process.execPath, ['scripts/release.mjs', '--no-restart', ...extra], { cwd: ROOT, encoding: 'utf8', env: { ...process.env, WB_RELEASES_DIR: REL, WB_SMOKE_PORT: String(SMOKE) } });
  const out = r.stdout + r.stderr;
  if (expectFail) return r.status === 0 ? null : out;
  if (r.status !== 0) { console.log(out); throw new Error(`release ${extra.join(' ')} failed`); }
  console.log(out.split('\n').filter((l) => /^(Release|Rolled|  (commit|sw|current|kept|removed))/.test(l)).join('\n'));
  return out;
}
const current = () => fs.readlinkSync(path.join(REL, 'current'));
const meta = (n = current()) => JSON.parse(fs.readFileSync(path.join(REL, n, 'RELEASE.json'), 'utf8'));

// "Stable" for the test: the release's own server.js, started from the resolved `current`, exactly as the launchd job does.
let srv = null;
async function startStable() {
  const dir = fs.realpathSync(path.join(REL, 'current'));
  const s = srv = spawn(process.execPath, ['server.js'], { cwd: dir, env: { ...process.env, NODE_ENV: 'production', PORT: String(PORT), HTTPS_PORT: String(HTTPS_PORT), DATA_DIR: DATA }, stdio: ['ignore', 'pipe', 'pipe'] });
  s.log = ''; s.stdout.on('data', (c) => { s.log += c; }); s.stderr.on('data', (c) => { s.log += c; });
  for (let i = 0; i < 60; i++) { if (srv.log.includes(`:${PORT}`) && srv.log.includes(`:${HTTPS_PORT}`)) return; await new Promise((r) => setTimeout(r, 250)); }
  throw new Error(`stable did not start:\n${srv.log}`);
}
async function stopStable() {
  if (!srv) return;
  const s = srv; srv = null;
  s.kill('SIGTERM');
  const code = await new Promise((r) => s.on('exit', (c) => r(c)));
  ok(code === 0 && s.log.includes('SIGTERM, closing'), `stable stops gracefully on SIGTERM (exit ${code})`);
}
async function restartStable() { await stopStable(); await startStable(); }

// A second commit for release 2: the same tree plus public/e2e-stable-marker.txt (changes the precache list, so the SW version).
function dbBumpCommit(base) { // the same tree with DB_VERSION + 1 in src/lib/db/schema.ts
  const swap = (treeish, name, entry) => git(['mktree'], `${git(['ls-tree', treeish]).split('\n').map((l) => (l.endsWith(`\t${name}`) ? entry : l)).join('\n')}\n`);
  const schema = git(['show', `${base}:src/lib/db/schema.ts`]).replace(/export const DB_VERSION = (\d+)/, (_, n) => `export const DB_VERSION = ${Number(n) + 1}`);
  const blob = git(['hash-object', '-w', '--stdin'], schema);
  const db = swap(`${base}:src/lib/db`, 'schema.ts', `100644 blob ${blob}\tschema.ts`);
  const lib = swap(`${base}:src/lib`, 'db', `040000 tree ${db}\tdb`);
  const src = swap(`${base}:src`, 'lib', `040000 tree ${lib}\tlib`);
  const top = swap(`${base}^{tree}`, 'src', `040000 tree ${src}\tsrc`);
  return git(['commit-tree', top, '-p', git(['rev-parse', base]), '-m', 'e2e-stable DB_VERSION + 1 (dangling, test only)']);
}
function markerCommit(base) {
  const blob = git(['hash-object', '-w', '--stdin'], `e2e-stable ${Date.now()}\n`);
  const pub = git(['ls-tree', `${base}:public`]);
  const pubTree = git(['mktree'], `${pub}\n100644 blob ${blob}\te2e-stable-marker.txt\n`);
  const top = git(['ls-tree', `${base}^{tree}`]).split('\n').map((l) => (l.endsWith('\tpublic') ? `040000 tree ${pubTree}\tpublic` : l)).join('\n');
  const tree = git(['mktree'], `${top}\n`);
  return git(['commit-tree', tree, '-p', git(['rev-parse', base]), '-m', 'e2e-stable marker (dangling, test only)']);
}

// ---- browser helpers ---------------------------------------------------------------------------------------------------------------
const enter = async (page) => { for (const d of PIN) await page.locator('.keypad__key', { hasText: new RegExp(`^${d}$`) }).click(); await page.locator('.keypad__key--ok').click(); };
async function open(dev) {
  for (const p of dev.ctx.pages()) await p.close();
  const page = dev.page = await dev.ctx.newPage();
  // Every toast text this page shows (a toast lasts 6 s and a newer one replaces it).
  await page.addInitScript(() => {
    window.__toasts = [];
    new MutationObserver(() => { for (const el of document.querySelectorAll('.snack__text')) if (!el.__seen) { el.__seen = true; window.__toasts.push(el.textContent); } })
      .observe(document, { childList: true, subtree: true });
  });
  page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(e.message)) { console.log(`  ${dev.name} pageerror: ${e.message}`); dev.errors++; } });
  await page.goto(`${BASE}/#/`, { waitUntil: 'load' });
  await page.locator('[data-testid=create-pin], [data-testid=unlock]').first().waitFor({ timeout: 20000 });
  if (await page.locator('[data-testid=create-pin]').isVisible()) { await enter(page); await page.waitForTimeout(250); await enter(page); } else await enter(page);
  const later = page.locator('[data-testid=setup-later]');
  if (await later.waitFor({ timeout: 4000 }).then(() => true, () => false)) await later.click();
  await page.locator('.shell').waitFor({ timeout: 20000 });
  return page;
}
const water = (page) => page.locator('[data-testid=water-total]').first().getAttribute('data-ml').then(Number);
const swInfo = (page) => page.evaluate(async () => {
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 10000))]);
  const ctl = navigator.serviceWorker.controller;
  const version = ctl ? await new Promise((resolve) => { const ch = new MessageChannel(); ch.port1.onmessage = (e) => resolve(e.data); ctl.postMessage({ type: 'version' }, [ch.port2]); setTimeout(() => resolve(null), 3000); }) : null;
  return { version, active: !!reg?.active, shells: (await caches.keys()).filter((k) => k.startsWith('wb-shell-')) };
});
/** Opens WellBee again (closing every tab first) until the new service worker runs this page, as a real "next open". */
async function openUntil(dev, version) {
  let info;
  for (let i = 0; i < 5; i++) {
    const page = await open(dev);
    info = await swInfo(page);
    const seen = await page.waitForFunction(() => window.__toasts.includes('Updated'), null, { timeout: 5000 }).then(() => true, () => false);
    if (process.env.DEBUG) console.log('   ', dev.name, i, info, await page.evaluate(() => [localStorage.getItem('wellbee-sw-version'), window.__toasts]));
    if (info.version === version) return { page, info, toast: seen, opens: i + 1 };
    await page.waitForTimeout(1500); // the new worker installs in the background while this (old) page is open
  }
  return { page: dev.page, info, toast: false, opens: 5 };
}

const devs = [];
try {
  console.log(`work dir ${work}`);
  console.log('\n== release 1 (full typecheck + tests) ==');
  release('--ref', ref);
  const r1 = current(), v1 = meta().swVersion;
  await startStable();
  ok(srv.log.includes(`data in ${DATA}`), 'stable runs with its DATA_DIR');

  for (const [name, type] of [['webkit', webkit], ['chromium', chromium]]) {
    // Chromium refuses a service worker behind a certificate error unless told to trust it (Safari asks once, then allows it).
    const browser = await type.launch({ headless: true, args: name === 'chromium' ? ['--ignore-certificate-errors'] : [] });
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 390, height: 844 } });
    devs.push({ name, browser, ctx, errors: 0 });
  }
  console.log('\n== fresh profiles: PIN, water, reload, lock and unlock ==');
  for (const d of devs) {
    const page = await open(d);
    const before = await water(page);
    await page.locator('[data-testid=water-plus]').first().click();
    await page.waitForFunction((b) => Number(document.querySelector('[data-testid=water-total]')?.getAttribute('data-ml')) > b, before);
    d.ml = await water(page);
    ok(d.ml > 0, `${d.name}: PIN created, water logged (${d.ml} ml)`);
    await page.reload();
    await page.locator('[data-testid=unlock]').waitFor({ timeout: 15000 });
    ok(true, `${d.name}: reload locks the app`);
    await enter(page);
    await page.locator('.shell').waitFor({ timeout: 15000 });
    ok(await water(page) === d.ml, `${d.name}: unlocked, water still ${d.ml} ml`);
    const info = await swInfo(page);
    ok(info.version === v1 && info.shells.length === 1, `${d.name}: service worker ${info.version} controls the page, caches ${info.shells.join(',')}`);
  }

  console.log('\n== release 2 (one marker file more), stable restarted ==');
  const c2 = markerCommit(ref);
  release('--ref', c2, '--skip-tests');
  const r2 = current(), v2 = meta().swVersion;
  ok(v2 !== v1, `new service worker version ${v1} -> ${v2}`);
  ok(meta().carriedFromPrevious >= 0 && fs.existsSync(path.join(REL, r2, 'dist', 'assets', meta(r1).assets[0])), 'release 1 hashed files still served by release 2');
  await restartStable();
  for (const d of devs) {
    const { page, info, toast, opens } = await openUntil(d, v2);
    ok(info.version === v2, `${d.name}: new build runs after ${opens} open(s)`);
    ok(toast, `${d.name}: "Updated" toast on that open`);
    ok(info.shells.length === 1 && info.shells[0] === `wb-shell-${v2}`, `${d.name}: old shell cache removed (${info.shells.join(',')})`);
    ok(await water(page) === d.ml, `${d.name}: data intact (${d.ml} ml)`);
  }

  console.log('\n== rollback ==');
  release('--rollback');
  ok(current() === r1, `current -> ${r1}`);
  await restartStable();
  for (const d of devs) {
    const { page, info, toast } = await openUntil(d, v1);
    ok(info.version === v1 && toast, `${d.name}: back on ${v1}, "Updated" toast`);
    ok(info.shells.length === 1 && info.shells[0] === `wb-shell-${v1}`, `${d.name}: one shell cache (${info.shells.join(',')})`);
    ok(await water(page) === d.ml, `${d.name}: data intact`);
  }

  console.log('\n== sync WebKit <-> Chromium through stable ==');
  const [A, B] = devs;
  await A.page.evaluate(() => { location.hash = '/settings/settings'; });
  await A.page.locator('[data-testid=add-device]').click();
  await A.page.locator('[data-testid=pair-code]').waitFor({ timeout: 15000 });
  const code = (await A.page.locator('[data-testid=pair-code]').innerText()).trim();
  await B.page.evaluate(() => { location.hash = '/settings/settings'; });
  await B.page.locator('[data-testid=join-device]').click();
  await B.page.locator('[data-testid=join-code]').fill(code);
  await B.page.locator('[data-testid=join-go]').click();
  await B.page.locator('[data-testid=sync-status][data-phase=synced]').waitFor({ timeout: 30000 });
  ok(true, `paired with code ${code}`);
  for (let i = 0; i < 2; i++) for (const d of devs) {
    await d.page.evaluate(() => { location.hash = '/'; }); // leaves the pairing offer on A
    await d.page.locator('[data-testid=water-total]').first().waitFor();
    await d.page.evaluate(() => { location.hash = '/settings/settings'; });
    await d.page.locator('[data-testid=sync-now]').click();
    await d.page.waitForTimeout(1500);
  }
  const groups = fs.readdirSync(path.join(DATA, 'sync'));
  ok(groups.length === 1, `one sync group in the stable DATA_DIR (${groups.length})`);
  for (const d of devs) {
    await d.page.evaluate(() => { location.hash = '/'; });
    await d.page.locator('[data-testid=water-total]').first().waitFor();
    const ml = await water(d.page);
    ok(ml === A.ml + B.ml, `${d.name}: sees both devices' water (${ml} ml)`);
  }

  console.log('\n== two more releases: only the last 3 are kept ==');
  release('--ref', c2, '--skip-tests');
  await new Promise((r) => setTimeout(r, 1100)); // names are per second
  release('--ref', ref, '--skip-tests');
  const kept = fs.readdirSync(REL).filter((n) => /^\d{8}-/.test(n));
  ok(kept.length === 3 && !kept.includes(r1) && kept.includes(r2) && kept.includes(current()), `kept ${kept.join(', ')}`);

  console.log('\n== database guard: no rollback below a database version a browser may have opened ==');
  await new Promise((r) => setTimeout(r, 1100));
  release('--ref', dbBumpCommit(ref), '--skip-tests');
  const bumped = current();
  const refused = release('expect-fail', '--rollback');
  ok(refused && /older database/.test(refused) && current() === bumped, 'rollback to an older IndexedDB version is refused, current unchanged');
  await new Promise((r) => setTimeout(r, 1100));
  const refused2 = release('expect-fail', '--ref', ref, '--skip-tests');
  ok(refused2 && /older than the running release/.test(refused2) && current() === bumped, 'releasing a commit with an older database is refused, current unchanged');
  for (const d of devs) ok(d.errors === 0, `${d.name}: no page errors`);
} catch (e) {
  failed++;
  console.error('FAIL', e.stack ?? e);
  if (srv) console.error(srv.log.slice(-2000));
} finally {
  for (const d of devs) await d.browser.close().catch(() => {});
  await stopStable().catch(() => {});
  spawnSync('chmod', ['-R', 'u+w', work]);
  fs.rmSync(work, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nall ok');
process.exit(failed ? 1 : 0);
