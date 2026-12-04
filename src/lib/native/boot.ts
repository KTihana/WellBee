import { isNative } from './homeServer.ts';
import { setNativeSave } from '../pdf/save.ts';
import { requestSync } from '../sync/engine.ts';

/**
 * Android app only (Capacitor). Called once from main.tsx; does nothing in the browser.
 *  - saving files (PDF, backup, calendar) through the system share / save sheet,
 *  - back button: close the open sheet first, then go back, then leave the app,
 *  - status bar follows the theme colour (the <meta name="theme-color"> the theme code already writes),
 *  - sync on resume and when the network changes (the engine's 30 s timer and the 'online' event cover the rest).
 */
export async function initNative(): Promise<void> {
  if (!isNative()) return;
  const [{ App }, { Filesystem, Directory }, { Share }, { StatusBar, Style }, { Network }] = await Promise.all([
    import('@capacitor/app'), import('@capacitor/filesystem'), import('@capacitor/share'), import('@capacitor/status-bar'), import('@capacitor/network'),
  ]);

  setNativeSave(async (bytes, name, mime) => {
    const safe = name.replace(/[^\w.-]+/g, '_').slice(0, 80) || 'wellbee';
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    const { uri } = await Filesystem.writeFile({ path: safe, data: btoa(bin), directory: Directory.Cache });
    try { await Share.share({ title: safe, url: uri, dialogTitle: safe }); }
    catch { /* the person closed the sheet */ }
    void mime;
  });

  void App.addListener('backButton', ({ canGoBack }) => {
    const sheets = document.querySelectorAll<HTMLDialogElement>('dialog[open]');
    if (sheets.length) { sheets[sheets.length - 1].close(); return; }
    if (canGoBack) window.history.back(); else void App.exitApp();
  });

  const paint = () => {
    const color = document.querySelector('meta[name="theme-color"]')?.getAttribute('content');
    // Keep WebView below the Android status bar (Android 15+ edge-to-edge) and use dark status icons on light themes.
    void StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
    void StatusBar.setStyle({ style: Style.Light }).catch(() => {});
    if (color) void StatusBar.setBackgroundColor({ color }).catch(() => {});
  };
  paint();
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  void App.addListener('appStateChange', ({ isActive }) => { if (isActive) requestSync(0); });
  void Network.addListener('networkStatusChange', (s) => { if (s.connected) requestSync(500); });
}
