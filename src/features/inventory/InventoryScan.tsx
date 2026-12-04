import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton } from '../../components/ui';
import { useSettings } from '../../store/settings';
import { useAskOnce } from '../setup/profileStore.ts';
import { catFromFoodCategory } from '../../lib/inventory/shelfLife.ts';
import type { Food } from '../../lib/foods';
import { foodName } from '../nutrition/foodEntry.ts';
import UnknownProduct from '../nutrition/UnknownProduct.tsx';
import { addStock } from './actions.ts';
import '../nutrition/scanStrings.ts';
import './strings.ts';

const ScanSheet = lazy(() => import('../nutrition/ScanSheet.tsx'));
type Step = { kind: 'ask' } | { kind: 'scan' } | { kind: 'unknown'; code: string; offline: boolean };

/** Scan a barcode from Inventory: the reused scanner, then the product goes straight into Fridge / pantry with its shelf life. */
export function InventoryScan({ onClose }: { onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const online = useSettings((s) => s.onlineBarcode);
  const ask = useAskOnce('barcodeOnline');
  const [step, setStep] = useState<Step | null>(null);
  useEffect(() => { if (step === null && ask.pending !== undefined) setStep(ask.pending ? { kind: 'ask' } : { kind: 'scan' }); }, [ask.pending, step]);
  const dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = dlg.current; if (d && !d.open && step && step.kind !== 'scan') d.showModal(); }, [step]);

  const add = (food: Food, code: string) => { void addStock({ name: foodName(food, lang), barcode: code, priceId: food.priceId, cat: catFromFoodCategory(food.category) }); onClose(); };
  const answer = (yes: boolean) => { if (yes) useSettings.getState().setOnlineBarcode(true); void ask.answer({}); setStep({ kind: 'scan' }); };

  return (
    <>
      {step?.kind === 'scan' && (
        <Suspense fallback={null}>
          <ScanSheet online={online} onClose={onClose}
            onResult={(r) => { if (r.kind === 'found') add(r.food, r.code); else setStep({ kind: 'unknown', code: r.code, offline: r.reason === 'offline' }); }} />
        </Suspense>
      )}
      {step && step.kind !== 'scan' && (
        <dialog ref={dlg} className="sheet" aria-labelledby="invscan-title" onClose={onClose} data-testid="inv-scan-dialog">
          <div className="sheet__body">
            <div className="sheet__head">
              <h2 id="invscan-title" className="ui-card__title">{step.kind === 'ask' ? t('food.scan.askTitle') : t('food.scan.newTitle')}</h2>
              <CloseButton onClick={() => dlg.current?.close()} />
            </div>
            {step.kind === 'ask' && (
              <div className="scan-ask" data-testid="scan-ask">
                <p className="ui-muted">{t('food.scan.askText')}</p>
                <Button variant="primary" block onClick={() => answer(true)} data-testid="scan-ask-yes">{t('food.scan.askYes')}</Button>
                <Button block onClick={() => answer(false)} data-testid="scan-ask-device">{t('food.scan.askDevice')}</Button>
              </div>
            )}
            {step.kind === 'unknown' && <UnknownProduct key={step.code} code={step.code} offline={step.offline} onSaved={(food) => add(food, step.code)} />}
          </div>
        </dialog>
      )}
    </>
  );
}
