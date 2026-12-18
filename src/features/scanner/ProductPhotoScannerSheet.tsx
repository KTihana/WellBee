import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ImagePlus,
  KeyRound,
  Plus,
  ShoppingBag,
  Sparkles,
  TriangleAlert,
  X,
} from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure, Segmented } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import type { DateKey, MealSlot } from '../../lib/db/entities.ts';
import { INTERDENTAL_SIZES, sizeLabel } from '../../lib/teethCatalog.ts';
import { TEA_FORMS, TEA_TYPES } from '../../lib/teas/catalog.ts';
import '../teas/strings.ts';
import {
  compressPhotoToBase64,
  FOOD_PLACES,
  getStoredGeminiKey,
  HAIR_TYPES_LIST,
  MissingAiKeyError,
  SCAN_DOMAINS,
  setStoredGeminiKey,
  SKIN_TYPES,
  SUPP_SLOTS,
  TEETH_TYPES_LIST,
  type EncodedPhoto,
  type ScanDomain,
  type ScannedProduct,
} from '../../lib/ai/productScanner.ts';
import {
  runVisionScan,
  type ScanMode,
  type VisionScanResult,
} from '../../lib/ai/visionSuite.ts';
import { runLiveBuyCheck, type BuyCheckResult } from '../../lib/ai/buyCheck.ts';
import { saveScannedProduct } from '../../lib/ai/saveScannedProduct.ts';
import { saveProductToShoppingList } from '../../lib/ai/saveVisionResult.ts';
import { normalizeBarcode } from '../../lib/barcode/validate.ts';
import type { AddedProduct } from '../products/actions.ts';
import { MealReview } from './MealReview.tsx';
import { HaulReview, LabReview } from './HaulLabReview.tsx';
import '../skincare/strings.ts';
import '../haircare/strings.ts';
import '../teeth/strings.ts';
import '../supplements/strings.ts';
import '../inventory/strings.ts';
import '../nutrition/strings.ts';
import '../nutrition/diaryStrings.ts';
import './strings.ts';
import './scanner.css';

interface PhotoItem {
  previewUrl: string;
  encoded: EncodedPhoto;
  detectedBarcode?: string | null;
}

const MODES: readonly ScanMode[] = ['auto', 'product', 'haul', 'meal', 'lab'];

export interface ProductPhotoScannerProps {
  open: boolean;
  onClose: () => void;
  /** Default mode: 'auto' (Today / Coach), 'product' (shelves), 'haul', 'meal' (Diary), or 'lab' (Labs). */
  initialMode?: ScanMode;
  /** Optional hint for which section opened the scanner (e.g. 'skin', 'hair', 'supplement', 'teeth', 'food'). */
  hintDomain?: ScanDomain;
  /** Optional meal slot & date when launched from Nutrition Diary. */
  mealSlot?: MealSlot;
  date?: DateKey;
  /** Called after saving successfully. */
  onSaved?: (res: { domain?: ScanDomain; added?: AddedProduct }) => void;
}

const numOrNull = (v: string): number | null => {
  const s = v.trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export default function ProductPhotoScannerSheet(props: ProductPhotoScannerProps) {
  return (
    <Sheet open={props.open} onClose={props.onClose} labelledBy="pscan-title">
      {props.open && <ScannerBody {...props} />}
    </Sheet>
  );
}

function ScannerBody({ onClose, initialMode, hintDomain, mealSlot, date, onSaved }: ProductPhotoScannerProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';

  const [mode, setMode] = useState<ScanMode>(initialMode ?? (hintDomain ? 'product' : 'auto'));
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [mealHint, setMealHint] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [vision, setVision] = useState<VisionScanResult | null>(null);
  const [buyCheck, setBuyCheck] = useState<BuyCheckResult | null>(null);
  const [inciOpen, setInciOpen] = useState(false);
  const [needsKey, setNeedsKey] = useState(false);
  const [keyDraft, setKeyDraft] = useState(() => getStoredGeminiKey());
  const [hasServerKey, setHasServerKey] = useState<boolean | null>(null);

  const camRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { hasServerKey?: boolean } | null) => setHasServerKey(Boolean(d?.hasServerKey)))
      .catch(() => setHasServerKey(false));
  }, []);

  useEffect(() => {
    return () => {
      photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [photos]);

  // Run live store-aisle "Should I buy this?" check automatically whenever a single product is reviewed
  useEffect(() => {
    if (vision?.kind !== 'product') {
      setBuyCheck(null);
      return;
    }
    let active = true;
    void runLiveBuyCheck(vision.product, lang).then((res) => {
      if (active) setBuyCheck(res);
    });
    return () => { active = false; };
  }, [vision, lang]);

  const addFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setErr(null);
    const room = Math.max(0, 2 - photos.length);
    const picked = Array.from(files).slice(0, room);
    const next: PhotoItem[] = [];
    const decPromise = import('../../lib/barcode/decoder.ts').catch(() => null);
    for (const f of picked) {
      try {
        const [encoded, dec] = await Promise.all([compressPhotoToBase64(f), decPromise]);
        const detectedBarcode = dec ? await dec.decodeBarcodeFromFile(f).catch(() => null) : null;
        next.push({ previewUrl: URL.createObjectURL(f), encoded, detectedBarcode });
      } catch {
        setErr(t('scanner.errGeneric'));
      }
    }
    if (next.length) setPhotos((cur) => [...cur, ...next].slice(0, 2));
  };

  const removeAt = (idx: number) => {
    setPhotos((cur) => {
      const copy = [...cur];
      const [removed] = copy.splice(idx, 1);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return copy;
    });
  };

  const runScan = async (overrideKey?: string) => {
    if (!photos.length || busy) return;
    const effectiveKey = (overrideKey ?? getStoredGeminiKey()).trim();
    if (!effectiveKey && hasServerKey === false) {
      setNeedsKey(true);
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      const scanned = await runVisionScan(
        photos.map((p) => p.encoded),
        { mode, hintDomain, lang, hint: mealHint, apiKey: effectiveKey || undefined, today: date },
      );
      const opticalBarcode = photos.find((p) => p.detectedBarcode)?.detectedBarcode ?? '';
      if (scanned.kind === 'product') {
        scanned.product = {
          ...scanned.product,
          ...(hintDomain ? { domain: hintDomain } : {}),
          ...(opticalBarcode ? { barcode: opticalBarcode } : {}),
        };
      } else if (scanned.kind === 'meal' && opticalBarcode) {
        scanned.meal = { ...scanned.meal, barcode: opticalBarcode };
      }
      setVision(scanned);
      setNeedsKey(false);
    } catch (e) {
      if (e instanceof MissingAiKeyError) {
        setNeedsKey(true);
      } else {
        setErr(e instanceof Error ? e.message : t('scanner.errGeneric'));
      }
    } finally {
      setBusy(false);
    }
  };

  const saveKey = () => {
    const clean = keyDraft.trim();
    if (!clean) return;
    setStoredGeminiKey(clean);
    setNeedsKey(false);
    if (photos.length) void runScan(clean);
  };

  if (vision?.kind === 'meal') {
    return (
      <MealReview
        meal={vision.meal}
        defaultSlot={mealSlot}
        date={date}
        onChange={(meal) => setVision({ kind: 'meal', meal })}
        onBack={() => setVision(null)}
        onClose={onClose}
        onSaved={() => onSaved?.({})}
      />
    );
  }

  if (vision?.kind === 'haul') {
    return (
      <HaulReview
        haul={vision.haul}
        onChange={(haul) => setVision({ kind: 'haul', haul })}
        onBack={() => setVision(null)}
        onClose={onClose}
        onSaved={() => onSaved?.({})}
      />
    );
  }

  if (vision?.kind === 'lab') {
    return (
      <LabReview
        lab={vision.lab}
        onChange={(lab) => setVision({ kind: 'lab', lab })}
        onBack={() => setVision(null)}
        onClose={onClose}
        onSaved={() => onSaved?.({})}
      />
    );
  }

  if (vision?.kind === 'product') {
    const result = vision.product;
    const patch = (p: Partial<ScannedProduct>) => setVision({ kind: 'product', product: { ...result, ...p } });
    const destLabel = t(`scanner.domain.${result.domain}`);

    const handleSave = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!result.name.trim() || saving) return;
      setSaving(true);
      setErr(null);
      try {
        const res = await saveScannedProduct(result);
        if (res.ok) {
          onSaved?.({ domain: result.domain, added: res.added });
          onClose();
        }
      } catch (ex) {
        setErr(ex instanceof Error ? ex.message : t('log.error'));
      } finally {
        setSaving(false);
      }
    };

    const handleAddToList = async () => {
      if (!result.name.trim() || saving) return;
      setSaving(true);
      try {
        const ok = await saveProductToShoppingList(result);
        if (ok) {
          onSaved?.({ domain: result.domain });
          onClose();
        }
      } finally {
        setSaving(false);
      }
    };

    return (
      <form className="sheet__body pscan" onSubmit={(e) => void handleSave(e)} data-testid="pscan-review">
        <div className="sheet__head">
          <Button type="button" size="sm" onClick={() => setVision(null)} data-testid="pscan-back">
            <ChevronLeft className="nav-icon" aria-hidden="true" />
            {t('scanner.retake')}
          </Button>
          <CloseButton onClick={onClose} />
        </div>
        <h2 id="pscan-title" className="ui-card__title">{t('scanner.title')}</h2>

        {buyCheck && (
          <div className="pscan__buycheck" data-testid="pscan-buycheck" data-verdict={buyCheck.verdict}>
            <div className="pscan__buycheck-head">
              {buyCheck.verdict === 'good'
                ? <CheckCircle2 className="nav-icon" aria-hidden="true" />
                : <TriangleAlert className="nav-icon" aria-hidden="true" />}
              <span>{t(`scanner.buyCheck.${buyCheck.verdict}`)}</span>
            </div>
            <ul className="pscan__buycheck-list">
              {buyCheck.reasons.map((r, i) => <li key={i}>{r}</li>)}
            </ul>
          </div>
        )}

        <div className="field">
          <span className="field__label">{t('scanner.saveTo')}</span>
          <div className="ui-chips" role="group" aria-label={t('scanner.saveTo')}>
            {SCAN_DOMAINS.map((d) => (
              <Chip key={d} active={result.domain === d} onClick={() => patch({ domain: d })} data-testid={`pscan-dom-${d}`}>
                {t(`scanner.domain.${d}`)}
              </Chip>
            ))}
          </div>
        </div>

        {result.isExpired && (
          <div className="pscan__warn" role="alert" data-testid="pscan-expired-warn">
            <TriangleAlert className="nav-icon" aria-hidden="true" />
            <span>{result.expiryDate ? t('scanner.expiredWarn', { date: result.expiryDate }) : t('scanner.expiredWarnNoDate')}</span>
          </div>
        )}

        <div className="pscan__grid2">
          <div className="field">
            <label htmlFor="pscan-name" className="field__label">{t('scanner.name')}</label>
            <input id="pscan-name" className="ui-input field__input" value={result.name} onChange={(e) => patch({ name: e.target.value })} data-testid="pscan-name" />
          </div>
          <div className="field">
            <label htmlFor="pscan-brand" className="field__label">{t('scanner.brand')}</label>
            <input id="pscan-brand" className="ui-input field__input" value={result.brand} onChange={(e) => patch({ brand: e.target.value })} data-testid="pscan-brand" />
          </div>
        </div>

        {result.domain === 'skin' && (
          <>
            <div className="field">
              <span className="field__label">{t('scanner.type')}</span>
              <div className="ui-chips">
                {SKIN_TYPES.map((st) => (
                  <Chip key={st} active={result.skinType === st} onClick={() => patch({ skinType: st })}>
                    {t(`skin.type.${st}`)}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="pscan__grid2">
              <div className="field">
                <label htmlFor="pscan-pao" className="field__label">{t('scanner.pao')}</label>
                <input id="pscan-pao" className="ui-input field__input" type="number" inputMode="numeric" min={1} max={60} value={result.paoMonths ?? ''} onChange={(e) => patch({ paoMonths: numOrNull(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="pscan-spf" className="field__label">{t('scanner.spf')}</label>
                <input id="pscan-spf" className="ui-input field__input" type="number" inputMode="numeric" min={2} max={100} value={result.spf ?? ''} onChange={(e) => patch({ spf: numOrNull(e.target.value) })} />
              </div>
            </div>
            <Segmented
              label={t('scanner.storage')}
              value={result.storage}
              onChange={(v) => patch({ storage: v })}
              options={[
                { value: 'shelf', label: t('scanner.shelf') },
                { value: 'fridge', label: t('scanner.fridge') },
              ]}
            />
          </>
        )}

        {result.domain === 'hair' && (
          <>
            <div className="field">
              <span className="field__label">{t('scanner.type')}</span>
              <div className="ui-chips">
                {HAIR_TYPES_LIST.map((ht) => (
                  <Chip key={ht} active={result.hairType === ht} onClick={() => patch({ hairType: ht })}>
                    {t(`hair.type.${ht}`)}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="pscan__grid2">
              <div className="field">
                <label htmlFor="pscan-hpao" className="field__label">{t('scanner.pao')}</label>
                <input id="pscan-hpao" className="ui-input field__input" type="number" inputMode="numeric" min={1} max={60} value={result.paoMonths ?? ''} onChange={(e) => patch({ paoMonths: numOrNull(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="pscan-hdir" className="field__label">{t('scanner.directions')}</label>
                <input id="pscan-hdir" className="ui-input field__input" value={result.directions} onChange={(e) => patch({ directions: e.target.value })} />
              </div>
            </div>
          </>
        )}

        {result.domain === 'supplement' && (
          <>
            <div className="pscan__grid2">
              <div className="field">
                <label htmlFor="pscan-dose" className="field__label">{t('scanner.dose')}</label>
                <input id="pscan-dose" className="ui-input field__input" type="number" inputMode="decimal" step="any" value={result.dose ?? ''} onChange={(e) => patch({ dose: numOrNull(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="pscan-dunit" className="field__label">{t('scanner.doseUnit')}</label>
                <input id="pscan-dunit" className="ui-input field__input" value={result.doseUnit} onChange={(e) => patch({ doseUnit: e.target.value })} />
              </div>
            </div>
            <Segmented
              label={t('scanner.slot')}
              value={result.slot}
              onChange={(v) => patch({ slot: v })}
              options={SUPP_SLOTS.map((s) => ({ value: s, label: t(`supp.${s}`) }))}
            />
            <div className="pscan__grid2">
              <div className="field">
                <label htmlFor="pscan-pack" className="field__label">{t('scanner.packSize')}</label>
                <input id="pscan-pack" className="ui-input field__input" type="number" inputMode="numeric" min={1} value={result.packSize ?? ''} onChange={(e) => patch({ packSize: numOrNull(e.target.value) })} />
              </div>
              <div className="field">
                <label htmlFor="pscan-form" className="field__label">{t('scanner.form')}</label>
                <input id="pscan-form" className="ui-input field__input" value={result.form} onChange={(e) => patch({ form: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <span className="field__label">{t('supp.actives')}</span>
              {result.actives.map((a, i) => (
                <div key={i} className="supp-act">
                  <input className="ui-input field__input supp-act__name" value={a.name} onChange={(e) => patch({ actives: result.actives.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} placeholder={t('supp.activeName')} aria-label={t('supp.activeName')} autoComplete="off" />
                  <input className="ui-input field__input supp-act__amt" type="number" inputMode="decimal" step="any" value={a.amount || ''} onChange={(e) => patch({ actives: result.actives.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value) || 0 } : x)) })} placeholder={t('supp.activeAmount')} aria-label={t('supp.activeAmount')} />
                  <input className="ui-input field__input supp-act__unit" value={a.unit} onChange={(e) => patch({ actives: result.actives.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)) })} placeholder="mg" aria-label={t('supp.activeUnit')} autoComplete="off" />
                  <button type="button" className="icon-btn" onClick={() => patch({ actives: result.actives.filter((_, j) => j !== i) })} aria-label={t('supp.removeActive', { name: a.name || t('supp.activeName') })}><X className="nav-icon" aria-hidden="true" /></button>
                </div>
              ))}
              <Button onClick={() => patch({ actives: [...result.actives, { name: '', amount: 0, unit: 'mg' }] })}><Plus className="nav-icon" aria-hidden="true" />{t('supp.addActive')}</Button>
            </div>
            <div className="field">
              <span className="field__label">{t('scanner.macrosTitle')}</span>
              <div className="pscan__grid4">
                <label className="pscan__macro">
                  <span className="pscan__macro-lbl">{t('scanner.kcal')}</span>
                  <input className="ui-input" type="number" inputMode="decimal" placeholder="0" value={result.kcalPer100 ?? ''} onChange={(e) => patch({ kcalPer100: numOrNull(e.target.value) })} />
                </label>
                <label className="pscan__macro">
                  <span className="pscan__macro-lbl">{t('scanner.protein')}</span>
                  <input className="ui-input" type="number" inputMode="decimal" placeholder="0" value={result.proteinPer100 ?? ''} onChange={(e) => patch({ proteinPer100: numOrNull(e.target.value) })} />
                </label>
                <label className="pscan__macro">
                  <span className="pscan__macro-lbl">{t('scanner.carbs')}</span>
                  <input className="ui-input" type="number" inputMode="decimal" placeholder="0" value={result.carbsPer100 ?? ''} onChange={(e) => patch({ carbsPer100: numOrNull(e.target.value) })} />
                </label>
                <label className="pscan__macro">
                  <span className="pscan__macro-lbl">{t('scanner.fat')}</span>
                  <input className="ui-input" type="number" inputMode="decimal" placeholder="0" value={result.fatPer100 ?? ''} onChange={(e) => patch({ fatPer100: numOrNull(e.target.value) })} />
                </label>
              </div>
            </div>
          </>
        )}

        {result.domain === 'teeth' && (
          <>
            <div className="field">
              <span className="field__label">{t('scanner.type')}</span>
              <div className="ui-chips">
                {TEETH_TYPES_LIST.map((tt) => (
                  <Chip key={tt} active={result.teethType === tt} onClick={() => patch({ teethType: tt })}>
                    {t(`teeth.type.${tt}`)}
                  </Chip>
                ))}
              </div>
            </div>
            {result.teethType === 'interdental' && (
              <div className="field">
                <span className="field__label">{t('scanner.size')}</span>
                <div className="ui-chips">
                  {INTERDENTAL_SIZES.map((z) => (
                    <Chip key={z} active={result.size === z} onClick={() => patch({ size: result.size === z ? '' : z })}>
                      {sizeLabel(z, i18n.language)}
                    </Chip>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {result.domain === 'food' && (
          <>
            <div className="pscan__grid2">
              <div className="field">
                <label htmlFor="pscan-qty" className="field__label">{t('scanner.qty')}</label>
                <input id="pscan-qty" className="ui-input field__input" type="number" inputMode="decimal" step="any" value={result.quantity ?? ''} onChange={(e) => patch({ quantity: numOrNull(e.target.value) })} />
              </div>
              <div className="field">
                <span className="field__label">{t('scanner.unit')}</span>
                <Segmented
                  label={t('scanner.unit')}
                  value={result.unit}
                  onChange={(v) => patch({ unit: v })}
                  options={[
                    { value: 'pcs', label: 'pcs' },
                    { value: 'g', label: 'g' },
                    { value: 'ml', label: 'ml' },
                  ]}
                />
              </div>
            </div>
            <Segmented
              label={t('scanner.place')}
              value={result.location}
              onChange={(v) => patch({ location: v })}
              options={FOOD_PLACES.map((pl) => ({ value: pl, label: t(`inv.${pl}`) }))}
            />
            <div className="field">
              <span className="field__label">{t('supp.actives')}</span>
              {result.actives.map((a, i) => (
                <div key={i} className="supp-act">
                  <input className="ui-input field__input supp-act__name" value={a.name} onChange={(e) => patch({ actives: result.actives.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} placeholder={t('supp.activeName')} aria-label={t('supp.activeName')} autoComplete="off" />
                  <input className="ui-input field__input supp-act__amt" type="number" inputMode="decimal" step="any" value={a.amount || ''} onChange={(e) => patch({ actives: result.actives.map((x, j) => (j === i ? { ...x, amount: Number(e.target.value) || 0 } : x)) })} placeholder={t('supp.activeAmount')} aria-label={t('supp.activeAmount')} />
                  <input className="ui-input field__input supp-act__unit" value={a.unit} onChange={(e) => patch({ actives: result.actives.map((x, j) => (j === i ? { ...x, unit: e.target.value } : x)) })} placeholder="mg" aria-label={t('supp.activeUnit')} autoComplete="off" />
                  <button type="button" className="icon-btn" onClick={() => patch({ actives: result.actives.filter((_, j) => j !== i) })} aria-label={t('supp.removeActive', { name: a.name || t('supp.activeName') })}><X className="nav-icon" aria-hidden="true" /></button>
                </div>
              ))}
              <Button onClick={() => patch({ actives: [...result.actives, { name: '', amount: 0, unit: 'mg' }] })}><Plus className="nav-icon" aria-hidden="true" />{t('supp.addActive')}</Button>
            </div>
            <div className="field">
              <span className="field__label">{t('scanner.macrosTitle')}</span>
              <div className="pscan__grid4">
                <label className="pscan__macro">
                  <span className="pscan__macro-lbl">{t('scanner.kcal')}</span>
                  <input className="ui-input" type="number" inputMode="decimal" placeholder="0" value={result.kcalPer100 ?? ''} onChange={(e) => patch({ kcalPer100: numOrNull(e.target.value) })} />
                </label>
                <label className="pscan__macro">
                  <span className="pscan__macro-lbl">{t('scanner.protein')}</span>
                  <input className="ui-input" type="number" inputMode="decimal" placeholder="0" value={result.proteinPer100 ?? ''} onChange={(e) => patch({ proteinPer100: numOrNull(e.target.value) })} />
                </label>
                <label className="pscan__macro">
                  <span className="pscan__macro-lbl">{t('scanner.carbs')}</span>
                  <input className="ui-input" type="number" inputMode="decimal" placeholder="0" value={result.carbsPer100 ?? ''} onChange={(e) => patch({ carbsPer100: numOrNull(e.target.value) })} />
                </label>
                <label className="pscan__macro">
                  <span className="pscan__macro-lbl">{t('scanner.fat')}</span>
                  <input className="ui-input" type="number" inputMode="decimal" placeholder="0" value={result.fatPer100 ?? ''} onChange={(e) => patch({ fatPer100: numOrNull(e.target.value) })} />
                </label>
              </div>
              <p className="pscan__note">{t('scanner.macrosHint')}</p>
            </div>
            <div className="field">
              <label htmlFor="pscan-barcode" className="field__label">{t('scanner.barcode')}</label>
              <input
                id="pscan-barcode"
                className="ui-input field__input"
                inputMode="numeric"
                autoComplete="off"
                placeholder={t('scanner.barcodePh')}
                value={result.barcode}
                onChange={(e) => patch({ barcode: e.target.value.replace(/[^\d\s-]/g, '') })}
                data-testid="pscan-barcode"
              />
              {normalizeBarcode(result.barcode) && (
                <p className="pscan__note">{t('scanner.barcodeSavedHint')}</p>
              )}
            </div>
          </>
        )}

        {result.domain === 'tea' && (
          <>
            <div className="field">
              <span className="field__label">{t('tea.typeLabel')}</span>
              <div className="ui-chips">
                {TEA_TYPES.map((tp) => (
                  <Chip key={tp} active={(result.teaType ?? 'herbal') === tp} onClick={() => patch({ teaType: tp })}>
                    {t(`tea.type.${tp}`)}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="field__label">{t('tea.formLabel')}</span>
              <div className="ui-chips">
                {TEA_FORMS.map((fm) => (
                  <Chip key={fm} active={(result.teaForm ?? 'loose') === fm} onClick={() => patch({ teaForm: fm })}>
                    {t(`tea.form.${fm}`)}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="pscan__row">
              <div className="field">
                <label htmlFor="pscan-tea-qty" className="field__label">{t('tea.qtyLabel')}</label>
                <input
                  id="pscan-tea-qty"
                  className="ui-input field__input"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={result.quantity ?? ''}
                  onChange={(e) => patch({ quantity: numOrNull(e.target.value) })}
                />
              </div>
              <div className="field">
                <span className="field__label">{t('tea.unitLabel')}</span>
                <div className="ui-chips">
                  {(['bags', 'g', 'pcs'] as const).map((u) => (
                    <Chip key={u} active={result.unit === u} onClick={() => patch({ unit: u })}>
                      {u === 'bags' ? t('tea.bagsUnit') : u === 'g' ? t('tea.gUnit') : t('tea.pcsUnit')}
                    </Chip>
                  ))}
                </div>
              </div>
            </div>
            <div className="pscan__row">
              <div className="field">
                <label htmlFor="pscan-tea-temp" className="field__label">{t('tea.tempLabel')}</label>
                <input
                  id="pscan-tea-temp"
                  className="ui-input field__input"
                  type="number"
                  min={50}
                  max={100}
                  value={result.tempC ?? ''}
                  onChange={(e) => patch({ tempC: e.target.value ? Number(e.target.value) : null })}
                />
              </div>
              <div className="field">
                <label htmlFor="pscan-tea-steep" className="field__label">{t('tea.steepMinLabel')}</label>
                <input
                  id="pscan-tea-steep"
                  className="ui-input field__input"
                  type="number"
                  inputMode="decimal"
                  min={0.5}
                  max={20}
                  step={0.5}
                  value={result.steepSec != null ? Math.round((result.steepSec / 60) * 10) / 10 : ''}
                  onChange={(e) => patch({ steepSec: e.target.value ? Math.round(Number(e.target.value) * 60) : null })}
                />
              </div>
            </div>
          </>
        )}

        {result.notes && <p className="pscan__note">{result.notes}</p>}

        {result.ingredients.length > 0 && (
          <div>
            <Disclosure open={inciOpen} onToggle={() => setInciOpen(!inciOpen)} testId="pscan-inci-toggle">
              {t('scanner.ingredients', { count: result.ingredients.length })}
            </Disclosure>
            {inciOpen && <p className="pscan__inci">{result.ingredients.join(', ')}</p>}
          </div>
        )}

        {err && <p className="pscan__err" role="alert">{err}</p>}

        <div className="pscan__actions-split">
          <Button type="button" onClick={() => void handleAddToList()} disabled={!result.name.trim() || saving} data-testid="pscan-to-list">
            <ShoppingBag className="nav-icon" aria-hidden="true" />
            {t('scanner.toListBtn')}
          </Button>
          <Button type="submit" variant="primary" disabled={!result.name.trim() || saving} data-testid="pscan-save">
            <Check className="nav-icon" aria-hidden="true" />
            {saving ? t('scanner.saving') : t('scanner.addBtn', { dest: destLabel })}
          </Button>
        </div>
      </form>
    );
  }

  const visibleModes: readonly ScanMode[] = hintDomain
    ? ['product', 'haul']
    : initialMode === 'meal'
      ? ['meal']
      : initialMode === 'lab'
        ? ['lab']
        : MODES;
  const subText = mode === 'meal' ? t('scanner.subMeal') : mode === 'lab' ? t('scanner.subLab') : t('scanner.sub');

  return (
    <div className="sheet__body pscan" data-testid="pscan-capture">
      <div className="sheet__head">
        <h2 id="pscan-title" className="ui-card__title">{t('scanner.title')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <p className="pscan__sub">{subText}</p>

      {visibleModes.length > 1 && (
        <div className="ui-chips" role="group" aria-label={t('scanner.title')}>
          {visibleModes.map((m) => (
            <Chip key={m} active={mode === m} onClick={() => setMode(m)} data-testid={`pscan-mode-${m}`}>
              {t(`scanner.mode.${m}`)}
            </Chip>
          ))}
        </div>
      )}

      <div className="pscan__slots">
        {[0, 1].map((idx) => {
          const item = photos[idx];
          const label = idx === 0 ? t('scanner.front') : t('scanner.back');
          if (item) {
            return (
              <div key={idx} className="pscan__slot pscan__slot--filled">
                <img src={item.previewUrl} alt={label} className="pscan__thumb" />
                <span className="pscan__slot-label">{label}</span>
                <button type="button" className="pscan__remove" aria-label={t('scanner.removePhoto')} onClick={() => removeAt(idx)}>
                  <X className="nav-icon" aria-hidden="true" />
                </button>
              </div>
            );
          }
          return (
            <button key={idx} type="button" className="pscan__slot" onClick={() => camRef.current?.click()} disabled={busy}>
              <Camera className="nav-icon" aria-hidden="true" />
              <span className="pscan__slot-label">{label}</span>
            </button>
          );
        })}
      </div>

      {(mode === 'meal' || mode === 'auto') && (
        <div className="field">
          <label htmlFor="pscan-meal-hint" className="field__label">{t('scanner.mealHintLabel')}</label>
          <input
            id="pscan-meal-hint"
            className="ui-input field__input"
            value={mealHint}
            onChange={(e) => setMealHint(e.target.value)}
            placeholder={t('scanner.mealHintPh')}
            data-testid="pscan-meal-hint"
          />
        </div>
      )}

      {photos.length < 2 && (
        <div className="pscan__pick-row">
          <Button type="button" onClick={() => camRef.current?.click()} disabled={busy} data-testid="pscan-cam-btn">
            <Camera className="nav-icon" aria-hidden="true" />
            {photos.length === 0 ? t('scanner.takePhoto') : t('scanner.addBack')}
          </Button>
          <Button type="button" onClick={() => galleryRef.current?.click()} disabled={busy} data-testid="pscan-gallery-btn">
            <ImagePlus className="nav-icon" aria-hidden="true" />
            {t('scanner.fromGallery')}
          </Button>
        </div>
      )}

      <input
        ref={camRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => { void addFiles(e.target.files); e.target.value = ''; }}
      />
      <input
        ref={galleryRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => { void addFiles(e.target.files); e.target.value = ''; }}
      />

      {needsKey && (
        <div className="pscan__key" data-testid="pscan-key-box">
          <div className="ui-card__title" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <KeyRound className="nav-icon" aria-hidden="true" />
            {t('scanner.keyTitle')}
          </div>
          <p className="pscan__note">{t('scanner.keyHint')}</p>
          <div className="pscan__key-row">
            <input
              type="password"
              className="ui-input"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder={t('scanner.keyPlaceholder')}
              data-testid="pscan-key-input"
            />
            <Button type="button" variant="primary" size="sm" onClick={saveKey} disabled={!keyDraft.trim()}>
              {t('scanner.keySave')}
            </Button>
          </div>
        </div>
      )}

      {err && <p className="pscan__err" role="alert" data-testid="pscan-err">{err}</p>}

      <div className="sheet__actions">
        <Button
          type="button"
          variant="primary"
          block
          disabled={!photos.length || busy}
          onClick={() => void runScan()}
          data-testid="pscan-run"
        >
          <Sparkles className="nav-icon" aria-hidden="true" />
          {busy ? t('scanner.scanning') : t('scanner.scanNow')}
        </Button>
      </div>
    </div>
  );
}
