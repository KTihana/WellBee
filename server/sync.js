// WellBee sync server: stores ONLY ciphertext and opaque ids (docs/sync.md). It never sees the data key, the sync key or plaintext,
// and it never logs request bodies. Storage: data/sync/<group>/{group.json,log.jsonl} (gitignored). No dependencies beyond express.
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const B64URL = /^[A-Za-z0-9_-]{1,64}$/;
const B64 = /^[A-Za-z0-9+/]*={0,2}$/;
const HLC = /^\d{14}\.[0-9a-f]{4}\.[A-Za-z0-9]{4,16}$/;
const MAX_CT = 16 * 1024 * 1024;       // base64 chars per record (a photo)
const MAX_GROUPS = 200;
const MAX_GROUP_BYTES = 1024 * 1024 * 1024;       // ciphertext per group
const MAX_FUTURE_MS = 60 * 60 * 1000;             // a stamp more than an hour ahead is a broken clock: rejected
const STALE_GROUP_MS = 90 * 24 * 3600 * 1000;     // nobody has synced for 90 days
const EMPTY_GROUP_MS = 14 * 24 * 3600 * 1000;     // created, never used
const PAIR_TTL_MS = 10 * 60 * 1000;
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const rand = (n) => crypto.randomBytes(n).toString('base64url');

/** Sliding failure counter: `hit(key)` records a failure, `blocked(key)` says whether the limit is reached inside the window. */
function limiter(max, windowMs) {
  const m = new Map();
  const prune = (k, now) => { const a = (m.get(k) ?? []).filter((t) => now - t < windowMs); if (a.length) m.set(k, a); else m.delete(k); return a; };
  return { hit: (k) => { const now = Date.now(); const a = prune(k, now); a.push(now); m.set(k, a); }, blocked: (k) => prune(k, Date.now()).length >= max };
}

export function createSyncRouter({ dir, pairTtlMs = PAIR_TTL_MS, maxGroups = MAX_GROUPS, maxGroupBytes = MAX_GROUP_BYTES, gcIntervalMs = 6 * 3600 * 1000, groupsPerMinute = 5 } = {}) {
  const router = express.Router();
  fs.mkdirSync(dir, { recursive: true });
  const groups = new Map();   // gid -> { gid, dir, meta, entries: Map<rid, entry>, seq }
  const pairs = new Map();    // pid -> { gid, blob, exp }
  const claimFails = limiter(8, 10 * 60 * 1000);
  const claimFailsGlobal = limiter(60, 10 * 60 * 1000);
  const groupMakes = limiter(groupsPerMinute, 60 * 1000);

  const writeMeta = (g) => { const f = path.join(g.dir, 'group.json'); fs.writeFileSync(f + '.tmp', JSON.stringify(g.meta)); fs.renameSync(f + '.tmp', f); };
  function loadGroup(gid) {
    if (!B64URL.test(gid)) return null;
    if (groups.has(gid)) return groups.get(gid);
    const gdir = path.join(dir, gid);
    const mf = path.join(gdir, 'group.json');
    if (!fs.existsSync(mf)) return null;
    const g = { gid, dir: gdir, meta: JSON.parse(fs.readFileSync(mf, 'utf8')), entries: new Map(), seq: 0, lines: 0, bytes: 0 };
    const lf = path.join(gdir, 'log.jsonl');
    if (fs.existsSync(lf)) {
      const raw = fs.readFileSync(lf);
      const text = raw.toString('utf8');
      for (const line of text.split('\n')) {
        if (!line) continue;
        g.lines++;
        try { const e = JSON.parse(line); g.entries.set(e.rid, e); if (e.seq > g.seq) g.seq = e.seq; } catch { /* torn last line */ }
      }
      for (const e of g.entries.values()) g.bytes += e.ct.length;
      // A crash mid-append can leave a half line with no newline; the next append would glue onto it and be lost. Repair now.
      if (raw.length && raw[raw.length - 1] !== 10) fs.appendFileSync(lf, '\n');
      if (g.lines > g.entries.size * 2 + 50) compact(g);
    }
    groups.set(gid, g);
    return g;
  }
  /** Rewrite the append-only log with only the newest entry per record (atomic rename). */
  function compact(g) {
    const lf = path.join(g.dir, 'log.jsonl');
    const live = [...g.entries.values()].sort((a, b) => a.seq - b.seq).map((e) => JSON.stringify(e));
    fs.writeFileSync(lf + '.tmp', live.length ? live.join('\n') + '\n' : '');
    fs.renameSync(lf + '.tmp', lf);
    g.lines = live.length;
  }
  const dropGroup = (gid) => {
    const g = groups.get(gid);
    groups.delete(gid);
    fs.rmSync(g?.dir ?? path.join(dir, gid), { recursive: true, force: true });
    for (const [k, p] of pairs) if (p.gid === gid) pairs.delete(k);
  };
  /** Forget groups nobody uses: no device seen for 90 days, or created and never given any data for 14 days. */
  function gc() {
    const now = Date.now();
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!d.isDirectory() || !B64URL.test(d.name)) continue;
      const g = loadGroup(d.name);
      if (!g) { fs.rmSync(path.join(dir, d.name), { recursive: true, force: true }); continue; }
      const devs = Object.values(g.meta.devices);
      const last = Math.max(g.meta.createdAt ?? 0, ...devs.map((x) => x.lastSeen ?? 0));
      if (!devs.length || now - last > STALE_GROUP_MS || (g.entries.size === 0 && now - last > EMPTY_GROUP_MS)) dropGroup(d.name);
    }
  }
  const countGroups = () => fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).length;

  try { gc(); } catch { /* best effort */ }
  if (gcIntervalMs > 0) setInterval(() => { try { gc(); } catch { /* best effort */ } }, gcIntervalMs).unref();

  const json = express.json({ limit: '40mb' });
  router.use(json);
  router.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  /** Bearer "gid.did.token". Sets req.g and req.did. */
  function auth(req, res, next) {
    const m = /^Bearer ([^.]+)\.([^.]+)\.(.+)$/.exec(req.get('authorization') ?? '');
    const g = m && loadGroup(m[1]);
    if (m && !g) return res.status(401).json({ error: 'unauthorized', reason: 'group-gone' }); // forgotten after months of inactivity (or never existed)
    const d = g?.meta.devices[m?.[2]];
    if (!d) return res.status(401).json({ error: 'unauthorized', reason: 'removed' });
    const a = Buffer.from(sha(m[3])); const b = Buffer.from(d.tokenHash);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ error: 'unauthorized' });
    req.g = g; req.did = m[2];
    const now = Date.now();
    if (now - (d.lastSeen ?? 0) > 60_000) { d.lastSeen = now; writeMeta(g); }
    next();
  }
  const addDevice = (g) => {
    const did = rand(6).replace(/[^A-Za-z0-9]/g, 'x').slice(0, 8), token = rand(32);
    g.meta.devices[did] = { tokenHash: sha(token), createdAt: Date.now(), lastSeen: Date.now() };
    writeMeta(g);
    return { did, token };
  };

  router.post('/group', (req, res) => {
    const ip = req.ip;
    if (groupMakes.blocked(ip) || countGroups() >= maxGroups) return res.status(429).json({ error: 'limit' });
    groupMakes.hit(ip);
    const gid = rand(16);
    const gdir = path.join(dir, gid);
    fs.mkdirSync(gdir, { recursive: true });
    const g = { gid, dir: gdir, meta: { createdAt: Date.now(), devices: {} }, entries: new Map(), seq: 0, lines: 0, bytes: 0 };
    groups.set(gid, g);
    const { did, token } = addDevice(g);
    res.json({ gid, did, token });
  });

  router.get('/devices', auth, (req, res) => {
    const out = Object.entries(req.g.meta.devices).map(([id, d]) => ({ id, label: d.label ?? null, createdAt: d.createdAt, lastSeen: d.lastSeen, self: id === req.did }));
    res.json({ devices: out });
  });
  router.put('/device', auth, (req, res) => {
    const l = req.body?.label;
    if (!l || typeof l.iv !== 'string' || typeof l.ct !== 'string' || l.ct.length > 2000 || !B64.test(l.iv) || !B64.test(l.ct)) return res.status(400).json({ error: 'bad' });
    req.g.meta.devices[req.did].label = { iv: l.iv, ct: l.ct };
    writeMeta(req.g);
    res.json({ ok: true });
  });
  router.delete('/device/:id', auth, (req, res) => {
    if (!req.g.meta.devices[req.params.id]) return res.status(404).json({ error: 'none' });
    delete req.g.meta.devices[req.params.id];
    if (!Object.keys(req.g.meta.devices).length) { // last device left: the group (and its ciphertext) is gone
      dropGroup(req.g.gid);
      return res.json({ ok: true });
    }
    writeMeta(req.g);
    res.json({ ok: true });
  });

  // Pairing: the creating device uploads a blob sealed under a key derived from the code (which the server never sees).
  const sweep = () => { const now = Date.now(); for (const [k, p] of pairs) if (p.exp < now) pairs.delete(k); };
  // `offers`: the same pairing under 1-2 lookup ids (a long secret for the QR link, a short code for typing). Claiming either removes both.
  const okBlob = (b) => b && typeof b.iv === 'string' && typeof b.ct === 'string' && b.ct.length <= 4000 && B64.test(b.iv) && B64.test(b.ct);
  router.post('/pair', auth, (req, res) => {
    sweep();
    const offers = req.body?.offers;
    if (!Array.isArray(offers) || !offers.length || offers.length > 2 || !offers.every((o) => typeof o?.pid === 'string' && B64URL.test(o.pid) && okBlob(o.blob))) return res.status(400).json({ error: 'bad' });
    let mine = 0; for (const p of pairs.values()) if (p.gid === req.g.gid) mine++;
    if (mine >= 20) return res.status(429).json({ error: 'limit' });
    const exp = Date.now() + pairTtlMs;
    const sibs = offers.map((o) => o.pid);
    for (const o of offers) pairs.set(o.pid, { gid: req.g.gid, blob: { iv: o.blob.iv, ct: o.blob.ct }, exp, sibs });
    res.json({ expiresAt: exp });
  });
  router.post('/claim', (req, res) => {
    sweep();
    const ip = req.ip;
    if (claimFails.blocked(ip) || claimFailsGlobal.blocked('*')) return res.status(429).json({ error: 'slow-down' });
    const pid = req.body?.pid;
    const p = typeof pid === 'string' && B64URL.test(pid) ? pairs.get(pid) : undefined;
    const g = p && loadGroup(p.gid);
    if (!p || !g) { claimFails.hit(ip); claimFailsGlobal.hit('*'); return res.status(404).json({ error: 'no-such-code' }); }
    for (const k of p.sibs) pairs.delete(k); // single use
    const { did, token } = addDevice(g);
    res.json({ gid: g.gid, did, token, blob: p.blob });
  });

  // The address a phone should use to reach this server, for a QR made on the Mac itself (localhost). Needs a device token.
  // Prefer the address the request actually arrived on; otherwise a Wi-Fi/Ethernet interface (en0...), never VPN/bridge/virtual ones.
  const VIRTUAL = /^(utun|tun|tap|ppp|bridge|vmnet|vboxnet|docker|veth|awdl|llw|lo|gif|stf|anpi|ap)\d*/i;
  router.get('/lan', auth, (req, res) => {
    const local = (req.socket.localAddress ?? '').replace(/^::ffff:/, '');
    if (/^\d+\.\d+\.\d+\.\d+$/.test(local) && !local.startsWith('127.') && !local.startsWith('169.254.')) return res.json({ hosts: [local] });
    const found = [];
    for (const [name, list] of Object.entries(os.networkInterfaces())) {
      if (VIRTUAL.test(name)) continue;
      for (const a of list ?? []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) found.push({ name, address: a.address });
    }
    found.sort((x, y) => Number(/^en\d/.test(y.name)) - Number(/^en\d/.test(x.name)) || x.name.localeCompare(y.name));
    res.json({ hosts: found.map((f) => f.address) });
  });

  const wallOf = (h) => Number(h.slice(0, 14));
  router.post('/push', auth, (req, res) => {
    const list = req.body?.entries;
    if (!Array.isArray(list) || list.length > 500) return res.status(400).json({ error: 'bad' });
    const g = req.g;
    const lines = [];
    const rejected = []; // one bad record must never block the others: it is reported and skipped
    const why = {};     // rid -> 'invalid' | 'clock' | 'size' | 'cap'
    let accepted = 0;
    const horizon = Date.now() + MAX_FUTURE_MS;
    for (const e of list) {
      const valid = e && typeof e.rid === 'string' && B64URL.test(e.rid) && typeof e.hlc === 'string' && HLC.test(e.hlc) && typeof e.iv === 'string' && typeof e.ct === 'string'
        && e.ct.length <= MAX_CT && e.iv.length <= 32 && B64.test(e.iv) && B64.test(e.ct) && wallOf(e.hlc) <= horizon;
      if (!valid) {
        const rid = typeof e?.rid === 'string' ? e.rid.slice(0, 64) : '';
        rejected.push(rid);
        why[rid] = typeof e?.hlc === 'string' && HLC.test(e.hlc) && wallOf(e.hlc) > horizon ? 'clock' : typeof e?.ct === 'string' && e.ct.length > MAX_CT ? 'size' : 'invalid';
        continue;
      }
      const cur = g.entries.get(e.rid);
      if (cur && cur.hlc >= e.hlc) continue; // the server keeps the highest clock per record
      const grow = e.ct.length - (cur ? cur.ct.length : 0);
      if (g.bytes + grow > maxGroupBytes) { rejected.push(e.rid); why[e.rid] = 'cap'; continue; }
      const entry = { seq: ++g.seq, rid: e.rid, hlc: e.hlc, dev: req.did, iv: e.iv, ct: e.ct };
      g.entries.set(e.rid, entry); g.bytes += grow;
      lines.push(JSON.stringify(entry));
      accepted++;
    }
    if (lines.length) {
      fs.appendFileSync(path.join(g.dir, 'log.jsonl'), lines.join('\n') + '\n');
      g.lines += lines.length;
      if (g.lines > g.entries.size * 2 + 500) compact(g);
    }
    res.json({ accepted, rejected, why, now: Date.now(), seq: g.seq });
  });

  router.get('/pull', auth, (req, res) => {
    const since = Math.max(0, Number(req.query.since) || 0);
    const limit = Math.min(300, Math.max(1, Number(req.query.limit) || 100));
    const all = [];
    for (const e of req.g.entries.values()) if (e.seq > since) all.push(e);
    all.sort((a, b) => a.seq - b.seq);
    let size = 0; const page = [];
    for (const e of all) { if (page.length >= limit || (page.length && size + e.ct.length > 6_000_000)) break; page.push(e); size += e.ct.length; }
    res.json({ entries: page, cursor: page.length ? page[page.length - 1].seq : since, more: page.length < all.length, head: req.g.seq });
  });

  router.use((err, req, res, next) => { // body-parser failures etc.: never echo content
    if (res.headersSent) return next(err);
    res.status(err?.status === 413 ? 413 : 400).json({ error: 'bad' });
  });
  return router;
}
