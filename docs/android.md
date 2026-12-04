# Android app (APK)

WellBee as a real Android app (Capacitor 8). It runs **offline** from files inside the APK, keeps its data on the phone (encrypted IndexedDB, same as the browser), and syncs with the laptop through the Mac **only on home Wi-Fi**. There is no internet relay; nothing leaves the home network. The web build is unchanged.

## The user steps (phone)
1. On the phone, on home Wi-Fi, open `https://192.168.0.69:3443/wellbee.apk` in Chrome. (The browser warns about the certificate once; continue. It is the Mac's own certificate.) Chrome downloads the file.
2. Open the download. Android asks to allow installs from this source ("Install unknown apps" for Chrome): allow it once, go back, tap Install.
3. Open WellBee, create a PIN (or skip, as in the browser).
4. On the laptop: Settings > Devices > **Add a device**. On the phone: Settings > Devices > **Join with a code**; the **Home server** field is already `https://192.168.0.69:3443`; type the code shown on the laptop; Join.
5. From now on it syncs by itself whenever the phone can reach the Mac. **Sync now** (Settings > Devices) does it on demand and shows when it last ran.

### Updating (keeps all data)
Download `https://192.168.0.69:3443/wellbee.apk` again and install it **over** the old app. Same signing key and a higher versionCode: Android keeps the data.
**Never uninstall WellBee to update.** Uninstalling wipes the app's data on the phone (it is only safe if everything is synced to the laptop or backed up). If an install over the old app is refused ("App not installed"), stop: do not uninstall; the keystore is probably not the one the installed app was signed with.

## Sync behaviour
- Web: relative `/api/sync` on the origin that served the page. APK: `<Home server>/api/sync` (default `https://192.168.0.69:3443`, editable in Settings > Devices and in Join with a code; stored on this device only in `localStorage` `wellbee-home-server`). Logic and tests: `src/lib/native/homeServer.ts` (+ `.test.ts`).
- The APK uses **native HTTP** (`CapacitorHttp`) for the sync API (`src/lib/sync/api.ts`). Android's network security config applies to it for sure, so the Mac's self-signed certificate is trusted for the Mac's addresses without a browser warning or a system-wide certificate install.
- Automatic cycles: app resume, network change (`@capacitor/network`), the existing 30 s timer while the app is open, after each local write (1.5 s debounce), and `online`/`focus`. A cycle that cannot reach the Mac fails fast (6 s connect timeout) and shows the quiet status "Not at home, will sync later"; no error, no notification. Changes are kept as dirty records and go out when home.
- No background service. Closing the app stops syncing until it is opened again (a background sync on resume only is exactly what the resume hook does).
- Server side: `server/apk.js` answers CORS for origin `https://localhost` on `/api/sync/*` only (Authorization + Content-Type, preflight 204, no wildcard); it is the fallback for a WebView `fetch`, the app itself does not need it. Test: `src/lib/sync/apkRoute.test.ts`. The service worker never touches `/api` and is not registered inside the APK.

## Certificate
`certs/cert.pem` (public part only; `key.pem` is never read by the build) is copied at build time to `android/app/src/main/res/raw/wellbee_cert.pem` (gitignored) and referenced by `res/xml/network_security_config.xml` as an extra trust anchor for exactly two hosts: `192.168.0.69` and `dorians-mac-mini-18715.local`. Everywhere else only the system certificates apply.
- Check done with `openssl x509 -text`: SAN = `DNS:localhost, DNS:Dorians-Mac-Mini-18715.local, IP:127.0.0.1, IP:192.168.0.69, IP:192.168.64.1`; valid until 2029-02-14. So both the IP and the .local name are covered.
- If the certificate is ever regenerated (`npm run certs`) the APK must be rebuilt and reinstalled over the old one, otherwise sync fails (the phone then says "Not at home"). If the Mac's LAN IP changes, change the Home server field and the two domains in the network security config.

## Build
`npm run apk` (`scripts/build-apk.mjs`): `npm run build`, copy the public cert, `cap sync android`, Gradle `assembleRelease` with the release keystore, `apksigner verify`, then `dist-apk/wellbee-<version>.apk` and `dist-apk/wellbee.apk` (gitignored; the second is what the Mac serves at `/wellbee.apk`, a GET route for that one fixed file, `server/apk.js`). **versionCode goes up by one on every build** (`android-version.json`, committed); versionName is `<package version>-<versionCode>`.
The script sets JDK/SDK paths for its own child processes only. It does not change the shell profile. Override with `JAVA_HOME`, `ANDROID_HOME`, `WB_KEYS_DIR`.

## Signing key: back it up
The release keystore is **outside git**: `/Volumes/KINGSTON/Projects/Tihana/WellBee-keys/` (`wellbee-release.jks`, plus `keystore.properties` with the passwords; RSA 4096, valid 100 years, alias `wellbee`).
**Copy that folder somewhere safe now** (a second drive, cloud storage you trust, a password manager attachment). If it is lost, Android refuses to install any later APK over the installed app; the only way forward is to uninstall, which **wipes the app's data on the phone**. Never commit it; never generate a second one while the first exists.

## What was installed (Mac, for building only)
All under `/Volumes/KINGSTON/Android/` (about 7.5 GB in total; the system disk only gets Gradle's cache in `~/.gradle`):
- `jdk/jdk-21.0.13+9`: Temurin JDK 21 (tarball from adoptium.net, no installer, no sudo), 335 MB
- `sdk/` (5.7 GB): `cmdline-tools/latest` (13114758), `platform-tools` (adb), `platforms/android-36`, `build-tools/36.0.0` (Gradle also fetched `35.0.0` by itself), `emulator`, `system-images/android-35/google_apis/arm64-v8a`; licences accepted
- `avd/` (1.5 GB): the test emulator `wb` (Pixel 6, API 35 arm64). Delete `avd/` and the `emulator` + `system-images` folders in `sdk/` to get about 3 GB back; the APK build does not need them.
No Android Studio. No change to the shell profile or system folders.
Project side: `@capacitor/core|android|cli 8.6.2` plus app, filesystem, share, status-bar, network plugins; `android/` is committed except build outputs; `capacitor.config.ts` (appId `app.wellbee.personal`, `androidScheme: https` so the WebView origin is `https://localhost`, a secure context for WebCrypto and IndexedDB).

## Native bits (`src/lib/native/boot.ts`)
- Saving PDFs, backups and the calendar file: `setNativeSave` writes to the app cache (`@capacitor/filesystem`) and opens the Android share sheet (`@capacitor/share`), from where it can be saved to Files or Drive or sent.
- Back button: closes the open sheet (`dialog[open]`) first, then goes back in the app, then leaves the app.
- Status bar: dark icons, colour follows the theme (`theme-color`). Safe areas come from `viewport-fit=cover` + `env(safe-area-inset-*)`.
- Icon and splash from `public/icon-512.png` (`assets/`, generated with `@capacitor/assets`). `android:allowBackup` is off, so Google cloud backup never copies the encrypted data.
- Reminders stay as they are (they work while the app is open). Follow-up: local notifications (`@capacitor/local-notifications`).

## Tested on the emulator (headless, `emulator -avd wb -no-window`, arm64 image runs natively on this Mac)
Installed `dist-apk/wellbee.apk`, opened it, and drove it over the WebView's DevTools socket (`adb forward localabstract:webview_devtools_remote_<pid>`; Playwright cannot attach to a WebView, so plain CDP): secure context `https://localhost` yes; PIN created; water logged with no server; data still there after a relock; the app relocks when the process restarts; Join with a code (server field prefilled) against the Mac's real LAN address `https://192.168.0.69:3443` with a code from a headless laptop browser: paired, phone data reached the laptop and a laptop record reached the phone with **Sync now**; pointing the Home server at an unreachable address shows "Not at home, will sync later" after about 6 s and switching back syncs again. Back button: leaves the app from the start screen, goes back one route otherwise (the first press with the keyboard open only closes the keyboard).
**Finding:** a plain WebView `fetch()` to the Mac fails (certificate not trusted by the WebView), which is why sync goes through native HTTP. Use only synthetic data in emulator runs.
Not tested: share sheet for PDFs/backups, a real phone's Wi-Fi switching, the status bar colour (the emulator screenshot shows a grey strip and clipped icons; check on the phone), the speech model (it downloads from the Mac's `/models` path, which the APK does not have; works only after you add a home-server fallback for it).
