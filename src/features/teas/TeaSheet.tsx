import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Sparkles, Star, TriangleAlert } from 'lucide-react';
import { Button, Chip, CloseButton, Disclosure, FavoriteStar } from '../../components/ui';
import { Sheet } from '../calendar/Sheet.tsx';
import type { InventoryItem, SupplementStackItem, TeaCaffeine, TeaForm, TeaMeta, TeaType } from '../../lib/db/entities.ts';
import { defaultTeaStock, inferTeaMeta, TEA_CAFFEINE_LEVELS, TEA_DEFAULTS, TEA_FORMS, TEA_TYPES } from '../../lib/teas/catalog.ts';
import { teaVitaminNotes } from '../../lib/teas/interactions.ts';
import { teaColorFor, TeaSwatch } from './TeaCupIcon.tsx';
import './strings.ts';

export interface TeaSheetDraft {
  name: string;
  brand: string;
  quantity: number;
  unit: string;
  tea: TeaMeta;
}

interface TeaSheetProps {
  open: boolean;
  item: InventoryItem | null;
  supplements: readonly Pick<SupplementStackItem, 'name'>[];
  onClose: () => void;
  onSave: (draft: TeaSheetDraft, existing: InventoryItem | null) => void;
  onRemove?: (item: InventoryItem) => void;
  onMoveToWishlist?: (item: InventoryItem) => void;
}

const UNITS = ['g', 'bags', 'pcs'] as const;

const secToMinStr = (sec: number) => String(Math.round((sec / 60) * 10) / 10);

export function TeaSheet({ open, item, supplements, onClose, onSave, onRemove, onMoveToWishlist }: TeaSheetProps) {
  const { t } = useTranslation();

  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [origin, setOrigin] = useState('');
  const [teaType, setTeaType] = useState<TeaType>('green');
  const [form, setForm] = useState<TeaForm>('bags');
  const [caffeine, setCaffeine] = useState<TeaCaffeine>('medium');
  const [caffeineMg, setCaffeineMg] = useState('35');
  const [tempC, setTempC] = useState('80');
  const [steepMin, setSteepMin] = useState('2');
  const [infusions, setInfusions] = useState('3');
  const [cupMl, setCupMl] = useState('250');
  const [quantity, setQuantity] = useState('20');
  const [unit, setUnit] = useState('bags');
  const [perCupG, setPerCupG] = useState('2.5');
  const [tastingNotes, setTastingNotes] = useState('');
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5 | undefined>(undefined);
  const [favorite, setFavorite] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (item) {
      const m = item.tea ?? inferTeaMeta(item.name);
      const d = TEA_DEFAULTS[m.teaType];
      setName(item.name);
      setBrand(item.brand ?? '');
      setOrigin(m.origin ?? '');
      setTeaType(m.teaType);
      setForm(m.form);
      setCaffeine(m.caffeine);
      setCaffeineMg(String(m.caffeineMg ?? d.caffeineMg));
      setTempC(String(m.tempC ?? d.tempC));
      setSteepMin(secToMinStr(m.steepSec ?? d.steepSec));
      setInfusions(String(m.infusions ?? d.infusions));
      setCupMl(String(m.cupMl ?? 250));
      setQuantity(String(item.quantity));
      setUnit(item.unit || 'bags');
      setPerCupG(String(m.perCupG ?? d.perCupG));
      setTastingNotes(m.tastingNotes ?? '');
      setRating(m.rating);
      setFavorite(!!m.favorite);
      setMoreOpen(false);
    } else {
      const d = TEA_DEFAULTS.green;
      setName('');
      setBrand('');
      setOrigin('');
      setTeaType('green');
      setForm(d.form);
      setCaffeine(d.caffeine);
      setCaffeineMg(String(d.caffeineMg));
      setTempC(String(d.tempC));
      setSteepMin(secToMinStr(d.steepSec));
      setInfusions(String(d.infusions));
      setCupMl('250');
      const stock = defaultTeaStock(d.form);
      setQuantity(String(stock.quantity));
      setUnit(stock.unit);
      setPerCupG(String(d.perCupG));
      setTastingNotes('');
      setRating(undefined);
      setFavorite(false);
      setMoreOpen(false);
    }
  }, [open, item]);

  const applyTypeDefaults = (next: TeaType) => {
    setTeaType(next);
    const d = TEA_DEFAULTS[next];
    setCaffeine(d.caffeine);
    setCaffeineMg(String(d.caffeineMg));
    setTempC(String(d.tempC));
    setSteepMin(secToMinStr(d.steepSec));
    setInfusions(String(d.infusions));
    setPerCupG(String(d.perCupG));
    if (!item) {
      setForm(d.form);
      const stock = defaultTeaStock(d.form);
      setQuantity(String(stock.quantity));
      setUnit(stock.unit);
    }
  };

  const steepSecNum = useMemo(() => {
    const m = Number(steepMin.replace(',', '.'));
    return Number.isFinite(m) && m > 0 ? Math.round(m * 60) : undefined;
  }, [steepMin]);

  const liveMeta: TeaMeta = useMemo(() => ({
    teaType,
    form,
    caffeine,
    caffeineMg: Number(caffeineMg) || 0,
    tempC: Number(tempC) || undefined,
    steepSec: steepSecNum,
    infusions: Number(infusions) || undefined,
    cupMl: Number(cupMl) || 250,
    perCupG: Number(perCupG) || undefined,
    origin: origin.trim() || undefined,
    tastingNotes: tastingNotes.trim() || undefined,
    rating,
    favorite,
  }), [teaType, form, caffeine, caffeineMg, tempC, steepSecNum, infusions, cupMl, perCupG, origin, tastingNotes, rating, favorite]);

  const vitNotes = useMemo(
    () => teaVitaminNotes({ name: name || t(`tea.type.${teaType}`), tea: liveMeta }, supplements),
    [name, teaType, liveMeta, supplements, t],
  );

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      brand: brand.trim(),
      quantity: Math.max(0, Number(quantity) || 0),
      unit,
      tea: liveMeta,
    }, item);
  };

  return (
    <Sheet open={open} onClose={onClose} labelledBy="tea-sheet-title">
      <form className="sheet__body tea-sheet" onSubmit={submit} data-testid="tea-sheet">
        <div className="sheet__head">
          <h2 id="tea-sheet-title" className="ui-card__title">
            {item ? t('tea.sheetEditTitle') : t('tea.sheetAddTitle')}
          </h2>
          <div className="tea-sheet__head-acts">
            <FavoriteStar on={favorite} onToggle={() => setFavorite((f) => !f)} />
            <CloseButton onClick={onClose} />
          </div>
        </div>

        <label className="field">
          <span className="field__label">{t('tea.nameLabel')}</span>
          <input
            className="ui-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('tea.namePh')}
            required
            data-testid="tea-name-input"
          />
        </label>

        <div className="tea-sheet__pair">
          <label className="field">
            <span className="field__label">{t('tea.brandLabel')}</span>
            <input className="ui-input" value={brand} onChange={(e) => setBrand(e.target.value)} placeholder={t('tea.brandPh')} />
          </label>
          <label className="field">
            <span className="field__label">{t('tea.originLabel')}</span>
            <input className="ui-input" value={origin} onChange={(e) => setOrigin(e.target.value)} placeholder={t('tea.originPh')} />
          </label>
        </div>

        <div className="field">
          <span className="field__label">{t('tea.typeLabel')}</span>
          <div className="ui-chips">
            {TEA_TYPES.map((tp) => (
              <Chip key={tp} active={teaType === tp} onClick={() => applyTypeDefaults(tp)} data-testid={`tea-type-${tp}`}>
                <TeaSwatch color={teaColorFor(name, tp)} />
                {t(`tea.type.${tp}`)}
              </Chip>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field__label">{t('tea.formLabel')}</span>
          <div className="ui-chips">
            {TEA_FORMS.map((fm) => (
              <Chip
                key={fm}
                active={form === fm}
                onClick={() => {
                  setForm(fm);
                  if (!item) {
                    const st = defaultTeaStock(fm);
                    setUnit(st.unit);
                    setQuantity(String(st.quantity));
                  }
                }}
              >
                {t(`tea.form.${fm}`)}
              </Chip>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field__label">{t('tea.qtyLabel')}</span>
          <div className="tea-sheet__amount-row">
            <input
              className="ui-input"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.5"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              data-testid="tea-qty-input"
            />
            <div className="tea-sheet__units">
              {UNITS.map((u) => (
                <Chip key={u} active={unit === u} onClick={() => setUnit(u)}>
                  {u === 'bags' ? t('tea.bagsUnit') : u === 'g' ? t('tea.gUnit') : t('tea.pcsUnit')}
                </Chip>
              ))}
            </div>
          </div>
        </div>

        <div className="tea-sheet__pair">
          <label className="field">
            <span className="field__label">{t('tea.tempLabel')}</span>
            <input className="ui-input" type="number" inputMode="numeric" min="50" max="100" value={tempC} onChange={(e) => setTempC(e.target.value)} />
          </label>
          <label className="field">
            <span className="field__label">{t('tea.steepMinLabel')}</span>
            <input className="ui-input" type="number" inputMode="decimal" min="0.5" max="20" step="0.5" value={steepMin} onChange={(e) => setSteepMin(e.target.value)} />
          </label>
        </div>

        <label className="field">
          <span className="field__label">{t('tea.tastingLabel')}</span>
          <input className="ui-input" value={tastingNotes} onChange={(e) => setTastingNotes(e.target.value)} placeholder={t('tea.tastingPh')} />
        </label>

        <div className="field">
          <span className="field__label">{t('tea.ratingLabel')}</span>
          <div className="tea-stars">
            {([1, 2, 3, 4, 5] as const).map((n) => (
              <button
                key={n}
                type="button"
                className={`tea-star-btn ${rating && n <= rating ? 'is-on' : ''}`}
                onClick={() => setRating(rating === n ? undefined : n)}
                aria-label={`${n} / 5`}
              >
                <Star className="nav-icon" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>

        {vitNotes.length > 0 && (
          <div className="tea-vit-box" data-testid="tea-sheet-vitamins">
            <div className="tea-vit-box__title">{t('tea.vitaminsTitle')}</div>
            <ul className="tea-vit-list">
              {vitNotes.map((n) => (
                <li key={n.id} className={`tea-vit-item tea-vit-item--${n.severity}`}>
                  {n.severity === 'space'
                    ? <TriangleAlert className="nav-icon" aria-hidden="true" />
                    : <Sparkles className="nav-icon" aria-hidden="true" />}
                  <span>{t(n.key, { names: n.supplements.join(', ') })}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="tea-sheet__divider">
          <Disclosure open={moreOpen} onToggle={() => setMoreOpen((v) => !v)}>
            {t('tea.brewSection')}
          </Disclosure>
          {moreOpen && (
            <div className="ui-stack tea-sheet__more">
              <div className="field">
                <span className="field__label">{t('tea.caffLabel')}</span>
                <div className="ui-chips">
                  {TEA_CAFFEINE_LEVELS.map((lv) => (
                    <Chip
                      key={lv}
                      active={caffeine === lv}
                      onClick={() => {
                        setCaffeine(lv);
                        if (lv === 'none') setCaffeineMg('0');
                        else if (lv === 'low') setCaffeineMg('20');
                        else if (lv === 'medium') setCaffeineMg('38');
                        else setCaffeineMg('60');
                      }}
                    >
                      {t(`tea.caff.${lv}`)}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="tea-sheet__pair">
                <label className="field">
                  <span className="field__label">{t('tea.caffMgLabel')}</span>
                  <input className="ui-input" type="number" min="0" max="200" value={caffeineMg} onChange={(e) => setCaffeineMg(e.target.value)} />
                </label>
                <label className="field">
                  <span className="field__label">{t('tea.cupMlLabel')}</span>
                  <input className="ui-input" type="number" min="50" max="1000" step="25" value={cupMl} onChange={(e) => setCupMl(e.target.value)} />
                </label>
              </div>
              <div className="tea-sheet__pair">
                <label className="field">
                  <span className="field__label">{t('tea.infusionsLabel')}</span>
                  <input className="ui-input" type="number" min="1" max="15" value={infusions} onChange={(e) => setInfusions(e.target.value)} />
                </label>
                <label className="field">
                  <span className="field__label">{t('tea.perCupGLabel')}</span>
                  <input className="ui-input" type="number" min="0.5" max="20" step="0.5" value={perCupG} onChange={(e) => setPerCupG(e.target.value)} />
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="tea-sheet__foot-wrap">
          <div className="tea-sheet__foot">
            <Button type="submit" variant="primary" disabled={!name.trim()} data-testid="tea-save-btn">
              {t('tea.save')}
            </Button>
            {item && onMoveToWishlist && (
              <Button type="button" onClick={() => onMoveToWishlist(item)}>
                {t('tea.moveToWishlist')}
              </Button>
            )}
          </div>
          {item && onRemove && (
            <Button type="button" block onClick={() => onRemove(item)} aria-label={t('tea.remove')}>
              {t('tea.remove')}
            </Button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
