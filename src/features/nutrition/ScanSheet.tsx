import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Lock } from 'lucide-react';
import { Button, CloseButton } from '../../components/ui';
import { lookupBarcode, type LookupResult } from '../../lib/barcode/lookup.ts';
import { normalizeBarcode } from '../../lib/barcode/validate.ts';
import { secureUrl } from '../dna/DnaImport.tsx';
import '../dna/importStrings.ts';
import './scanStrings.ts';

type Cam = 'starting' | 'on' | 'denied' | 'no-camera' | 'failed' | 'insecure';

/**
 * Full-screen camera sheet. The decoder (native BarcodeDetector, or the bundled zxing-wasm) is loaded only when this opens.
 * The first valid code stops the camera and looks the product up; typing the number always works (no camera, no permission, plain http).
 */
export default function ScanSheet({ online, onResult, onClose }: { online: boolean; onResult: (r: Extract<LookupResult, { kind: 'found' | 'unknown' }>) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const busy = useRef(false);
  const stopRef = useRef<() => void>(() => undefined);
  const [cam, setCam] = useState<Cam>(typeof window !== 'undefined' && window.isSecureContext === false ? 'insecure' : 'starting');
  const [looking, setLooking] = useState(false);
  const [typing, setTyping] = useState(false);
  const [digits, setDigits] = useState('');
  const [bad, setBad] = useState(false);

  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);

  const finish = async (raw: string) => {
    if (busy.current) return;
    const n = normalizeBarcode(raw);
    if (!n) { setBad(true); return; }
    busy.current = true; setLooking(true); stopRef.current();
    const r = await lookupBarcode(n.code, online);
    if (r.kind === 'invalid') { busy.current = false; setLooking(false); setBad(true); return; }
    onResult(r);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    if (cam === 'insecure') return;
    let cancelled = false;
    let handle: { stop: () => void } | null = null;
    void (async () => {
      try {
        const dec = await import('../../lib/barcode/decoder.ts');
        if (cancelled || !video.current) return;
        handle = await dec.startScanner(video.current, (raw) => { if (normalizeBarcode(raw)) void finishRef.current(raw); });
        if (cancelled) { handle.stop(); return; }
        stopRef.current = handle.stop;
        setCam('on');
      } catch (e) {
        if (!cancelled) setCam((e as { reason?: Cam }).reason ?? 'failed');
      }
    })();
    return () => { cancelled = true; handle?.stop(); stopRef.current = () => undefined; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = () => ref.current?.close();
  const msg = cam === 'denied' ? t('food.scan.denied') : cam === 'no-camera' ? t('food.scan.noCamera') : cam === 'failed' ? t('food.scan.failed') : null;

  return (
    <dialog ref={ref} className="sheet scan" aria-labelledby="scan-title" onClose={onClose} data-testid="scan-sheet">
      <div className="sheet__body scan__body">
        <div className="sheet__head">
          <h2 id="scan-title" className="ui-card__title">{t('food.scan.title')}</h2>
          <CloseButton onClick={close} />
        </div>

        <div className="scan__view" data-testid="scan-view" data-cam={cam}>
          <video ref={video} className="scan__video" muted playsInline aria-hidden="true" />
          {cam === 'on' && !looking && (
            <>
              <span className="scan__frame" aria-hidden="true"><span className="scan__line" /></span>
              <p className="scan__status" role="status">{t('food.scan.looking')}</p>
            </>
          )}
          {cam === 'starting' && (
            <div className="scan__msg">
              <p>{t('food.scan.looking')}</p>
            </div>
          )}
          {looking && <p className="scan__status" role="status" data-testid="scan-looking">{t('food.scan.lookingUp')}</p>}
          {(msg || cam === 'insecure') && (
            <div className="scan__msg">
              {cam === 'insecure' ? (
                <>
                  <p>{t('food.scan.insecure')}</p>
                  <a className="ui-btn" href={secureUrl(window.location.href)} data-testid="scan-open-secure"><Lock className="nav-icon" aria-hidden="true" />{t('dna.import.openSecure')}</a>
                  <p className="ui-muted">{t('dna.import.certNote')}</p>
                </>
              ) : (
                <>
                  <p>{msg}</p>
                  {cam === 'denied' && typeof window !== 'undefined' && (window as unknown as { WellBeeNative?: { openAppSettings?: () => void } }).WellBeeNative?.openAppSettings && (
                    <Button type="button" variant="primary" onClick={() => (window as unknown as { WellBeeNative?: { openAppSettings?: () => void } }).WellBeeNative?.openAppSettings?.()} data-testid="scan-open-settings">
                      {t('food.scan.openSettings', { defaultValue: 'Open settings' })}
                    </Button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {typing ? (
          <form className="scan__type" onSubmit={(e) => { e.preventDefault(); void finish(digits); }}>
            <label htmlFor="scan-number" className="field__label">{t('food.scan.number')}</label>
            <div className="scan__typerow">
              <input id="scan-number" className="ui-input" inputMode="numeric" autoFocus autoComplete="off" value={digits} data-testid="scan-number"
                onChange={(e) => { setDigits(e.target.value.replace(/[^\d\s-]/g, '')); setBad(false); }} aria-invalid={bad} />
              <Button variant="primary" type="submit" disabled={!digits.trim() || looking} data-testid="scan-find">{t('food.scan.find')}</Button>
            </div>
            {bad && <p className="scan__bad" role="alert">{t('food.scan.invalid')}</p>}
          </form>
        ) : (
          <Button block onClick={() => setTyping(true)} data-testid="scan-type">{t('food.scan.typeIt')}</Button>
        )}
      </div>
    </dialog>
  );
}
