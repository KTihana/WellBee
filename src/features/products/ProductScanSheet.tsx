import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton } from '../../components/ui';
import { normalizeBarcode } from '../../lib/barcode/validate.ts';
import { lookupProductBarcode, type BarcodeResult } from '../../lib/products/lookup.ts';
import type { CatalogKind } from '../../lib/products/types.ts';
import '../nutrition/scanStrings.ts';
import './strings.ts';

type Cam = 'starting' | 'on' | 'denied' | 'no-camera' | 'failed';

/** Full-screen camera for a product barcode (same look as the food scanner). The first valid code stops the camera and looks the product up. Typing the number always works. */
export default function ProductScanSheet({ kind, online, onResult, onClose }: { kind: CatalogKind; online: boolean; onResult: (r: Extract<BarcodeResult, { kind: 'found' | 'unknown' }>) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const busy = useRef(false);
  const stopRef = useRef<() => void>(() => undefined);
  const [cam, setCam] = useState<Cam>('starting');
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
    const r = await lookupProductBarcode(n.code, kind, online);
    if (r.kind === 'invalid') { busy.current = false; setLooking(false); setBad(true); return; }
    onResult(r);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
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
      } catch (e) { if (!cancelled) setCam((e as { reason?: Cam }).reason ?? 'failed'); }
    })();
    return () => { cancelled = true; handle?.stop(); stopRef.current = () => undefined; };
  }, []);

  const msg = cam === 'denied' ? t('food.scan.denied') : cam === 'no-camera' ? t('food.scan.noCamera') : cam === 'failed' ? t('food.scan.failed') : null;
  return (
    <dialog ref={ref} className="sheet scan" aria-labelledby="pscan-title" onClose={onClose} data-testid="prod-scan">
      <div className="sheet__body scan__body">
        <div className="sheet__head">
          <h2 id="pscan-title" className="ui-card__title">{t('prod.scanTitle')}</h2>
          <CloseButton onClick={() => ref.current?.close()} />
        </div>
        <div className="scan__view" data-cam={cam}>
          <video ref={video} className="scan__video" muted playsInline aria-hidden="true" />
          {cam === 'on' && !looking && (<><span className="scan__frame" aria-hidden="true"><span className="scan__line" /></span><p className="scan__status" role="status">{t('food.scan.looking')}</p></>)}
          {cam === 'starting' && <p className="scan__status" role="status">{t('food.scan.looking')}</p>}
          {looking && <p className="scan__status" role="status">{t('food.scan.lookingUp')}</p>}
          {msg && <div className="scan__msg"><p>{msg}</p></div>}
        </div>
        {typing ? (
          <form className="scan__type" onSubmit={(e) => { e.preventDefault(); void finish(digits); }}>
            <label htmlFor="pscan-number" className="field__label">{t('food.scan.number')}</label>
            <div className="scan__typerow">
              <input id="pscan-number" className="ui-input" inputMode="numeric" autoFocus autoComplete="off" value={digits} data-testid="prod-scan-number"
                onChange={(e) => { setDigits(e.target.value.replace(/[^\d\s-]/g, '')); setBad(false); }} aria-invalid={bad} />
              <Button variant="primary" type="submit" disabled={!digits.trim() || looking} data-testid="prod-scan-find">{t('food.scan.find')}</Button>
            </div>
            {bad && <p className="scan__bad" role="alert">{t('food.scan.invalid')}</p>}
          </form>
        ) : <Button block onClick={() => setTyping(true)} data-testid="prod-scan-type">{t('food.scan.typeIt')}</Button>}
      </div>
    </dialog>
  );
}
