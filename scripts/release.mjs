#!/usr/bin/env node
// Stable release (docs/stable.md). Builds an immutable release folder from a COMMIT (never the working tree), tests it, smoke-tests it
// on a spare port with a throwaway data dir, switches the `current` symlink atomically and restarts only the stable service.
//   npm run release                 release HEAD
//   npm run release -- --ref <sha>  release another commit
//   npm run release:rollback        switch `current` back to the previous release and restart stable
// Flags: --no-restart (switch only), --skip-tests (refused for the real releases/ folder), --force (allow a database version going
// back, on release or rollback: only safe when no browser opened the newer one). Never reads or writes data/.
// Env (tests only): WB_RELEASES_DIR, WB_SMOKE_PORT (default 3190, https = +1), WB_KEEP (default 3).
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import https from 'node:https';
import http from 'node:http';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_RELEASES = path.join(ROOT, 'releases');
const RELEASES = path.resolve(process.env.WB_RELEASES_DIR || DEFAULT_RELEASES);
const CURRENT = path.join(RELEASES, 'current');
const KEEP = Math.max(2, Number(process.env.WB_KEEP) || 3);
const SMOKE_PORT = Number(process.env.WB_SMOKE_PORT) || 3190;
const LABEL = 'com.wellbee.stable';
const STABLE_HTTPS = 'https://localhost:3443';
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const opt = (f) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : undefined; };
const NAME_RE = /^\d{8}-\d{6}-[0-9a-f]{7,}$/;
// Read-only things a release shares with the repo (gitignored, too big or private to copy). data/ is never linked: stable gets it
// through DATA_DIR, so a smoke test can never reach the real sync store.
const SHARED = ['certs', 'models', 'dist-apk'];

const t0 = Date.now();
const log = (m) => console.log(`release: ${m}`);
const die = (m) => { console.error(`release: FAILED: ${m}`); process.exit(1); };
const git = (...a) => {
  const r = spawnSync('git', ['-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', '-c', 'core.pager=cat', '--no-pager', ...a], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 26 });
  if (r.status !== 0) die(`git ${a.join(' ')}: ${r.stderr.trim()}`);
  return r.stdout.trim();
};
const run = (cmd, cwd, env = {}) => {
  log(`$ ${cmd}`);
  const r = spawnSync('/bin/sh', ['-c', cmd], { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error(`${cmd} exited ${r.status}`);
};
const releases = () => (fs.existsSync(RELEASES) ? fs.readdirSync(RELEASES).filter((n) => NAME_RE.test(n)).sort() : []);
const currentName = () => { try { return path.basename(fs.readlinkSync(CURRENT)); } catch { return null; } };
const readMeta = (name) => { try { return JSON.parse(fs.readFileSync(path.join(RELEASES, name, 'RELEASE.json'), 'utf8')); } catch { return {}; } };

function lock() {
  fs.mkdirSync(RELEASES, { recursive: true });
  const f = path.join(RELEASES, '.lock');
  try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); } catch {
    const pid = Number(fs.readFileSync(f, 'utf8'));
    let alive = false; try { process.kill(pid, 0); alive = true; } catch { /* stale */ }
    if (alive) die(`another release is running (pid ${pid})`);
    fs.writeFileSync(f, String(process.pid));
  }
  process.on('exit', () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.rmSync(f); } catch { /* gone */ } });
}

/** Atomic switch: a new symlink renamed over the old one, so `current` always points at a whole release. */
function switchTo(name) {
  const tmp = `${CURRENT}.${process.pid}`;
  fs.rmSync(tmp, { force: true });
  fs.symlinkSync(name, tmp);
  fs.renameSync(tmp, CURRENT);
  fs.appendFileSync(path.join(RELEASES, 'history.log'), `${new Date().toISOString()} current -> ${name}\n`);
}

// ---- stable service (launchd) ----------------------------------------------------------------------------------------------------
const uid = os.userInfo().uid;
const serviceLoaded = () => spawnSync('launchctl', ['print', `gui/${uid}/${LABEL}`], { stdio: 'ignore' }).status === 0;
const get = (url) => new Promise((resolve) => {
  const lib = url.startsWith('https') ? https : http;
  const req = lib.get(url, { rejectUnauthorized: false, timeout: 15000 }, (res) => {
    const chunks = []; let size = 0;
    res.on('data', (c) => { size += c.length; if (size < 4 << 20) chunks.push(c); });
    res.on('end', () => resolve({ status: res.statusCode, type: String(res.headers['content-type'] ?? ''), body: Buffer.concat(chunks).toString('utf8'), size }));
  });
  req.on('error', (e) => resolve({ status: 0, type: '', body: String(e.message), size: 0 }));
  req.on('timeout', () => req.destroy(new Error('timeout')));
});
const waitHealth = async (base, ms) => {
  for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 500))) {
    const r = await get(`${base}/api/health`);
    if (r.status === 200) return true;
  }
  return false;
};
async function restartStable(name) {
  if (flag('--no-restart')) return 'not restarted (--no-restart)';
  if (!serviceLoaded()) return `not restarted: launchd job ${LABEL} is not loaded (see docs/stable.md); it runs ${name} when started`;
  log(`restarting ${LABEL}`);
  const r = spawnSync('launchctl', ['kickstart', '-k', `gui/${uid}/${LABEL}`], { encoding: 'utf8' });
  if (r.status !== 0) return `restart FAILED: ${r.stderr.trim()}`;
  if (!(await waitHealth(STABLE_HTTPS, 45000))) return `restarted, but ${STABLE_HTTPS}/api/health did not answer in 45 s: check logs/stable.log`;
  const sw = await get(`${STABLE_HTTPS}/sw.js`);
  const v = readMeta(name).swVersion;
  return sw.body.includes(JSON.stringify(v)) ? `restarted, ${STABLE_HTTPS} serves ${name}` : `restarted, but ${STABLE_HTTPS}/sw.js is not version ${v}`;
}

// ---- runtime dependencies (only what server.js and server/ import) ------------------------------------------------------------
function copyRuntimeDeps(dir) {
  const files = ['server.js', ...fs.readdirSync(path.join(dir, 'server')).filter((f) => f.endsWith('.js')).map((f) => `server/${f}`)];
  const roots = new Set();
  for (const f of files) {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const m of src.matchAll(/(?:from\s+|import\s*\(\s*)['"]([^'"./][^'"]*)['"]/g)) {
      const spec = m[1];
      if (spec.startsWith('node:')) continue;
      const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
      if (name !== 'vite') roots.add(name); // vite is the dev-only middleware (dynamic import outside production)
    }
  }
  const nm = path.join(ROOT, 'node_modules');
  const out = path.join(dir, 'node_modules');
  const seen = new Set();
  // Resolve like Node: the nearest node_modules/<name> walking up from the requiring package, ending at the repo's node_modules.
  const resolveFrom = (fromDir, name) => {
    for (let d = fromDir; d.startsWith(nm); d = path.dirname(d)) {
      const p = path.join(d, 'node_modules', name);
      if (fs.existsSync(path.join(p, 'package.json'))) return p;
      if (d === nm) break;
    }
    const top = path.join(nm, name);
    return fs.existsSync(path.join(top, 'package.json')) ? top : null;
  };
  const visit = (pkgDir) => {
    if (seen.has(pkgDir)) return;
    seen.add(pkgDir);
    const pj = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8'));
    for (const dep of Object.keys({ ...pj.dependencies, ...pj.optionalDependencies })) {
      const p = resolveFrom(pkgDir, dep);
      if (p) visit(p); else if (!(dep in (pj.optionalDependencies ?? {}))) throw new Error(`runtime dependency ${dep} (of ${pj.name}) not installed`);
    }
  };
  for (const r of roots) { const p = resolveFrom(nm, r); if (!p) throw new Error(`server imports ${r}, not installed`); visit(p); }
  // Copy each top-level package once (nested node_modules come along with their parent).
  const tops = [...seen].filter((p) => path.dirname(p) === nm || path.dirname(path.dirname(p)) === nm && path.basename(path.dirname(p)).startsWith('@'));
  for (const p of tops) fs.cpSync(p, path.join(out, path.relative(nm, p)), { recursive: true, dereference: true });
  return { roots: [...roots], packages: tops.length };
}

// ---- smoke test on a spare port with a throwaway DATA_DIR -----------------------------------------------------------------------
async function smoke(dir) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'wb-smoke-'));
  const base = `http://localhost:${SMOKE_PORT}`, sbase = `https://localhost:${SMOKE_PORT + 1}`;
  const child = spawn(process.execPath, ['server.js'], { cwd: dir, env: { ...process.env, NODE_ENV: 'production', PORT: String(SMOKE_PORT), HTTPS_PORT: String(SMOKE_PORT + 1), DATA_DIR: data }, stdio: ['ignore', 'pipe', 'pipe'] });
  let out = ''; child.stdout.on('data', (c) => { out += c; }); child.stderr.on('data', (c) => { out += c; });
  const problems = [];
  const check = (ok, what) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) problems.push(what); };
  try {
    if (!(await waitHealth(base, 20000))) throw new Error(`server did not start on ${base}:\n${out}`);
    check(out.includes(data), `serves with DATA_DIR ${data} (never the real data/)`);
    const meta = readJson(path.join(dir, 'RELEASE.json'));
    const idx = await get(`${base}/`);
    check(idx.status === 200 && /text\/html/.test(idx.type) && idx.body.includes('id="root"'), 'GET / (index.html)');
    const assets = [...idx.body.matchAll(/(?:src|href)="\.?\/?((?:assets|ocr)\/[^"]+)"/g)].map((m) => m[1]);
    check(assets.length > 0, `index.html references ${assets.length} built assets`);
    const bad = [];
    for (const a of assets) { const r = await get(`${base}/${a}`); if (r.status !== 200 || /text\/html/.test(r.type)) bad.push(`${a} ${r.status}`); }
    check(bad.length === 0, `GET each of them${bad.length ? `: ${bad.join(', ')}` : ''}`);
    const sw = await get(`${base}/sw.js`);
    check(sw.status === 200 && sw.body.includes(JSON.stringify(meta.swVersion)) && !sw.body.includes("'dev'"), `GET /sw.js (version ${meta.swVersion}, precache filled)`);
    check((await get(`${base}/manifest.webmanifest`)).status === 200, 'GET /manifest.webmanifest');
    for (const f of ['favicon.svg', 'icon-192.png', 'ocr/worker.min.js']) check((await get(`${base}/${f}`)).status === 200, `GET /${f}`);
    const spa = await get(`${base}/no-such-route`);
    check(spa.status === 200 && spa.body.includes('id="root"'), 'SPA fallback answers index.html');
    check((await get(`${base}/api/health`)).body.includes('ok'), 'GET /api/health');
    const hasCert = fs.existsSync(path.join(ROOT, 'certs', 'cert.pem'));
    if (hasCert) {
      check((await get(`${sbase}/api/health`)).status === 200, `https on ${SMOKE_PORT + 1}`);
      const cer = await get(`${base}/wellbee-cert.cer`);
      check(cer.status === 200 && cer.body.includes('BEGIN CERTIFICATE') && !cer.body.includes('PRIVATE'), 'GET /wellbee-cert.cer (public cert only)');
    } else check(false, 'certs/cert.pem missing: stable needs https');
    const apk = await get(`${base}/wellbee.apk`);
    check(fs.existsSync(path.join(ROOT, 'dist-apk', 'wellbee.apk')) ? apk.status === 200 && /android/.test(apk.type) : apk.status === 404, `GET /wellbee.apk (${apk.status}, ${apk.size} bytes)`);
    const dna = await get(`${base}/dna.pkg.enc`);
    check(fs.existsSync(path.join(dir, 'dist', 'dna.pkg.enc')) ? dna.status === 200 : dna.status === 404 && !/html/.test(dna.type), `GET /dna.pkg.enc (${dna.status})`);
    const model = firstFile(path.join(ROOT, 'models'));
    if (model) check((await get(`${base}/models/${model}`)).status === 200, `GET /models/${model}`);
    const nomodel = await get(`${base}/models/nope.bin`);
    check(nomodel.status === 404 && !/html/.test(nomodel.type), 'GET /models/<missing> is 404, not the app');
    const grp = await post(`${base}/api/sync/group`);
    check(grp.status === 200 && fs.readdirSync(path.join(data, 'sync')).length === 1, 'sync API writes into the throwaway DATA_DIR');
    // The service worker registers and controls the page (localhost counts as a secure context).
    const { chromium } = await import('playwright');
    const browser = await chromium.launch({ headless: true });
    try {
      const page = await (await browser.newContext()).newPage();
      const errors = []; page.on('pageerror', (e) => { if (!/ResizeObserver loop/.test(e.message)) errors.push(e.message); });
      await page.goto(base, { waitUntil: 'load' });
      await page.waitForSelector('[data-testid=create-pin]', { timeout: 20000 });
      const v = await page.evaluate(async () => {
        const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 15000))]);
        if (!reg?.active) return null;
        return new Promise((resolve) => { const ch = new MessageChannel(); ch.port1.onmessage = (e) => resolve(e.data); reg.active.postMessage({ type: 'version' }, [ch.port2]); setTimeout(() => resolve(null), 3000); });
      });
      check(v === meta.swVersion, `service worker registers, version ${v}`);
      check(errors.length === 0, `no page errors${errors.length ? `: ${errors.join(' | ')}` : ''}`);
    } finally { await browser.close(); }
  } finally {
    child.kill('SIGTERM');
    await new Promise((r) => { const tm = setTimeout(() => { child.kill('SIGKILL'); r(); }, 8000); child.on('exit', () => { clearTimeout(tm); r(); }); });
    fs.rmSync(data, { recursive: true, force: true });
  }
  if (problems.length) throw new Error(`smoke test: ${problems.length} problem(s): ${problems.join('; ')}`);
}
const rmRelease = (dir) => { if (fs.existsSync(dir)) { spawnSync('chmod', ['-R', 'u+w', dir]); fs.rmSync(dir, { recursive: true, force: true }); } };
/** IndexedDB version and record schema version of a build (src/lib/db/schema.ts). An older build cannot open a newer database. */
const dbVersions = (dir) => {
  const src = fs.readFileSync(path.join(dir, 'src', 'lib', 'db', 'schema.ts'), 'utf8');
  const num = (k) => Number(new RegExp(`export const ${k} = (\\d+)`).exec(src)?.[1] ?? NaN);
  return { idb: num('DB_VERSION'), schema: num('SCHEMA_VERSION') };
};
const readJson = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const firstFile = (d) => {
  if (!fs.existsSync(d)) return null;
  const walk = (p) => { for (const n of fs.readdirSync(p).sort()) { const q = path.join(p, n); const s = fs.statSync(q); if (s.isFile() && !n.startsWith('.')) return q; if (s.isDirectory()) { const r = walk(q); if (r) return r; } } return null; };
  const f = walk(d); return f ? path.relative(d, f).split(path.sep).map(encodeURIComponent).join('/') : null;
};
const post = (url) => new Promise((resolve) => {
  const req = http.request(url, { method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => { res.resume(); res.on('end', () => resolve({ status: res.statusCode })); });
  req.on('error', () => resolve({ status: 0 })); req.end('{}');
});

function prune() {
  const keep = new Set(releases().slice(-KEEP));
  const cur = currentName();
  if (cur) keep.add(cur);
  const gone = [];
  for (const n of releases()) if (!keep.has(n)) { rmRelease(path.join(RELEASES, n)); gone.push(n); }
  for (const n of fs.readdirSync(RELEASES)) if (n.startsWith('.building-')) rmRelease(path.join(RELEASES, n));
  return gone;
}

// ---- release ----------------------------------------------------------------------------------------------------------------------
async function release() {
  const ref = opt('--ref') ?? 'HEAD';
  const sha = git('rev-parse', '--verify', `${ref}^{commit}`);
  const short = sha.slice(0, 7);
  const subject = git('log', '-1', '--format=%s', sha);
  if (flag('--skip-tests') && RELEASES === DEFAULT_RELEASES) die('--skip-tests is only for test runs with WB_RELEASES_DIR');
  if (!/DATA_DIR/.test(git('show', `${sha}:server.js`))) die(`${short}: server.js has no DATA_DIR support, stable would not find its data`);
  const dirty = git('status', '--porcelain', '--', 'src', 'server', 'server.js', 'public', 'index.html', 'package.json', 'package-lock.json', 'vite.config.ts', 'scripts/sw-manifest.mjs');
  if (ref === 'HEAD' && dirty) log(`note: uncommitted changes are NOT in this release (it is built from commit ${short}):\n${dirty}`);
  lock();
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace('T', '-').slice(0, 15);
  const name = `${stamp}-${short}`;
  const build = path.join(RELEASES, `.building-${name}`);
  const final = path.join(RELEASES, name);
  log(`building ${name} from ${short} "${subject}"`);
  try {
    fs.mkdirSync(build, { recursive: true });
    run(`git -c core.fsmonitor=false -c core.hooksPath=/dev/null archive --format=tar ${sha} | tar -x -C "${build}"`, ROOT);
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(build, 'node_modules')); // build-time only, replaced below
    const pkg = path.join(ROOT, 'private', 'dna.pkg.enc');
    if (fs.existsSync(pkg)) { fs.mkdirSync(path.join(build, 'private')); fs.copyFileSync(pkg, path.join(build, 'private', 'dna.pkg.enc')); }
    if (!flag('--skip-tests')) { run('npm run --silent typecheck', build); run('npx vitest run --reporter=dot', build, { GIT_DIR: path.join(ROOT, '.git'), GIT_WORK_TREE: build }); } // a few tests ask git (read-only) about .gitignore
    run('npm run --silent build', build);
    fs.rmSync(path.join(build, 'node_modules'));
    fs.rmSync(path.join(build, 'private'), { recursive: true, force: true }); // dist/ has its copy
    const deps = copyRuntimeDeps(build);
    log(`runtime node_modules: ${deps.packages} packages for ${deps.roots.join(', ')}`);
    for (const s of SHARED) fs.symlinkSync(path.join(ROOT, s), path.join(build, s));
    // Keep the previous release's own hashed files reachable: a page still running the old build can lazy-load a chunk or wasm it
    // never cached. Only one generation back, not in the precache list.
    const built = fs.readdirSync(path.join(build, 'dist', 'assets'));
    const prev = currentName();
    let carried = 0;
    for (const f of prev ? readMeta(prev).assets ?? [] : []) {
      const from = path.join(RELEASES, prev, 'dist', 'assets', f), to = path.join(build, 'dist', 'assets', f);
      if (!fs.existsSync(to) && fs.existsSync(from)) { fs.copyFileSync(from, to); carried++; }
    }
    const swVersion = /const VERSION = "([0-9a-f]+)"/.exec(fs.readFileSync(path.join(build, 'dist', 'sw.js'), 'utf8'))?.[1];
    if (!swVersion) throw new Error('dist/sw.js has no version: sw-manifest did not run');
    const db = dbVersions(build);
    const prevDb = prev ? readMeta(prev).db : null;
    if (prevDb && !flag('--force') && (db.idb < prevDb.idb || db.schema < prevDb.schema)) throw new Error(`this commit's database (IndexedDB ${db.idb}, records ${db.schema}) is older than the running release's (${prevDb.idb}, ${prevDb.schema}): browsers that opened the newer one cannot open it. Use --force only if no device has opened ${prev}`);
    fs.writeFileSync(path.join(build, 'RELEASE.json'), JSON.stringify({ name, commit: sha, subject, builtAt: new Date().toISOString(), swVersion, db, assets: built, carriedFromPrevious: carried }, null, 2));
    run(`chmod -R a-w "${build}"/*`, ROOT); // immutable from here on (symlinks are not followed); prune makes it writable again
    fs.renameSync(build, final);
    log(`smoke test on ports ${SMOKE_PORT}/${SMOKE_PORT + 1}`);
    await smoke(final);
  } catch (e) {
    rmRelease(build);
    rmRelease(final);
    die(`${e.message}\nNothing changed: stable still runs ${currentName() ?? '(no release yet)'}.`);
  }
  const before = currentName();
  switchTo(name);
  const restart = await restartStable(name);
  const gone = prune();
  const meta = readMeta(name);
  console.log(`\nRelease ${name}\n  commit   ${short} ${subject}\n  sw       ${meta.swVersion} (devices pick it up on their next open, "Updated" toast)\n  database IndexedDB ${meta.db.idb}, records ${meta.db.schema}\n  current  ${before ?? '(none)'} -> ${name}\n  stable   ${restart}\n  kept     ${releases().join(', ')}${gone.length ? `\n  removed  ${gone.join(', ')}` : ''}\n  rollback npm run release:rollback\n  took     ${Math.round((Date.now() - t0) / 1000)} s`);
}

async function rollback() {
  lock();
  const all = releases(), cur = currentName();
  const i = all.indexOf(cur);
  const prev = i > 0 ? all[i - 1] : null;
  if (!prev) die(`no release before ${cur ?? '(none)'} to roll back to (kept: ${all.join(', ') || 'none'})`);
  const [a, b] = [readMeta(cur).db, readMeta(prev).db];
  if (a && b && (b.idb < a.idb || b.schema < a.schema) && !flag('--force')) die(`${prev} has an older database (IndexedDB ${b.idb}, records ${b.schema}) than ${cur} (${a.idb}, ${a.schema}). A browser that already opened ${cur} cannot open it: the app would not start. Fix forward with a new release instead (--force only if no device opened ${cur}).`);
  switchTo(prev);
  const restart = await restartStable(prev);
  const m = readMeta(prev);
  console.log(`\nRolled back ${cur} -> ${prev}\n  commit   ${String(m.commit).slice(0, 7)} ${m.subject}\n  sw       ${m.swVersion}\n  stable   ${restart}\n  again    npm run release:rollback goes one further back; npm run release makes a new one`);
}

if (flag('--rollback')) await rollback(); else await release();
