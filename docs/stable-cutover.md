# Stable cutover (Phase 2)

```text
WELLBEE STABLE CUTOVER (Phase 2) - exact steps. R=/Volumes/KINGSTON/Projects/Tihana/WellBee, G="git -c core.fsmonitor=false -c core.hooksPath=/dev/null --no-pager"

0. Preconditions: no workers running; all wanted work committed; user at the Mac.
1. USER: Settings > Backup > "Back up now" (Safari downloads wellbee-backup-YYYY-MM-DD.wbk; needs the backup code). Check the file is in Downloads. A paired phone also holds a copy.
2. USER: System Settings > Privacy & Security > Full Disk Access > + > Cmd+Shift+G > /Users/dorianturk/.local/node-v24.22.0-darwin-arm64/bin/node > on.
   (Verified 2026-11-13 with a throwaway launchd job: without it, a launchd-started process gets "Operation not permitted" reading KINGSTON.)
3. Stop the live dev server:
   cd $R && kill $(cat server.pid) 2>/dev/null; pkill -f "node --watch-path=./server.js server.js"
   lsof -nP -iTCP:3000 -sTCP:LISTEN; lsof -nP -iTCP:3443 -sTCP:LISTEN     # both must print nothing
4. Bring in the server change and move workers to the dev ports (server is stopped, so no reload):
   $G cherry-pick stable-server-env            # server.js: DATA_DIR (default data/, unchanged) + graceful SIGTERM in production
   grep -rlE 'localhost:(3000|3443)' scripts | grep -v -e release.mjs -e e2e-stable.mjs | xargs sed -i '' -e 's#localhost:3000#localhost:3001#g' -e 's#localhost:3443#localhost:3444#g'
   sed -i '' "s#path.join(ROOT, 'data', 'sync')#path.join(ROOT, 'data-dev', 'sync')#" scripts/e2e-sync.mjs
   package.json: "dev": "PORT=3001 HTTPS_PORT=3444 DATA_DIR=data-dev node --watch-path=./server.js server.js", delete "dev:next"
   docs/sync.md last line: "https://localhost:3443" -> "https://localhost:3444"; CLAUDE.md "Dev server" -> text below
   $G commit -m "Cutover: dev on 3001/3444 with data-dev, scripts follow ..." -- scripts package.json CLAUDE.md docs/sync.md
5. $G status --porcelain -- src server server.js public index.html   # must be empty (stable = what she last saw; no uncommitted DB bump)
6. cd $R && npm run release        # expect: tests pass, smoke ok, "stable not restarted: launchd job ... not loaded", database IndexedDB 19 (or current)
7. ops/launchd/install.sh stable
   curl -sk https://localhost:3443/api/health          # {"status":"ok"} within ~5 s
   tail -3 logs/stable.log                              # "starting <release> (http 3000, https 3443, data $R/data)" + "data in $R/data"
   cat ~/Library/Logs/wellbee-stable.log                # if it mentions Full Disk Access: redo step 2, then launchctl kickstart -k gui/$(id -u)/com.wellbee.stable
   curl -sk https://192.168.0.69:3443/sw.js | grep 'const VERSION'      # = sw version in the release summary
   curl -sk -o /dev/null -w '%{http_code}\n' https://192.168.0.69:3443/wellbee.apk   # 200
8. Start dev on the new ports: cd $R && nohup npm run dev > server.log 2>&1 & echo $! > server.pid
   lsof -nP -iTCP:3444 -sTCP:LISTEN; curl -sk https://localhost:3444/api/health; ls data-dev/sync
9. USER: in Safari open https://192.168.0.69:3443 (same address; close the tab and reopen), unlock with her PIN, check Today and a recent entry; Settings > Devices shows synced. Phone APK: Sync now.
   (Her next open after that installs the offline shell; no "Updated" toast on the first stable open, that toast only shows between two production builds.)
10. Update STATE.md; later, a reboot/login test: stable comes up by itself (install.sh status, curl health).

ROLLBACK (anything wrong at 7-9). Her data is untouched: it lives in Safari, and stable was built from the same commit/DB version as the dev server.
   ops/launchd/install.sh remove stable                       # stops stable, frees 3000/3443, removes the LaunchAgent
   cd $R && kill $(cat server.pid) 2>/dev/null; pkill -f "node --watch-path=./server.js server.js"   # stop the new dev
   cd $R && nohup node --watch-path=./server.js server.js > server.log 2>&1 & echo $! > server.pid   # old dev EXACTLY as before: no env = 3000/3443/data
   USER: reload Safari once or twice (the dev build unregisters the stable service worker; the first open can still show the cached stable build). Same PIN, same data.
   Never "clear website data". Restore from the .wbk only as a last resort (Settings > Backup > More > Restore from backup).
   Optional code revert: $G revert <cutover commit>; the cherry-picked server.js can stay (defaults identical).

PROPOSED CLAUDE.md "## Dev server" (replace the section; also the 1st-section line "already running via npm run dev ... port 3000, LAN URL http://192.168.0.69:3000"):
## Dev server
- Two servers (docs/stable.md). STABLE = her real app: https://192.168.0.69:3443 (+ http 3000), production build from releases/current, real data/sync, launchd com.wellbee.stable (starts at login, kept alive). DEV = for work and tests: https://192.168.0.69:3444 / https://localhost:3444 (+ http 3001), Vite + HMR, its own data-dev/sync.
- Start dev: `cd /Volumes/KINGSTON/Projects/Tihana/WellBee && nohup npm run dev > server.log 2>&1 & echo $! > server.pid` (node --watch, PORT=3001 HTTPS_PORT=3444 DATA_DIR=data-dev). Stop: `kill $(cat server.pid) 2>/dev/null; pkill -f "node --watch-path=./server.js server.js"`; confirm `lsof -nP -iTCP:3444 -sTCP:LISTEN` is empty. This never stops stable (stable runs `node server.js` from releases/, under launchd).
- Workers test on dev (3444/3001) only: e2e, screenshots, checks, sync tests. Never touch stable: no requests to 3443/3000, no launchctl, no edits under releases/ or data/, never kill a node process that is not the dev one.
- Releases only via `npm run release` (builds a commit: typecheck, tests, build, smoke test, switch, restart stable), and only after the user says yes, after reminding her to back up (Settings > Backup > Back up now). Undo: `npm run release:rollback` (refused when the database version would go down: fix forward). Logs: logs/stable.log, ~/Library/Logs/wellbee-stable.log. Status: ops/launchd/install.sh status.
- Stack: Vite + React + TS + Tailwind v4 in `src/`; `npm run build` -> `dist/`; `npm run typecheck`. HashRouter (APK-friendly). `/kit` = dev-only component showcase.
- The PIN lock needs a secure context: use https 3444 for dev on the LAN (self-signed cert from `npm run certs` in certs/, shared with stable; accept the warning once). localhost counts as secure.
(Testing section: "npm run screenshot" and scripts default to http://localhost:3001 after the step-4 codemod.)
```
