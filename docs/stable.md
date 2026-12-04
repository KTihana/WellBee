# Stable and dev servers

Her real data lives in Safari's IndexedDB for **https://192.168.0.69:3443**, so that address always runs a **stable production build**. Development runs on its own ports and its own sync store.

| | Stable (hers) | Dev (workers) |
|---|---|---|
| https | **3443** (her origin, the APK's Home server) | 3444 |
| http | 3000 (same build: old http bookmarks, and `/wellbee-cert.cer` / `/wellbee.apk` before a phone trusts the cert) | 3001 |
| Code | `releases/current` (immutable build of a commit) | the working tree, Vite + HMR (`npm run dev:next`, after the cutover `npm run dev`) |
| Sync store | `data/sync` (real) | `data-dev/sync` (test devices, fixtures) |
| Started by | launchd `com.wellbee.stable`, at login, kept alive | by hand (CLAUDE.md "Dev server") |
| Service worker | yes (offline shell, "Updated" toast) | no |

Workers test on dev only. Stable changes only through `npm run release`, after she says yes.

## How a release works
`npm run release` (`scripts/release.mjs`) builds **from a commit** (default HEAD; uncommitted edits are left out and listed), never from the working tree:
1. `git archive <commit>` into `releases/.building-<time>-<sha>/` (gitignored). The repo's `node_modules` is linked in for the build only.
2. typecheck, then the unit tests (vitest), then `npm run build` (service worker manifest, OCR files, DNA package if `private/dna.pkg.enc` exists).
3. The release gets its own copy of only the server's runtime packages (express and its dependencies), read-only links to `certs/`, `models/` and `dist-apk/`, and the previous release's hashed files (a page still running the old build can lazy-load them). Then the folder is made read-only and renamed to `releases/<time>-<sha>/`.
4. Smoke test on ports 3190/3191 with a throwaway `DATA_DIR`: health, `/`, every asset in index.html, `/sw.js` (filled precache and version), manifest, icons, `/ocr`, SPA fallback, https, `/wellbee-cert.cer` (public cert only), `/wellbee.apk`, `/dna.pkg.enc`, `/models` (a real file 200, a missing one 404), a sync group lands in the throwaway dir, and headless Chromium sees the service worker register. Any failure: the folder is deleted and stable is untouched.
5. `releases/current` is switched atomically (new symlink renamed over the old), `launchctl kickstart -k` restarts only `com.wellbee.stable` (the server finishes open requests on SIGTERM), and the script checks that https://localhost:3443 now serves the new version.
6. The last 3 releases are kept (plus whatever `current` points at). `data/` is never read, linked or deleted by the script.

`npm run release:rollback` points `current` at the release before it and restarts stable (run it again to go further back). `releases/history.log` lists every switch.

**Database guard:** each release records its IndexedDB `DB_VERSION` and record `SCHEMA_VERSION` (`src/lib/db/schema.ts`). A browser that opened a newer database cannot open it with an older build, so a rollback (or a release of an older commit) that would lower either is refused; fix forward with a new release instead. `--force` only when no device opened the newer release.

## The update she sees
Nothing while she is using the app. The next time she opens WellBee, the new service worker installs quietly; the open after that runs the new build and shows a small **Updated** toast once (after unlock). Her data is untouched: it lives in her browser, and every build reads the same encrypted database (migrations are tested before a release). A rollback looks the same (another "Updated").

## Before every release (the yes step)
1. Ask her. Remind her to back up first: Settings > Backup > **Back up now** (in Safari it downloads a `.wbk` file; a backup code must be set). A paired device also holds a copy.
2. `npm run release`. Read the summary; if anything looks wrong, `npm run release:rollback`.

## APK
The Android app carries its own copy of the app and only talks to `https://192.168.0.69:3443/api/sync`, which stable serves from the real `data/sync`, so it keeps working through releases and rollbacks. `/wellbee.apk` is served from `dist-apk/` (shared), so a new `npm run apk` is downloadable at once without a release.

## Logs and status
- Server: `logs/stable.log` (rotated at 10 MB to `stable.log.1`). Launcher (waiting for the volume, access problems): `~/Library/Logs/wellbee-stable.log`.
- `ops/launchd/install.sh status`; `curl -k https://localhost:3443/api/health`; `cat releases/current/RELEASE.json`.

## launchd
`ops/launchd/com.wellbee.stable.plist` runs `~/Library/Application Support/WellBee/launch.cjs` (a copy of `ops/launchd/launch.cjs`, on the internal disk so it starts before KINGSTON is mounted). The launcher waits until `releases/current/server.js` is readable, resolves `current` once, runs it with `NODE_ENV=production PORT=3000 HTTPS_PORT=3443 DATA_DIR=<repo>/data`, and forwards SIGTERM. KeepAlive restarts it if it exits. Install / remove: `ops/launchd/install.sh stable`, `ops/launchd/install.sh remove stable`. `com.wellbee.dev.plist` is optional (not started at login).
- **macOS privacy:** a launchd job may not read the external KINGSTON volume until **node** is allowed: System Settings > Privacy & Security > Full Disk Access > + > `~/.local/node-v24.22.0-darwin-arm64/bin/node` (Cmd+Shift+G, show hidden files with Cmd+Shift+.). Without it the launcher log says so and keeps waiting. A new Node version is a new binary: allow it again.
- A LaunchAgent starts at **login**. If the Mac does not log in by itself after a restart, stable starts when she (or you) logs in.

## Data dirs
`DATA_DIR` (server.js) holds the sync store, default `data/` next to server.js. Stable: the real `data/`. Dev: `data-dev/` (gitignored). The old test groups in `data/sync` stay where they are (the server forgets unused groups after 14 / 90 days).
