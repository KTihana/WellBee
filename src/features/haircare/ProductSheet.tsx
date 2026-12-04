import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScanBarcode } from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure, Segmented, StartedField, RemoveButton } from '../../components/ui';
import { splitStart, startWhenOf, type StartWhen } from '../../lib/approxDate.ts';
import type { HairProduct, HairProductType } from '../../lib/db/hair-entities.ts';
import { guessHairType, HAIR_TYPES, PAO_CHOICES, paoOf } from '../../lib/hair/catalog.ts';
import { useSettings } from '../../store/settings';
import { boxOf, defaultBox, type Box } from '../../lib/products/storage.ts';
import { StorageField } from '../products/StorageField.tsx';
import { Sheet } from '../calendar/Sheet.tsx';
import { useAskOnce } from '../setup/profileStore.ts';
import { addProduct, removeProduct, saveProduct } from './actions.ts';
import { stateTag } from './labels.ts';
import './strings.ts';

const ScanSheet = lazy(() => import('../nutrition/ScanSheet.tsx'));

interface Props { open: boolean; product: HairProduct | null; today: string; onClose: () => void }

/** Add or edit a product: the name first (the type is guessed, one tap to change it), scan fills the name, the opened date is behind More. */
export default function ProductSheet({ open, product, today, onClose }: Props) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="hair-sheet-title">
      <Form key={product?.id ?? 'new'} product={product} today={today} onClose={onClose} />
    </Sheet>
  );
}

function Form({ product, today, onClose }: Omit<Props, 'open'>) {
  const { t } = useTranslation();
  const [name, setName] = useState(product?.name ?? '');
  const [type, setType] = useState<HairProductType>(product?.type ?? 'shampoo');
  const [typeTouched, setTypeTouched] = useState(!!product);
  const [barcode, setBarcode] = useState(product?.barcode);
  const [more, setMore] = useState(false);
  const [box, setBox] = useState<Box>(product ? boxOf(product.info) : 'shelf');
  const [boxTouched, setBoxTouched] = useState(!!product);
  const [start, setStart] = useState<StartWhen | undefined>(startWhenOf(product?.openedOn, product?.startWhen));
  const [brand, setBrand] = useState(product?.info?.brand ?? '');
  const [directions, setDirections] = useState(product?.info?.directions ?? '');
  const [pao, setPao] = useState<number | null>(product?.paoMonths ?? null);
  const [scanning, setScanning] = useState(false);
  const [asking, setAsking] = useState(false);
  const online = useSettings((s) => s.onlineBarcode);
  const askOnline = useAskOnce('barcodeOnline');

  const tag = stateTag({ type, name, info: product?.info ?? (directions.trim() ? { directions } : undefined) }, t);
  const pickName = (v: string) => { setName(v); if (!boxTouched) setBox(defaultBox(v, product?.info?.brand)); if (!typeTouched) setType(guessHairType(v)); };
  const startScan = () => { if (askOnline.pending) setAsking(true); else setScanning(true); };
  const answer = (yes: boolean) => { if (yes) useSettings.getState().setOnlineBarcode(true); void askOnline.answer({}); setAsking(false); setScanning(true); };

  /** the product's info with the box she chose (nothing stored for a plain shelf product that had no info) */
  const info = () => (product?.info || box === 'fridge' || brand.trim() || directions.trim() ? { ...product?.info, storage: box, brand: brand.trim() || undefined, directions: directions.trim() || undefined } : undefined);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    const data = { name: n, type, barcode, openedOn: splitStart(start).date, startWhen: splitStart(start).startWhen, paoMonths: pao ?? undefined, info: info() };
    if (product) { if (await saveProduct(product, data)) onClose(); } else { await addProduct(data); onClose(); }
  };

  if (asking) {
    return (
      <div className="sheet__body scan-ask" data-testid="hair-scan-ask">
        <p className="ui-card__title">{t('food.scan.askTitle')}</p>
        <p className="ui-muted">{t('food.scan.askText')}</p>
        <Button variant="primary" block onClick={() => answer(true)} data-testid="hair-ask-yes">{t('food.scan.askYes')}</Button>
        <Button block onClick={() => answer(false)} data-testid="hair-ask-device">{t('food.scan.askDevice')}</Button>
      </div>
    );
  }

  return (
    <form className="sheet__body" onSubmit={save}>
      <div className="sheet__head">
        <h2 id="hair-sheet-title" className="ui-card__title">{product ? t('hair.sheet.edit') : t('hair.sheet.new')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <label htmlFor="hair-name" className="field__label">{t('hair.sheet.name')}</label>
        <div className="hair-name">
          <input id="hair-name" className="ui-input field__input" value={name} onChange={(e) => pickName(e.target.value)} placeholder={t('hair.sheet.namePh')} autoFocus={!product} data-testid="hair-name" />
          <Button onClick={startScan} data-testid="hair-scan"><ScanBarcode className="nav-icon" aria-hidden="true" />{t('hair.sheet.scan')}</Button>
        </div>
      </div>
      <div className="field">
        <span className="field__label">{t('hair.sheet.type')}</span>
        <div className="ui-chips" role="group" aria-label={t('hair.sheet.type')}>
          {HAIR_TYPES.map((x) => <Chip key={x} active={type === x} onClick={() => { setType(x); setTypeTouched(true); }} data-testid={`hair-type-${x}`}>{t(`hair.type.${x}`)}</Chip>)}
        </div>
      </div>
      {tag && <p className="ui-muted" data-testid="hair-state-tag">{t('hair.sheet.goesOn', { state: tag })}</p>}
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="hair-more">{more ? t('hair.sheet.less') : t('hair.sheet.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <div className="field">
            <label htmlFor="hair-brand" className="field__label">{t('hair.sheet.brand')}</label>
            <input id="hair-brand" className="ui-input field__input" value={brand} onChange={(e) => setBrand(e.target.value)} data-testid="hair-brand" />
          </div>
          <div className="field">
            <label htmlFor="hair-directions" className="field__label">{t('hair.sheet.directions')}</label>
            <input id="hair-directions" className="ui-input field__input" value={directions} onChange={(e) => setDirections(e.target.value)} placeholder={t('hair.sheet.directionsPh')} maxLength={160} data-testid="hair-directions" />
          </div>
          <StorageField value={box} onChange={(b) => { setBox(b); setBoxTouched(true); }} />
          <StartedField value={start} onChange={setStart} today={today} testId="hair-started" />
          <div className="field">
            <span className="field__label" id="hair-pao-l">{t('hair.sheet.pao')}</span>
            {(() => { const curPao = pao !== null ? pao : paoOf({ type, paoMonths: undefined }); return <Segmented labelledBy="hair-pao-l" value={curPao > 0 ? String(curPao) : ''} onChange={(v) => { const n = Number(v); setPao(curPao === n ? 0 : n); }} options={PAO_CHOICES.map((m) => ({ value: String(m), label: String(m), testId: `hair-pao-${m}` }))} />; })()}
          </div>
        </div>
      )}
      <div className="sheet__actions">
        {product && <RemoveButton onClick={() => { onClose(); void removeProduct(product); }} data-testid="hair-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!name.trim()} data-testid="hair-save">{t('hair.sheet.save')}</Button>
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
