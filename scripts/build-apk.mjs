// `npm run apk`: signed release APK -> dist-apk/wellbee-<version>.apk (+ dist-apk/wellbee.apk, which the Mac serves at /wellbee.apk).
// Needs the JDK + Android SDK from docs/android.md and the release keystore OUTSIDE git (default ../WellBee-keys). Project-local env only:
// nothing here touches the shell profile. Override with JAVA_HOME, ANDROID_HOME, WB_KEYS_DIR.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const JAVA_HOME = process.env.JAVA_HOME || '/Volumes/KINGSTON/Android/jdk/jdk-21.0.13+9/Contents/Home';
const ANDROID_HOME = process.env.ANDROID_HOME || '/Volumes/KINGSTON/Android/sdk';
const keysDir = process.env.WB_KEYS_DIR || path.resolve(root, '..', 'WellBee-keys');
const die = (m) => { console.error(`apk: ${m}`); process.exit(1); };

for (const [what, p] of [['JDK (JAVA_HOME)', path.join(JAVA_HOME, 'bin', 'java')], ['Android SDK (ANDROID_HOME)', path.join(ANDROID_HOME, 'platform-tools')]]) if (!fs.existsSync(p)) die(`${what} not found at ${p}. See docs/android.md.`);
const propsFile = path.join(keysDir, 'keystore.properties');
if (!fs.existsSync(propsFile)) die(`no release keystore at ${propsFile}. See docs/android.md (never create a second one if the first exists elsewhere: updates would not install).`);
const props = Object.fromEntries(fs.readFileSync(propsFile, 'utf8').split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]));

const env = { ...process.env, JAVA_HOME, ANDROID_HOME, ANDROID_SDK_ROOT: ANDROID_HOME, PATH: `${JAVA_HOME}/bin:${process.env.PATH}`,
  WB_KEYSTORE: props.storeFile, WB_KEYSTORE_PASSWORD: props.storePassword, WB_KEY_ALIAS: props.keyAlias, WB_KEY_PASSWORD: props.keyPassword };
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit', env, ...opts });

const verFile = path.join(root, 'android-version.json');
const versionCode = (JSON.parse(fs.readFileSync(verFile, 'utf8')).versionCode | 0) + 1;
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const versionName = `${pkg.version}-${versionCode}`;
console.log(`apk: building ${versionName} (versionCode ${versionCode})`);

// The PUBLIC certificate of the home server goes into the app (network security config); never the key.
const certPem = fs.readFileSync(path.join(root, 'certs', 'cert.pem'), 'utf8');
if (certPem.includes('PRIVATE KEY')) die('certs/cert.pem contains a private key; refusing to bundle it.');
const raw = path.join(root, 'android/app/src/main/res/raw');
fs.mkdirSync(raw, { recursive: true });
fs.writeFileSync(path.join(raw, 'wellbee_cert.pem'), certPem);

run('npm', ['run', 'build']);
run('npx', ['cap', 'sync', 'android']);
run('./gradlew', ['--no-daemon', '-q', `-PwbVersionCode=${versionCode}`, `-PwbVersionName=${versionName}`, 'assembleRelease'], { cwd: path.join(root, 'android') });

const built = path.join(root, 'android/app/build/outputs/apk/release/app-release.apk');
if (!fs.existsSync(built)) die('gradle finished but app-release.apk is missing (is the release build unsigned?).');
const buildTools = fs.readdirSync(path.join(ANDROID_HOME, 'build-tools')).sort().pop();
run(path.join(ANDROID_HOME, 'build-tools', buildTools, 'apksigner'), ['verify', '--print-certs', built]);

const out = path.join(root, 'dist-apk');
fs.mkdirSync(out, { recursive: true });
const named = path.join(out, `wellbee-${versionName}.apk`);
fs.copyFileSync(built, named);
fs.copyFileSync(built, path.join(out, 'wellbee.apk'));
fs.writeFileSync(verFile, JSON.stringify({ versionCode }, null, 2) + '\n');
console.log(`apk: ${named} (${(fs.statSync(named).size / 1048576).toFixed(1)} MB)`);
console.log('apk: the Mac serves it at https://192.168.0.69:3443/wellbee.apk');
