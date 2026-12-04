import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, ChevronLeft, ChevronRight, Pencil, Plus, ScanBarcode, Search, Sparkles } from 'lucide-react';
import { Button, Chip, CloseButton, Segmented } from '../../components/ui';
import { HAIR_TYPES } from '../../lib/hair/catalog.ts';
import { INTERDENTAL_SIZES, TEETH_TYPES, guessTeethType, sizeLabel } from '../../lib/teethCatalog.ts';
import { PRODUCT_TYPES } from '../../lib/skin/catalog.ts';
import { loadCatalog, productsOf, searchBrands, searchProducts } from '../../lib/products/catalog.ts';
import type { Catalog, CatalogKind, CatalogProduct } from '../../lib/products/types.ts';
import { useSettings } from '../../store/settings';
import { Sheet } from '../calendar/Sheet.tsx';
import { useAskOnce } from '../setup/profileStore.ts';
import { addToBuy, type AddedProduct } from './actions.ts';
import { draftFromCatalog, fullName, guessTypeFor, type ProductDraft } from './draft.ts';
import { defaultBox, type Box } from '../../lib/products/storage.ts';
import { IngredientPicker } from './IngredientPicker.tsx';
import { StorageField } from './StorageField.tsx';
import { usePhoto } from './usePhoto.ts';
import '../skincare/strings.ts';
import '../haircare/strings.ts';
import '../teeth/strings.ts';
import '../scanner/strings.ts';
import './strings.ts';

const ProductScanSheet = lazy(() => import('./ProductScanSheet.tsx'));
const ProductPhotoScannerSheet = lazy(() => import('../scanner/ProductPhotoScannerSheet.tsx'));
export type Dest = 'shelf' | 'buy';

interface Props {
  kind: CatalogKind; open: boolean; onClose: () => void;
  /** where it lands unless she switches: the list she opened this from */
  defaultTo?: Dest;
  /** the section's own "put on the shelf" (Skin care or Hair care), with its toast; resolves the new product */
  onAddShelf: (d: ProductDraft) => Promise<AddedProduct | null | void>;
  /** only products of this type are offered (e.g. 'shampoo' for a routine step) and an own product starts with it; the destination is the shelf */
  type?: string;
  /** called with the product that was just put on the shelf (a routine step picks it right away) */
  onAdded?: (p: AddedProduct) => void;
  /** open straight on the "Add your own" form (the Suggestions card's link) */
  own?: boolean;
}

/** ONE add-product flow for Skin care and Hair care: brands (popular first) -> products -> one tap. Scan and photo are the quick routes; typing a name always works. */
export default function AddProductSheet(p: Props) {
  const [aiScan, setAiScan] = useState(false);
  return (
    <>
      <Sheet open={p.open && !aiScan} onClose={() => { if (!aiScan) p.onClose(); }} labelledBy="prod-add-title">
        <Flow {...p} onOpenAiScan={() => setAiScan(true)} />
      </Sheet>
      {aiScan && (
        <Suspense fallback={null}>
          <ProductPhotoScannerSheet
            open
            hintDomain={p.kind}
            onClose={() => setAiScan(false)}
            onSaved={(res) => {
              setAiScan(false);
              if (res.added && p.onAdded) p.onAdded(res.added);
              p.onClose();
            }}
          />
        </Suspense>
      )}
    </>
  );
}

function Flow({ kind, onClose, defaultTo = 'shelf', onAddShelf, type, onAdded, own: startOwn, onOpenAiScan }: Props & { onOpenAiScan: () => void }) {
  const { t } = useTranslation();
  const [cat, setCat] = useState<Catalog | null>(null);
  const [q, setQ] = useState('');
  const [brand, setBrand] = useState<string | null>(null);
  const [dest, setDest] = useState<Dest>(onAdded ? 'shelf' : defaultTo);
  const [scanning, setScanning] = useState(false);
  const [asking, setAsking] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [own, setOwn] = useState<OwnForm | null>(startOwn ? { name: '', brand: '', type: type ?? null, ingredients: [] } : null);
  const online = useSettings((s) => s.onlineBarcode);
  const askOnline = useAskOnce('barcodeOnline');
  const secure = typeof window === 'undefined' || window.isSecureContext !== false;

  useEffect(() => { let on = true; void loadCatalog(kind).then((c) => { if (on) setCat(c); }).catch(() => undefined); return () => { on = false; }; }, [kind]);

  const finish = async (d: ProductDraft) => {
    if (dest === 'buy' && !onAdded) await addToBuy(kind, d);
    else { const p = await onAddShelf(d); if (p && onAdded) onAdded(p); }
    onClose();
  };
  const photo = usePhoto(kind, (ingredients) => setOwn((o) => ({ name: o?.name ?? q.trim(), brand: o?.brand ?? '', type: o?.type ?? null, ingredients: [...new Set([...(o?.ingredients ?? []), ...ingredients])], fromPhoto: true })));

  const typed = useMemo(() => (cat && type ? { ...cat, products: cat.products.filter((x) => x.type === type) } : cat), [cat, type]);
  const brands = useMemo(() => (typed ? searchBrands(typed, q).filter((b) => !type || productsOf(typed, b.id).length > 0) : []), [typed, q, type]);
  const found = useMemo(() => (typed && q.trim() ? searchProducts(typed, q, 20) : []), [typed, q]);
  const list = typed && brand ? productsOf(typed, brand) : [];
  const brandName = cat?.brands.find((b) => b.id === brand)?.name;
  const startScan = () => { if (askOnline.pending) setAsking(true); else setScanning(true); };
  const answer = (yes: boolean) => { if (yes) useSettings.getState().setOnlineBarcode(true); void askOnline.answer({}); setAsking(false); setScanning(true); };

  if (asking) {
    return (
      <div className="sheet__body scan-ask" data-testid="prod-scan-ask">
        <p className="ui-card__title">{t('food.scan.askTitle')}</p>
        <p className="ui-muted">{t('food.scan.askText')}</p>
        <Button variant="primary" block onClick={() => answer(true)}>{t('food.scan.askYes')}</Button>
        <Button block onClick={() => answer(false)}>{t('food.scan.askDevice')}</Button>
      </div>
    );
  }

  if (own) {
    return <OwnFormView kind={kind} own={own} setOwn={setOwn} dest={dest} setDest={setDest} lockShelf={!!onAdded} brands={cat?.brands.map((b) => b.name) ?? []} photo={photo} secure={secure}
      onClose={onClose} onBack={() => setOwn(null)} onSave={(d) => void finish(d)} />;
  }

  const row = (x: CatalogProduct, withBrand: boolean) => (
    <li key={`${x.brand}-${x.name}-${x.ean}`} className="rt-shelf__row">
      <button type="button" className="rt-shelf__main" onClick={() => void finish(draftFromCatalog(x))} data-testid="prod-pick">
        <span className="rt-shelf__text">
          <span className="rt-shelf__name">{withBrand ? fullName(x.name, x.brandName) : x.name}</span>
          {kind !== 'teeth' && <span className="rt-shelf__sub">{x.inci.length ? t('prod.hasList', { count: x.inci.length }) : t('prod.noList')}</span>}
        </span>
        <Plus className="nav-icon rt-shelf__go" aria-hidden="true" />
      </button>
    </li>
  );
  const q1 = q.trim();
  /** "Add your own": at the top while nothing is typed, at the very bottom of the results while searching, so a tap on a result's "+" can never land on it as the list changes */
  const ownRow = (
    <li className="rt-shelf__row">
      <button type="button" className="rt-shelf__main" onClick={() => setOwn({ name: q1, brand: '', type: type ?? null, ingredients: [] })} data-testid="prod-own">
        <span className="rt-shelf__text"><span className="rt-shelf__name">{q1 ? t('prod.ownFor', { name: q1 }) : t('prod.ownRow')}</span></span>
        <Pencil className="nav-icon rt-shelf__go" aria-hidden="true" />
      </button>
    </li>
  );
  return (
    <div className="sheet__body" data-testid="prod-add">
      <div className="sheet__head">
        {brand ? <Button size="sm" onClick={() => setBrand(null)} data-testid="prod-back"><ChevronLeft className="nav-icon" aria-hidden="true" />{t('prod.back')}</Button> : <h2 id="prod-add-title" className="ui-card__title">{t('prod.addTitle')}</h2>}
        <CloseButton onClick={onClose} />
      </div>
      {brand && <h2 id="prod-add-title" className="ui-card__title" data-testid="prod-brand-title">{brandName}</h2>}
      {!brand && (
        <>
          <div className="prod-search">
            <Search className="nav-icon" aria-hidden="true" />
            <input className="ui-input prod-search__input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('prod.search')} aria-label={t('prod.search')} autoComplete="off" data-testid="prod-search" />
          </div>
          <div className="prod-quick">
            <Button onClick={startScan} disabled={!secure} data-testid="prod-scan-btn"><ScanBarcode className="nav-icon" aria-hidden="true" />{t('prod.scan')}</Button>
            {kind !== 'teeth' && (
            <Button onClick={photo.open} disabled={!secure || photo.state === 'reading'} data-testid="prod-photo-btn"><Camera className="nav-icon" aria-hidden="true" />{t('prod.photo')}</Button>
            )}
            <input ref={photo.input} type="file" accept="image/*" capture="environment" hidden data-testid="prod-photo-input" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void photo.pick(f); }} />
          </div>
          <Button block onClick={onOpenAiScan} data-testid="prod-ai-photo-btn"><Sparkles className="nav-icon" aria-hidden="true" />{t('scanner.btn')}</Button>
          {!secure && <p className="ui-muted prod-note">{t('prod.cameraNeedsHttps')}</p>}
          {photo.state !== 'idle' && <p className={photo.state === 'reading' ? 'ui-muted prod-note' : 'scan__bad'} role="status" data-testid="prod-photo-state">{photo.state === 'reading' ? t('prod.reading') : photo.state === 'fail-load' ? t('prod.loadFail') : photo.state === 'empty' ? t('prod.empty') : t('prod.readFail')}</p>}
          {msg && <p className="ui-muted prod-note" role="status">{msg}</p>}
        </>
      )}
      {!onAdded && <DestPick dest={dest} setDest={setDest} />}
      {brand ? (
        <ul className="rt-shelf__list" data-testid="prod-products">{list.map((x) => row(x, false))}</ul>
      ) : (
        <ul className="rt-shelf__list" data-testid={q1 ? 'prod-results' : 'prod-brands'} onMouseDown={(e) => { if (document.activeElement?.tagName === 'INPUT') e.preventDefault(); }}>
          {!q1 && ownRow}
          {!q1 && <li className="prod-eyebrow">{t('prod.popular')}</li>}
          {brands.map((b) => (
            <li key={b.id} className="rt-shelf__row">
              <button type="button" className="rt-shelf__main" onClick={() => { setBrand(b.id); setQ(''); }} data-testid="prod-brand">
                <span className="rt-shelf__text">
                  <span className="rt-shelf__name">{b.name}</span>
                  <span className="rt-shelf__sub">{t('prod.products', { count: productsOf(typed!, b.id).length })}</span>
                </span>
                <ChevronRight className="nav-icon rt-shelf__go" aria-hidden="true" />
              </button>
            </li>
          ))}
          {q1 && found.map((x) => row(x, true))}
          {q1 && ownRow}
        </ul>
      )}
      {scanning && (
        <Suspense fallback={null}>
          <ProductScanSheet kind={kind} online={online} onClose={() => setScanning(false)} onResult={(r) => {
            setScanning(false);
            if (r.kind === 'found') { const d = draftFromCatalog(r.product); if (!d.info.barcode) d.info.barcode = r.code; void finish(d); return; }
            setMsg(r.reason === 'offline' ? t('prod.offline') : t('prod.notFound'));
          }} />
        </Suspense>
      )}
    </div>
  );
}

function DestPick({ dest, setDest }: { dest: Dest; setDest: (d: Dest) => void }) {
  const { t } = useTranslation();
  return <Segmented label={t('prod.to')} value={dest} onChange={setDest} testId="prod-dest" options={[{ value: 'shelf', label: t('prod.shelf'), testId: 'prod-dest-shelf' }, { value: 'buy', label: t('prod.buy'), testId: 'prod-dest-buy' }]} />;
}

interface OwnForm { size?: string; name: string; brand: string; type: string | null; ingredients: string[]; fromPhoto?: boolean; /** the box she picked (absent = the default: the fridge only where a source says so) */ box?: Box }

/** "Add your own": name, optional brand and type, ingredients one tap at a time or from a photo. Nothing is required but the name. */
function OwnFormView({ kind, own, setOwn, dest, setDest, lockShelf, brands, photo, secure, onClose, onBack, onSave }: {
  kind: CatalogKind; own: OwnForm; setOwn: (o: OwnForm) => void; dest: Dest; setDest: (d: Dest) => void; lockShelf: boolean; brands: string[];
  photo: ReturnType<typeof usePhoto>; secure: boolean; onClose: () => void; onBack: () => void; onSave: (d: ProductDraft) => void;
}) {
  const { t, i18n } = useTranslation();
  const types: readonly string[] = kind === 'skin' ? PRODUCT_TYPES : kind === 'teeth' ? TEETH_TYPES : HAIR_TYPES;
  const listId = 'prod-brand-list';
  const box = own.box ?? defaultBox(own.name, own.brand);
  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const name = own.name.trim();
    if (!name) return;
    const type = own.type ?? guessTypeFor(kind, name);
    onSave({ name, type, info: { brand: own.brand.trim() || undefined, size: kind === 'teeth' && type === 'interdental' ? own.size?.trim() || undefined : undefined, type, storage: box === 'fridge' ? 'fridge' : undefined, ingredients: own.ingredients.length ? own.ingredients : undefined, ingredientsUrl: own.ingredients.length ? '' : undefined } });
  };
  return (
    <form className="sheet__body prod-own" onSubmit={save} data-testid="prod-own-form">
      <div className="sheet__head">
        <Button size="sm" onClick={onBack} data-testid="prod-own-back"><ChevronLeft className="nav-icon" aria-hidden="true" />{t('prod.back')}</Button>
        <CloseButton onClick={onClose} />
      </div>
      <h2 id="prod-add-title" className="ui-card__title">{t('prod.ownTitle')}</h2>
      <div className="field">
        <label htmlFor="prod-name" className="field__label">{t('prod.namePh')}</label>
        <input id="prod-name" className="ui-input field__input" value={own.name} onChange={(e) => setOwn({ ...own, name: e.target.value })} placeholder={t('prod.namePh')} autoFocus data-testid="prod-name" />
      </div>
      <div className="field">
        <label htmlFor="prod-brand" className="field__label">{t('prod.brandOpt')}</label>
        <input id="prod-brand" className="ui-input field__input" list={listId} value={own.brand} onChange={(e) => setOwn({ ...own, brand: e.target.value })} autoComplete="off" data-testid="prod-own-brand" />
        <datalist id={listId}>{brands.map((b) => <option key={b} value={b} />)}</datalist>
      </div>
      <div className="field">
        <span className="field__label">{t('prod.typeOpt')}</span>
        <div className="ui-chips" role="group" aria-label={t('prod.typeOpt')}>
          {types.map((x) => <Chip key={x} active={(own.type ?? (own.name.trim() ? guessTypeFor(kind, own.name) : null)) === x} onClick={() => setOwn({ ...own, type: own.type === x ? null : x })} data-testid={`prod-own-type-${x}`}>{t(`${kind}.type.${x}`)}</Chip>)}
        </div>
      </div>
      {kind === 'teeth' && (own.type ?? guessTeethType(own.name)) === 'interdental' && (
        <div className="field">
          <span className="field__label">{t('teeth.prod.size')}</span>
          <div className="ui-chips" role="group" aria-label={t('teeth.prod.size')}>
            {INTERDENTAL_SIZES.map((z) => <Chip key={z} active={own.size === z} onClick={() => setOwn({ ...own, size: own.size === z ? '' : z })} data-testid={`prod-own-size-${z}`}>{sizeLabel(z, i18n.language)}</Chip>)}
          </div>
        </div>
      )}
      {kind !== 'teeth' && (
      <div className="field">
        <span className="field__label">{own.ingredients.length ? t('prod.ingredientsN', { count: own.ingredients.length }) : t('prod.ingredients')}</span>
        <IngredientPicker kind={kind} value={own.ingredients} onChange={(v) => setOwn({ ...own, ingredients: v })} />
        <Button onClick={photo.open} disabled={!secure || photo.state === 'reading'} data-testid="prod-own-photo"><Camera className="nav-icon" aria-hidden="true" />{t('prod.photo')}</Button>
        {!secure && <p className="ui-muted prod-note">{t('prod.cameraNeedsHttps')}</p>}
        {photo.state !== 'idle' && <p className={photo.state === 'reading' ? 'ui-muted prod-note' : 'scan__bad'} role="status">{photo.state === 'reading' ? t('prod.reading') : photo.state === 'fail-load' ? t('prod.loadFail') : photo.state === 'empty' ? t('prod.empty') : t('prod.readFail')}</p>}
        <input ref={photo.input} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void photo.pick(f); }} />
      </div>
      )}
      {kind !== 'teeth' && <StorageField value={box} onChange={(b) => setOwn({ ...own, box: b })} />}
      {!lockShelf && <DestPick dest={dest} setDest={setDest} />}
      <div className="sheet__actions"><Button type="submit" variant="primary" className="sheet__save" disabled={!own.name.trim()} data-testid="prod-save">{t('prod.save')}</Button></div>
    </form>
  );
}
