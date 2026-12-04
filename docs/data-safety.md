# Data safety

WellBee is local first: your data lives in this browser, encrypted. Nothing is lost by an app update, but a browser can delete site data, and a different address means a different (empty) copy. This page says where things live, how they are copied and how to get them back.

## What is stored where
- **IndexedDB `wellbee`** in this browser, for the exact origin you open (for example `https://192.168.0.69:3443`). Every record is AES-256-GCM encrypted with a data key that your PIN unlocks. Plain stores: `meta` (lock record, schema version, sync state) and `keys` (device key, sync keys). The rest are encrypted record stores (see `src/lib/db/schema.ts`), including DNA (`dnaGenotypes`, `dnaProfile` and the packed genotype blob).
- **localStorage** holds only language, theme, text size and small tips. The `kv` store (encrypted) holds device settings and backup state.
- **Paired devices** each hold a full encrypted copy; the home server only relays encrypted changes and keeps none of your data.

## Backup paths
1. **Another paired device (automatic).** If sync is on, every paired device holds a copy. Settings > Backup shows "Copy on another device". While a device is paired, WellBee does not nag about backup files.
2. **Weekly backup file.** With a backup code set, WellBee saves an encrypted `wellbee-backup-YYYY-MM-DD.wbk` once a week: into a chosen folder (Chrome or Edge, automatic) or as a download with a reminder (Safari, Firefox). The last 8 are kept in a folder. "Last backup" in Settings shows the date.
3. **Back up before Start fresh.** The Start fresh and Restart sheets offer "Download a backup first" when a backup code is set.

## How to restore
Settings > Backup > More > Restore from backup. Pick the `.wbk` file, type its backup code, confirm. This replaces all data on this device. A wrong code changes nothing. A backup made by a newer app version is refused: update the app first. On a new device, open WellBee at the same address, set a PIN, then restore, or pair it with another device and let sync deliver everything.

## Risks and what WellBee does about them
- **Browser eviction.** After unlock WellBee asks for persistent storage (`navigator.storage.persist()`); Settings > Backup shows "Storage kept: Yes/No" and, if No, one short tip.
- **Safari's 7-day rule.** WebKit's tracking prevention deletes all script-writable storage (IndexedDB included) after seven days of Safari use without interaction with the site. Web apps added to the Home Screen have their own counter and are exempt (https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/, "7-Day Cap on All Script-Writeable Storage"). So on iPhone and iPad: Share, Add to Home Screen, and open WellBee from there. WellBee shows this tip once in Settings > Backup. The page has a web manifest and Apple touch icon, so it installs as a standalone app (a service worker keeps the app shell on the phone so it opens with the Mac off; production build only, see Offline below).
- **Home Screen / Dock install = a separate, empty copy.** On Safari (iPhone, and Mac Sonoma+ "Add to Dock") an installed web app gets its own storage container, not the one of the Safari tab. Opening the installed WellBee therefore shows an empty app, which looks like lost data; the real data is still in the tab (and the other way round). So the backup tips (`backup.tipHome`, `backup.tipPersist`) no longer say "add WellBee to the Home Screen": they say to open WellBee the same way every time, and that an installed app keeps its own separate data, which can be moved with a backup and restore. The tip is shown once, only where relevant (storage not kept, or Safari in a normal tab), and is dismissible; it was kept rather than dropped because the Safari 7-day clearing is real and a backup is the fix. Sample data mode is a separate case: a persistent "Sample data · Back to my data" strip is shown on every screen while it is on, so made-up data is never mistaken for lost data.
- **The address is the database.** IndexedDB belongs to the exact origin. If the Mac's LAN IP changes, `https://192.168.0.69:3443` opens an empty WellBee (your data is still in the old origin on that browser, but you cannot reach it from the new address). Keep the IP fixed with a DHCP reservation in the router (Mac Mini, Wi-Fi/Ethernet MAC address, 192.168.0.69). A stable alternative is the Mac's Bonjour name, `https://<LocalHostName>.local:3443`; `npm run certs` adds it to the certificate. Switching to it later is a new origin: back up on the old address, restore on the new one. Do not switch without a backup.
- **Schema upgrades.** Opening an older database upgrades its structure in place, and a self-heal loop creates any missing store. Record migrations skip missing stores. If a migration fails at unlock it is logged and unlock continues (the PIN was right; rows stay as they were). Tests (`src/lib/db/upgrade.test.ts`) open databases from v9 up to the current version with rows, upgrade and read them.
- **Lost PIN or backup code.** Neither can be recovered: data and backups are encrypted. Write the backup code down.

## Phone setup (Android, Chrome)
The home server uses a self-signed certificate. To make Chrome trust it (and let the offline app shell work):
1. On the phone, on home Wi-Fi, open `https://192.168.0.69:3443/wellbee-cert.cer` in Chrome (accept the warning once). The file downloads. The server only ever serves the public certificate, never the key.
2. Settings > Security (or Security & privacy) > Encryption & credentials (More security settings) > Install a certificate > CA certificate > Install anyway, then pick the downloaded `wellbee-cert.cer` from Downloads.
3. Reopen Chrome and go to `https://192.168.0.69:3443`. No warning. Menu > Add to Home screen / Install app.
Chrome on Android trusts user-installed CAs for websites. The certificate is CA-capable (basicConstraints CA:TRUE), which Android's installer expects. It lists the Mac's IP and `.local` name, so regenerate it (`npm run certs -- --force`, then reinstall) only if those change.
iPhone, if ever needed: the same file, then Settings > Profile Downloaded > Install, and Settings > General > About > Certificate Trust Settings > full trust.
The second device joins with the QR (opens in Chrome) or, inside the installed app or a future APK, Settings > Devices > Join with a code.

## Offline
Production only (`npm run build` then `npm start`): a service worker caches the app shell, so the app opens and logs with no network and syncs when the server is reachable again. `/api/*` is never cached. A new build installs quietly and takes over the next time the app is opened (a small "Updated" toast, never a reload). The dev server (`npm run dev`) has no service worker.
