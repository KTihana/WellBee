import type { CapacitorConfig } from '@capacitor/cli';

/** Android APK (docs/android.md). The app runs from the bundled dist/ at https://localhost (a secure context: WebCrypto + IndexedDB). */
const config: CapacitorConfig = {
  appId: 'app.wellbee.personal',
  appName: 'WellBee',
  webDir: 'dist',
  server: { androidScheme: 'https' },
  android: { allowMixedContent: false },
  plugins: {
    StatusBar: { overlaysWebView: false },
  },
};

export default config;
