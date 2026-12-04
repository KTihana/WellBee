import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { Copy, RefreshCw, Trash2 } from 'lucide-react';
import { Button, Card, ConfirmSheet, ListRow } from '../../components/ui';
import { formatCode } from '../../lib/sync/pairing.ts';
import { initSync, joinWithCode, refreshDevices, removeDevice, retrySync, startPairing, syncNow, useSync, type DeviceView, type JoinResult, type PairOffer } from '../../lib/sync/engine.ts';
import { isSyncOn } from '../../lib/sync/tracker.ts';
import { getHomeServer, isNative, setHomeServer } from '../../lib/native/homeServer.ts';
import { QrCode } from './QrCode.tsx';
import './strings.ts';
import './sync.css';

export function useWhen(): (ts: number | null) => string {
  const { t } = useTranslation();
  const [, tick] = useState(0);
  useEffect(() => { const i = setInterval(() => tick((n) => n + 1), 15_000); return () => clearInterval(i); }, []);
  return (ts) => {
    const min = ts ? Math.floor((Date.now() - ts) / 60_000) : 0;
    return min < 1 ? t('sync.justNow') : min < 60 ? t('sync.minAgo', { count: min }) : t('sync.hourAgo', { count: Math.floor(min / 60) });
  };
}

export const joinMessage = (r: JoinResult): string => (r === 'invalid' ? 'sync.bad' : r === 'nocode' ? 'sync.nocode' : r === 'slow' ? 'sync.slow' : 'sync.offline');

/** A code input + Join button. Used in Settings and on the Join page. */
export function JoinForm({ initial = '', autoStart = false, onJoined }: { initial?: string; autoStart?: boolean; onJoined: () => void }) {
  const { t } = useTranslation();
  const [code, setCode] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const native = isNative();
  const [server, setServer] = useState(getHomeServer);   // the APK has no server of its own: the Mac's address, prefilled
  const go = useCallback(async (c: string) => {
    setBusy(true); setErr('');
    if (native && !setHomeServer(server)) { setBusy(false); setErr('sync.badServer'); return; }
    const r = await joinWithCode(c);
    setBusy(false);
    if (r === 'ok') onJoined(); else { setErr(joinMessage(r)); setCode(''); }
  }, [onJoined, t, native, server]);
  const showField = !(autoStart && initial) || !!err; // a link already carries the secret: no field unless it failed
  const started = useRef(false);
  useEffect(() => { if (autoStart && initial && !started.current) { started.current = true; void go(initial); } }, [autoStart, initial, go]);
  return (
    <form className="sync-join" onSubmit={(e) => { e.preventDefault(); void go(code); }}>
      {native && showField && (
        <label className="bk-field"><span>{t('sync.serverLabel')}</span>
          <input className="ui-input sync-server" data-testid="join-server" value={server} onChange={(e) => setServer(e.target.value)} inputMode="url" autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} /></label>
      )}
      {showField ? (
        <label className="bk-field"><span>{t('sync.codeLabel')}</span>
          <input className="ui-input" data-testid="join-code" value={code} onChange={(e) => setCode(e.target.value)} maxLength={13} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} placeholder="XXXXX-XXXXX" /></label>
      ) : <p className="ui-muted" role="status">{t('sync.joining')}</p>}
      <p className="sync-error" role="alert" data-testid="join-error">{err && t(err)}</p>
      {showField && <div className="sync-actions"><Button variant="primary" type="submit" disabled={busy} data-testid="join-go">{busy ? t('sync.joining') : t('sync.joinGo')}</Button></div>}
    </form>
  );
}

function Offer({ offer, baseline, onClose }: { offer: PairOffer; baseline: number; onClose: () => void }) {
  const { t } = useTranslation();
  const devices = useSync((s) => s.devices);
  const [copied, setCopied] = useState(false);
  useEffect(() => { const i = setInterval(() => void refreshDevices(), 3000); return () => clearInterval(i); }, []);
  const joined = devices.length > baseline;
  const copy = async () => { try { await navigator.clipboard.writeText(offer.link); setCopied(true); } catch { /* clipboard blocked: the link is shown anyway */ } };
  return (
    <div className="sync-offer" data-testid="pair-offer">
      <div className="ui-card__title">{t('sync.scanTitle')}</div>
      <QrCode value={offer.link} label={t('sync.scanTitle')} />
      <div className="sync-code" data-testid="pair-code">{formatCode(offer.code)}</div>
      <p className="ui-muted" data-testid="pair-iphone">{t('sync.iphoneApp')}</p>
      <div className="sync-link">
        <span className="sync-link__url" data-testid="pair-link">{offer.link}</span>
        <Button size="sm" onClick={() => void copy()}><Copy className="nav-icon" aria-hidden="true" />{copied ? t('sync.copied') : t('sync.copy')}</Button>
      </div>
      <p className="ui-muted">{joined ? t('sync.added') : `${t('sync.scanHint')} ${t('sync.waiting')}`}</p>
      <Button variant={joined ? 'primary' : 'secondary'} onClick={onClose}>{joined ? t('sync.done') : t('sync.cancel')}</Button>
    </div>
  );
}

function RemoveButton({ d }: { d: DeviceView }) {
  const { t } = useTranslation();
  const [ask, setAsk] = useState(false);
  const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { await removeDevice(d.id); } catch { /* shown by the status line */ } setBusy(false); setAsk(false); };
  const k = d.self ? 'leave' : 'remove';
  return (
    <>
      <Button size="sm" onClick={() => setAsk(true)} data-testid={d.self ? 'device-leave' : 'device-remove'}><Trash2 className="nav-icon" aria-hidden="true" />{t('sync.remove')}</Button>
      {ask && <ConfirmSheet testId="device-confirm" title={t(`sync.${k}Title`)} text={t(`sync.${k}Text`)} cancelLabel={t('sync.keep')} confirmLabel={t('sync.remove')} busy={busy} onCancel={() => setAsk(false)} onConfirm={() => void go()} />}
    </>
  );
}

/** APK only: where the Mac is. Saved when you leave the field; a bad address is ignored and the last good one comes back. */
function HomeServerField() {
  const { t } = useTranslation();
  const [v, setV] = useState(getHomeServer);
  const save = () => { const n = setHomeServer(v); setV(n ?? getHomeServer()); };
  return (
    <label className="bk-field"><span>{t('sync.serverLabel')}</span>
      <input className="ui-input sync-server" data-testid="home-server" value={v} onChange={(e) => setV(e.target.value)} onBlur={save} inputMode="url" autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} /></label>
  );
}

const label = (t: (k: string) => string, d: DeviceView) => (d.label ? `${d.label.kind === 'phone' ? t('sync.kindPhone') : t('sync.kindLaptop')} · ${d.label.browser}` : t('sync.unknown'));

/** Settings > Devices: status, device list, Add a device (QR + code + link), Join with a code, Remove. */
export function DevicesCard() {
  const { t } = useTranslation();
  const when = useWhen();
  const { phase, lastSyncAt, devices } = useSync();
  const [offer, setOffer] = useState<(PairOffer & { baseline: number }) | null>(null);
  const [joining, setJoining] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { void initSync().then(() => refreshDevices()); }, []);
  useEffect(() => { if (lastSyncAt) void refreshDevices(); }, [lastSyncAt]);
  const [on, setOn] = useState(false);
  useEffect(() => { void isSyncOn().then(setOn); }, [phase]);
  const paired = phase !== 'off' || on;

  const add = async () => {
    setBusy(true); setErr('');
    try { const o = await startPairing(); setOffer({ ...o, baseline: (await refreshDevices()).length }); } catch { setErr('sync.failed'); }
    setBusy(false);
  };
  const status = phase === 'syncing' ? t('sync.statusSyncing') : phase === 'offline' ? t(isNative() ? 'sync.statusAway' : 'sync.statusOffline') : phase === 'error' ? t('sync.statusError') : phase === 'removed' ? t('sync.statusRemoved') : phase === 'reset' ? t('sync.statusReset') : phase === 'synced' ? t('sync.statusSynced', { when: when(lastSyncAt) }) : '';

  return (
    <Card className="sync" data-testid="devices-card" id="devices">
      <div className="ui-card__title">{t('sync.title')}</div>
      {paired && status && <p className={`sync-status${phase === 'offline' || phase === 'removed' || phase === 'reset' || phase === 'error' ? ' sync-status--off' : ''}`} role="status" data-testid="sync-status" data-phase={phase} onClick={() => void (phase === 'error' ? retrySync() : syncNow())}>{status}</p>}
      {!paired && !offer && <p className="ui-muted">{t('sync.intro')}</p>}
      {paired && devices.length > 0 && (
        <div className="sync-list" data-testid="device-list">
          {devices.map((d) => (
            <ListRow key={d.id}
              label={<span className="sync-dev"><span className="sync-dev__name">{label(t, d)}</span><span className="ui-muted">{d.self ? t('sync.thisDevice') : t('sync.addedOn', { date: new Date(d.createdAt).toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' }) })}</span></span>}
              trailing={<RemoveButton d={d} />} />
          ))}
        </div>
      )}
      {offer ? <Offer offer={offer} baseline={offer.baseline} onClose={() => setOffer(null)} /> : joining ? (
        <>
          <div className="ui-card__title">{t('sync.joinTitle')}</div>
          <p className="ui-muted">{t('sync.joinHint')}</p>
          <JoinForm onJoined={() => { setJoining(false); void refreshDevices(); }} />
          <div className="sync-actions"><Button onClick={() => setJoining(false)}>{t('sync.cancel')}</Button></div>
        </>
      ) : (
        <>
          <p className="sync-error" role="alert">{err && t(err)}</p>
          <div className="sync-actions">
            <Button variant="primary" onClick={() => void add()} disabled={busy} data-testid="add-device">{busy ? t('sync.working') : t('sync.add')}</Button>
            <Button onClick={() => setJoining(true)} data-testid="join-device">{t('sync.join')}</Button>
            {paired && <Button onClick={() => void syncNow()} disabled={phase === 'syncing'} data-testid="sync-now"><RefreshCw className="nav-icon" aria-hidden="true" />{t('sync.syncNow')}</Button>}
          </div>
          {isNative() && <HomeServerField />}
        </>
      )}
    </Card>
  );
}
