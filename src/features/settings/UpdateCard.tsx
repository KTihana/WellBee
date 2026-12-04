import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Download, RefreshCw } from 'lucide-react';
import { Button, Card } from '../../components/ui';

const RELEASE_API = 'https://api.github.com/repos/KTihana/WellBee/releases/tags/latest';
const FALLBACK_APK = 'https://github.com/KTihana/WellBee/releases/download/latest/WellBee.apk';

interface NativeUpdateBridge {
  getAppVersionCode?: () => number;
  downloadAndInstallUpdate?: (apkUrl: string) => void;
}

function getNativeBridge(): NativeUpdateBridge | null {
  if (typeof window === 'undefined') return null;
  return (window as unknown as { WellBeeNative?: NativeUpdateBridge }).WellBeeNative ?? null;
}

function getCurrentBuild(): number {
  const nativeCode = getNativeBridge()?.getAppVersionCode?.() ?? 0;
  if (nativeCode > 0) return nativeCode;
  const envBuild = Number(import.meta.env.VITE_APP_BUILD ?? 0);
  return Number.isFinite(envBuild) ? envBuild : 0;
}

function parseBuildNumber(body: string, name: string): number {
  const m1 = /wb-build:(\d+)/.exec(body);
  if (m1) return Number(m1[1]);
  const m2 = /Build\s+#?(\d+)/i.exec(`${name} ${body}`);
  return m2 ? Number(m2[1]) : 0;
}

/** Settings card: checks for new WellBee Android releases and downloads/installs in-app without opening GitHub. */
export function UpdateCard() {
  const { i18n } = useTranslation();
  const hr = i18n.language === 'hr';
  const currentBuild = getCurrentBuild();
  const [checking, setChecking] = useState(false);
  const [latestBuild, setLatestBuild] = useState<number | null>(null);
  const [apkUrl, setApkUrl] = useState(FALLBACK_APK);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const check = useCallback(async () => {
    setChecking(true);
    setError(null);
    try {
      const res = await fetch(RELEASE_API, { headers: { Accept: 'application/vnd.github+json' } });
      if (!res.ok) throw new Error(hr ? 'Provjera nije uspjela.' : 'Could not check for updates.');
      const data = (await res.json()) as {
        name?: string;
        body?: string;
        assets?: { name?: string; browser_download_url?: string }[];
      };
      const build = parseBuildNumber(data.body ?? '', data.name ?? '');
      const asset = (data.assets ?? []).find((a) => a.name?.endsWith('.apk'));
      if (asset?.browser_download_url) setApkUrl(asset.browser_download_url);
      setLatestBuild(build);
    } catch (e) {
      setError(e instanceof Error ? e.message : (hr ? 'Nema internetske veze.' : 'No internet connection.'));
    } finally {
      setChecking(false);
    }
  }, [hr]);

  useEffect(() => {
    void check();
  }, [check]);

  const hasUpdate = latestBuild !== null && latestBuild > 0 && latestBuild > currentBuild;

  const startDownload = () => {
    setError(null);
    const bridge = getNativeBridge();
    if (bridge?.downloadAndInstallUpdate) {
      const w = window as unknown as {
        __wellbeeUpdateProgress?: (pct: number) => void;
        __wellbeeUpdateDone?: () => void;
        __wellbeeUpdateError?: (msg: string) => void;
      };
      w.__wellbeeUpdateProgress = (pct: number) => setProgress(pct);
      w.__wellbeeUpdateDone = () => {
        setDownloading(false);
        setProgress(100);
      };
      w.__wellbeeUpdateError = (msg: string) => {
        setDownloading(false);
        setError(msg || (hr ? 'Preuzimanje nije uspjelo.' : 'Download failed.'));
      };
      setDownloading(true);
      setProgress(0);
      bridge.downloadAndInstallUpdate(apkUrl);
      return;
    }
    // Web fallback: direct APK file download without opening GitHub page
    const a = document.createElement('a');
    a.href = apkUrl;
    a.download = 'WellBee.apk';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <Card className="ui-stack" data-testid="settings-update">
      <div className="ui-card__title">{hr ? 'Ažuriranja aplikacije' : 'App updates'}</div>
      <p className="ui-muted settings-note">
        {checking
          ? (hr ? 'Provjeravam novu verziju…' : 'Checking for updates…')
          : hasUpdate
            ? (hr ? `Dostupna je nova verzija (izdanje #${latestBuild}). Tvoji podaci ostaju sačuvani.` : `New version available (Build #${latestBuild}). Your data stays saved.`)
            : latestBuild !== null
              ? (hr ? `Imaš najnoviju verziju${currentBuild ? ` (#${currentBuild})` : ''}.` : `You’re up to date${currentBuild ? ` (Build #${currentBuild})` : ''}.`)
              : (hr ? `Trenutna verzija${currentBuild ? `: #${currentBuild}` : ''}` : `Current version${currentBuild ? `: Build #${currentBuild}` : ''}`)}
      </p>
      {error && <p className="ui-muted settings-note" role="alert">{error}</p>}
      <div className="ui-chips">
        {hasUpdate ? (
          <Button variant="primary" disabled={downloading} onClick={startDownload} data-testid="update-download">
            <Download className="nav-icon" aria-hidden="true" />
            {downloading
              ? (hr ? `Preuzimanje… ${progress}%` : `Downloading… ${progress}%`)
              : (hr ? 'Preuzmi i instaliraj' : 'Download & install')}
          </Button>
        ) : (
          <Button disabled={checking} onClick={() => void check()} data-testid="update-check">
            {latestBuild !== null && !hasUpdate && !checking
              ? <CheckCircle2 className="nav-icon" aria-hidden="true" />
              : <RefreshCw className="nav-icon" aria-hidden="true" />}
            {hr ? 'Provjeri ažuriranja' : 'Check for updates'}
          </Button>
        )}
      </div>
    </Card>
  );
}
