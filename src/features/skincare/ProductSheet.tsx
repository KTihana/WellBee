import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScanBarcode } from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure, Segmented, StartedField, Stepper, SwitchRow, RemoveButton } from '../../components/ui';
import { splitStart, startWhenOf, type StartWhen } from '../../lib/approxDate.ts';
import type { SkinProduct, SkinProductType } from '../../lib/db/entities.ts';
import { guessType, PAO_CHOICES, PRODUCT_TYPES, paoOf, useOf, type Use } from '../../lib/skin/catalog.ts';
import { useSettings } from '../../store/settings';
import { boxOf, defaultBox, type Box } from '../../lib/products/storage.ts';
import { isSingleUse, SHEET_NAME } from '../../lib/skin/masks.ts';
import { parseSpf } from '../../lib/skin/spf.ts';
import { SpfField, type SpfValue } from './SpfField.tsx';
import { StorageField } from '../products/StorageField.tsx';
import { Sheet } from '../calendar/Sheet.tsx';
import { useAskOnce } from '../setup/profileStore.ts';
import { addProduct, removeProduct, saveProduct } from './actions.ts';
import './strings.ts';
import './maskStrings.ts';

const ScanSheet = lazy(() => import('../nutrition/ScanSheet.tsx'));

interface Props { open: boolean; product: SkinProduct | null; today: string; onClose: () => void }

/** Add or edit a product: the name first (the type is guessed), scan fills the name, everything else is behind More. */
export default function ProductSheet({ open, product, today, onClose }: Props) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="skin-sheet-title">
      <Form key={product?.id ?? 'new'} product={product} today={today} onClose={onClose} />
    </Sheet>
  );
}

function Form({ product, today, onClose }: Omit<Props, 'open'>) {
  const { t } = useTranslation();
  const [name, setName] = useState(product?.name ?? '');
  const [type, setType] = useState<SkinProductType>(product?.type ?? 'other');
  const [typeTouched, setTypeTouched] = useState(!!product);
  const [barcode, setBarcode] = useState(product?.barcode);
  const [more, setMore] = useState(false);
  const [box, setBox] = useState<Box>(product ? boxOf(product.info) : 'shelf');
  const [boxTouched, setBoxTouched] = useState(!!product);
  const [start, setStart] = useState<StartWhen | undefined>(startWhenOf(product?.openedOn, product?.startWhen));
  const [pao, setPao] = useState<number | null>(product?.paoMonths ?? null);
  const [use, setUse] = useState<Use | null>(product?.use ?? null);
  const [patch, setPatch] = useState<string>(product?.patchOn ?? '');
  const [count, setCount] = useState<number>(Math.max(0, product?.packLeft ?? 1));
  const [singleTouched, setSingleTouched] = useState<boolean | null>(product?.singleUse ?? null);
  const single = singleTouched ?? (product ? isSingleUse(product) : SHEET_NAME.test(name));
  const [brand, setBrand] = useState(product?.info?.brand ?? '');
  const [directions, setDirections] = useState(product?.info?.directions ?? '');
  /** the stored SPF, else the one the name says (shown pre-filled, saved only when she saves) */
  const [sun, setSun] = useState<SpfValue>(() => { const n = product ? parseSpf(product.name) : null; return { spf: product?.info?.spf ?? n?.spf ?? null, plus: product?.info?.spf ? !!product.info.spfPlus : !!n?.plus, uva: product?.info?.uva ?? null }; });
  const [sunTouched, setSunTouched] = useState(!!product);
  const [scanning, setScanning] = useState(false);
  const [asking, setAsking] = useState(false);
  const online = useSettings((s) => s.onlineBarcode);
  const askOnline = useAskOnce('barcodeOnline');

  const pickName = (v: string) => { setName(v); if (!boxTouched) setBox(defaultBox(v, product?.info?.brand)); if (!typeTouched) setType(guessType(v)); if (!sunTouched) { const n = parseSpf(v); setSun((s) => ({ ...s, spf: n?.spf ?? null, plus: !!n?.plus })); } };
  const startScan = () => { if (askOnline.pending) setAsking(true); else setScanning(true); };
  const answer = (yes: boolean) => { if (yes) useSettings.getState().setOnlineBarcode(true); void askOnline.answer({}); setAsking(false); setScanning(true); };
  const current = { type, use: use ?? undefined, paoMonths: pao ?? undefined };

  /** the product's info with the box she chose (nothing stored for a plain shelf product that had no info) */
  const info = () => {
    const base = { ...product?.info, storage: box, brand: brand.trim() || undefined, directions: directions.trim() || undefined, spf: sun.spf ?? undefined, spfPlus: sun.spf && sun.plus ? true : undefined, uva: sun.uva ?? undefined };
    const keep = !!product?.info || box === 'fridge' || !!base.brand || !!base.directions || !!base.spf || !!base.uva;
    return keep ? base : undefined;
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const data = { name: n, type, barcode, openedOn: splitStart(start).date, startWhen: splitStart(start).startWhen, paoMonths: pao ?? undefined, use: use ?? undefined, patchOn: patch || undefined, info: info(), packLeft: type === 'mask' && single ? count : undefined, singleUse: type === 'mask' ? single : undefined };
    if (product) { if (await saveProduct(product, data)) onClose(); } else { await addProduct(data); onClose(); }
  };

  if (asking) {
    return (
      <div className="sheet__body scan-ask" data-testid="skin-scan-ask">
        <p className="ui-card__title">{t('food.scan.askTitle')}</p>
        <p className="ui-muted">{t('food.scan.askText')}</p>
        <Button variant="primary" block onClick={() => answer(true)} data-testid="skin-ask-yes">{t('food.scan.askYes')}</Button>
        <Button block onClick={() => answer(false)} data-testid="skin-ask-device">{t('food.scan.askDevice')}</Button>
      </div>
    );
  }

  return (
    <form className="sheet__body" onSubmit={save}>
      <div className="sheet__head">
        <h2 id="skin-sheet-title" className="ui-card__title">{product ? t('skin.sheet.edit') : t('skin.sheet.new')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <label htmlFor="skin-name" className="field__label">{t('skin.sheet.name')}</label>
        <div className="skin-name">
          <input id="skin-name" className="ui-input field__input" value={name} onChange={(e) => pickName(e.target.value)} placeholder={t('skin.sheet.namePh')} autoFocus={!product} data-testid="skin-name" />
          <Button onClick={startScan} data-testid="skin-scan"><ScanBarcode className="nav-icon" aria-hidden="true" />{t('skin.sheet.scan')}</Button>
        </div>
      </div>
      {!product?.area && <div className="field">
        <span className="field__label">{t('skin.sheet.type')}</span>
        <div className="ui-chips" role="group" aria-label={t('skin.sheet.type')}>
          {(product && !more ? [type] : PRODUCT_TYPES).map((x) => <Chip key={x} active={type === x} onClick={() => { setType(x); setTypeTouched(true); }} data-testid={`skin-type-${x}`}>{t(`skin.type.${x}`)}</Chip>)}
        </div>
      </div>}
      {!product?.area && type === 'spf' && <SpfField value={sun} onChange={(v) => { setSun(v); setSunTouched(true); }} />}
      {type === 'mask' && single && (
        <div className="field">
          <span className="field__label" id="skin-count-l">{t('skin.mask.packLeft')}</span>
          <Stepper value={count} min={0} max={99} label={`×${count}`} onChange={setCount} minusLabel={t('skin.mask.fewer')} plusLabel={t('skin.mask.more1')} testId="skin-count" />
        </div>
      )}
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="skin-more">{more ? t('skin.sheet.less') : t('skin.sheet.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <div className="field">
            <label htmlFor="skin-brand" className="field__label">{t('skin.sheet.brand')}</label>
            <input id="skin-brand" className="ui-input field__input" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder={t('skin.sheet.brandPh')} data-testid="skin-brand" />
          </div>
          <div className="field">
            <label htmlFor="skin-directions" className="field__label">{t('prod.howToUse')}</label>
            <input id="skin-directions" className="ui-input field__input" value={directions} onChange={(e) => setDirections(e.target.value)} placeholder={t('prod.directionsPh')} maxLength={200} data-testid="skin-directions" />
          </div>
          {type === 'mask' && <SwitchRow label={t('skin.mask.singleUse')} on={single} onToggle={() => setSingleTouched(!single)} testId="skin-single-use" />}
          {type !== 'spf' && <SpfField value={sun} onChange={(v) => { setSun(v); setSunTouched(true); }} />}
          <StorageField value={box} onChange={(b) => { setBox(b); setBoxTouched(true); }} />
          <StartedField value={start} onChange={setStart} today={today} testId="skin-started" />
          <div className="field">
            <span className="field__label" id="skin-pao-l">{t('skin.sheet.pao')}</span>
            <Segmented labelledBy="skin-pao-l" value={paoOf(current) > 0 ? String(paoOf(current)) : ''} onChange={(v) => { const n = Number(v); setPao(paoOf(current) === n ? 0 : n); }} options={PAO_CHOICES.map((m) => ({ value: String(m), label: String(m), testId: `skin-pao-${m}` }))} />
          </div>
          <div className="field">
            <span className="field__label" id="skin-use-l">{t('skin.sheet.use')}</span>
            <Segmented labelledBy="skin-use-l" value={useOf(current)} onChange={(v) => setUse(v)} options={(['am', 'pm', 'both'] as const).map((u) => ({ value: u, label: t(`skin.sheet.${u}`), testId: `skin-use-${u}` }))} />
          </div>
          {!product?.area && !['cleanser', 'moisturiser', 'spf'].includes(type) && <SwitchRow label={t('skin.patch.label')} on={!!patch} onToggle={() => setPatch(patch ? '' : today)} testId="skin-patch" />}
        </div>
      )}
      <div className="sheet__actions">
        {product && <RemoveButton onClick={() => { onClose(); void removeProduct(product); }} data-testid="skin-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!name.trim()} data-testid="skin-save">{t('skin.sheet.save')}</Button>
      </div>
      {scanning && (
        <Suspense fallback={null}>
          <ScanSheet online={online} onClose={() => setScanning(false)} onResult={(r) => {
            setScanning(false); setBarcode(r.code);
            if (r.kind === 'found') pickName(r.food.en);
          }} />
        </Suspense>
      )}
    </form>
  );
}
