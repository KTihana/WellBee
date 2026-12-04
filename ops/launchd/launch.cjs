// WellBee launchd launcher (docs/stable.md). Installed OFF the KINGSTON volume (~/Library/Application Support/WellBee/launch.cjs) so
// launchd can start it before the volume is mounted. It waits until the server file is readable, then runs it with its output in
// <repo>/logs/<mode>.log, forwards SIGTERM (launchd stop / `launchctl kickstart -k`) and exits with the server's code, so KeepAlive
// restarts it. WB_MODE=stable (default): runs releases/current (resolved once per start, so a symlink switch takes effect on restart).
// WB_MODE=dev: runs the repo's own server.js with node --watch. The ports and DATA_DIR come from the plist's environment.
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const REPO = process.env.WB_REPO || '/Volumes/KINGSTON/Projects/Tihana/WellBee';
const MODE = process.env.WB_MODE === 'dev' ? 'dev' : 'stable';
const entry = MODE === 'dev' ? REPO : path.join(REPO, 'releases', 'current');
const say = (m) => console.log(`${new Date().toISOString()} wellbee-${MODE}: ${m}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitReadable(file) {
  let last = '';
  for (;;) {
    try { fs.closeSync(fs.openSync(file, 'r')); return; } catch (e) {
      const why = e.code === 'EPERM' || e.code === 'EACCES'
        ? 'macOS does not let node read the KINGSTON volume: System Settings > Privacy & Security > Full Disk Access > add node (docs/stable.md)'
        : e.code === 'ENOENT' ? 'waiting for the KINGSTON volume and a release' : `${e.code}: ${e.message}`;
      if (why !== last) { say(`${why} [${file}]`); last = why; }
      await sleep(5000);
    }
  }
}

(async () => {
  let stopping = false, child = null;
  const stop = (sig) => { stopping = true; if (child) child.kill(sig); else process.exit(0); };
  process.on('SIGTERM', () => stop('SIGTERM'));
  process.on('SIGINT', () => stop('SIGINT'));
  await waitReadable(path.join(entry, 'server.js'));
  const dir = fs.realpathSync(entry);
  fs.mkdirSync(path.join(REPO, 'logs'), { recursive: true });
  const logFile = path.join(REPO, 'logs', `${MODE}.log`);
  try { if (fs.statSync(logFile).size > 10 * 1024 * 1024) fs.renameSync(logFile, `${logFile}.1`); } catch { /* no log yet */ }
  const fd = fs.openSync(logFile, 'a');
  const line = `${new Date().toISOString()} wellbee-${MODE}: starting ${path.basename(dir)} (http ${process.env.PORT}, https ${process.env.HTTPS_PORT}, data ${process.env.DATA_DIR})\n`;
  fs.writeSync(fd, line); console.log(line.trim());
  if (stopping) process.exit(0);
  const args = MODE === 'dev' ? ['--watch-path=./server.js', 'server.js'] : ['server.js'];
  child = spawn(process.execPath, args, { cwd: dir, stdio: ['ignore', fd, fd], env: process.env });
  child.on('exit', (code, sig) => {
    fs.writeSync(fd, `${new Date().toISOString()} wellbee-${MODE}: server exited (${sig ?? code})\n`);
    process.exit(stopping ? 0 : code ?? 1);
  });
})();
