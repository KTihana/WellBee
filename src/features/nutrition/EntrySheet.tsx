import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { Button, CloseButton, Disclosure, Segmented, TimeField, RemoveButton } from '../../components/ui';
import { getFood } from '../../lib/foods';
import { NUTRIENT_UNITS, type NutrientKey } from '../../lib/foods/types.ts';
import type { FoodLogEntry, MealSlot } from '../../lib/db/entities.ts';
import { EAT_OUT_SIZES, MEALS, displayName, readEatOutSize } from './diary.ts';
import { editPatch } from './entryEdit.ts';
import { quickPatch, quickValid, QUICK_G_MAX, QUICK_KCAL_MAX } from './quickAdd.ts';
import { entryPieceGrams, gramsToPieces, pieceInfo, piecesToGrams } from './pieces.ts';
import { useNutrientTargets } from './useNutrientTargets.ts';
import type { EatOutSize } from '../../lib/db/entities.ts';
import './strings.ts';
import './mealStrings.ts';
import './diaryStrings.ts';

interface Props { entry: FoodLogEntry | null; onClose: () => void; onSave: (e: FoodLogEntry, patch: Partial<FoodLogEntry>) => void; onRemove: (e: FoodLogEntry) => void }

/** Compact edit sheet for a logged item: amount (g or pieces), meal switcher, time, Remove. One tap saves. */
export default function EntrySheet({ entry, onClose, onSave, onRemove }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (entry && !d.open) d.showModal();
    if (!entry && d.open) d.close();
  }, [entry]);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="entry-title" onClose={onClose} onClick={(ev) => { if (ev.target === ref.current) onClose(); }} data-testid="entry-sheet">
      {entry && <EntryForm key={entry.id} entry={entry} onClose={onClose} onSave={onSave} onRemove={onRemove} />}
    </dialog>
  );
}

const ITEM_NUTRIENTS: readonly NutrientKey[] = ['protein', 'carbs', 'fat', 'fibre', 'satFat', 'sugars', 'ala', 'fe', 'ca', 'mg', 'zn', 'k', 'na', 'se', 'i', 'b12', 'folate', 'vitD', 'vitC', 'vitA', 'vitE', 'vitK', 'choline'];
const fmtN = (v: number) => (v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));

function EntryForm({ entry: e, onClose, onSave, onRemove }: Omit<Props, 'entry'> & { entry: FoodLogEntry }) {
  const { t } = useTranslation();
  const { targets } = useNutrientTargets(e.date);
  const uid = useId();
  const out = e.source === 'eating-out';
  const quick = !!e.quick;
  const [qk, setQk] = useState(String(Math.round(e.kcal)));
  const [qName, setQName] = useState(e.name);
  const [qg, setQg] = useState({ protein: e.nutrients?.protein != null ? String(e.nutrients.protein) : '', carbs: e.nutrients?.carbs != null ? String(e.nutrients.carbs) : '', fat: e.nutrients?.fat != null ? String(e.nutrients.fat) : '' });
  const gv = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));
  const qIn = { kcal: Number(qk), name: qName, protein: gv(qg.protein), carbs: gv(qg.carbs), fat: gv(qg.fat) };
  const [meal, setMeal] = useState<MealSlot>(e.meal);
  const [time, setTime] = useState(e.time ?? '');
  const [date, setDate] = useState(e.date);
  const [more, setMore] = useState(false);
  const [size, setSize] = useState<EatOutSize>(readEatOutSize(e.eatingOut?.size) ?? 'M');
  const own = entryPieceGrams(e);
  const [per, setPer] = useState<number | null>(own);
  const [unit, setUnit] = useState<'g' | 'piece'>(own ? 'piece' : 'g');
  const [pieces, setPieces] = useState(String(e.pieces ?? 1));
  const [grams, setGrams] = useState(String(Math.round(e.grams)));

  // A gram entry of a food with a piece weight can switch to pieces (the food database knows the weight).
  useEffect(() => {
    if (out || own || e.foodRef?.kind !== 'food') return;
    let alive = true;
    void getFood(e.foodRef.id).then((f) => { const g = f ? pieceInfo(f)?.grams : undefined; if (alive && g) setPer(g); });
    return () => { alive = false; };
  }, [e, out, own]);

  const byPiece = unit === 'piece' && !!per;
  const pc = Number(pieces);
  const gr = Number(grams);
  const ok = quick ? qk.trim() !== '' && quickValid(qIn) : out || (byPiece ? pc > 0 && pc <= 99 : gr > 0 && gr <= 5000);
  const setCount = (v: number) => setPieces(String(Math.min(99, Math.max(0.5, v))));
  const switchTo = (u: 'g' | 'piece') => {
    if (u === unit || !per) return;
    if (u === 'g') { if (pc > 0) setGrams(String(Math.round(piecesToGrams(pc, per)))); }
    else if (gr > 0) setPieces(String(gramsToPieces(gr, per)));
    setUnit(u);
  };
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!ok) return;
    if (quick) { onSave(e, quickPatch(e, qIn, { meal, time, date }, t('food.quick.fallback'))); return; }
    onSave(e, editPatch(e, { meal, time: time || undefined, date, size, unit, pieces: pc, grams: gr, pieceGrams: per }));
  };
  const name = out || quick ? e.name : displayName(e.name, e.foodRef?.kind === 'food' ? e.foodRef.id : undefined);

  return (
    <form className="sheet__body entry-form" onSubmit={submit}>
      <div className="sheet__head">
        <h2 id="entry-title" className="ui-card__title entry-form__title">{name}</h2>
        <CloseButton onClick={onClose} />
      </div>

      {quick ? (
        <div className="field">
          <label htmlFor={`${uid}-k`} className="field__label">{t('food.quick.kcal')}</label>
          <input id={`${uid}-k`} className="ui-input field__input" type="number" inputMode="numeric" min={1} max={QUICK_KCAL_MAX} step={1} value={qk} data-testid="entry-kcal" onChange={(ev) => setQk(ev.target.value)} />
        </div>
      ) : out ? (
        <div className="field">
          <span className="field__label">{t('food.edit.size')}</span>
          <Segmented label={t('food.edit.size')} value={size} onChange={setSize} options={EAT_OUT_SIZES.map((s) => ({ value: s, label: t(`food.out.${s}`), testId: `size-${s}` }))} />
        </div>
      ) : (
        <div className="entry-form__amount">
          {per && (
            <Segmented label={t('food.sheet.portion')} testId="unit-toggle" value={unit} onChange={switchTo} options={[{ value: 'g', label: t('food.unitG'), testId: 'unit-g' }, { value: 'piece', label: t('food.unitPieces'), testId: 'unit-piece' }]} />
          )}
          {byPiece ? (
            <div className="stepper" role="group" aria-label={t('food.howMany')}>
              <button type="button" className="stepper__btn" aria-label={t('food.pieceMinus')} disabled={!(pc > 0.5)} onClick={() => setCount(pc - 1)} data-testid="pieces-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
              <input className="stepper__val" type="number" inputMode="decimal" min={0.5} max={99} step={0.5} value={pieces} aria-label={t('food.edit.pieces')} data-testid="entry-pieces" onChange={(ev) => setPieces(ev.target.value)} />
              <button type="button" className="stepper__btn" aria-label={t('food.piecePlus')} disabled={pc >= 99} onClick={() => setCount(pc + 1)} data-testid="pieces-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
            </div>
          ) : (
            <div className="field">
              <label htmlFor={`${uid}-g`} className="field__label">{t('food.edit.grams')}</label>
              <input id={`${uid}-g`} className="ui-input field__input" type="number" inputMode="decimal" min={1} max={5000} step={1} value={grams} data-testid="entry-grams" onChange={(ev) => setGrams(ev.target.value)} />
            </div>
          )}
        </div>
      )}

      <div className="field">
        <span className="field__label" id={`${uid}-m`}>{t('food.edit.meal')}</span>
        <Segmented labelledBy={`${uid}-m`} testId="meal-switch" value={meal} onChange={setMeal} options={MEALS.map((m) => ({ value: m, label: t(`food.meal.${m}`), testId: `switch-${m}` }))} />
      </div>

      <div className="field">
        <label htmlFor={`${uid}-t`} className="field__label">{t('food.edit.time')} <span className="ui-muted">({t('food.optional')})</span></label>
        <TimeField id={`${uid}-t`} allowEmpty value={time} onChange={setTime} testId="entry-time" />
      </div>

      <Disclosure open={more} onToggle={() => setMore(!more)}>{more ? t('log.less') : t('log.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <div className="field">
            <label htmlFor={`${uid}-d`} className="field__label">{t('food.edit.date')}</label>
            <input id={`${uid}-d`} className="ui-input field__input" type="date" value={date} onChange={(ev) => setDate(ev.target.value)} />
          </div>
          {quick && (
            <>
              <div className="field">
                <label htmlFor={`${uid}-n`} className="field__label">{t('food.quick.name')}</label>
                <input id={`${uid}-n`} className="ui-input field__input" type="text" maxLength={60} value={qName} onChange={(ev) => setQName(ev.target.value)} data-testid="entry-name" />
              </div>
              {(['protein', 'carbs', 'fat'] as const).map((k) => (
                <div className="field" key={k}>
                  <label htmlFor={`${uid}-${k}`} className="field__label">{t(`food.quick.${k}`)} <span className="ui-muted">({t('food.optional')})</span></label>
                  <input id={`${uid}-${k}`} className="ui-input field__input" type="number" inputMode="decimal" min={0} max={QUICK_G_MAX} step="any" value={qg[k]} onChange={(ev) => setQg({ ...qg, [k]: ev.target.value })} data-testid={`entry-${k}`} />
                </div>
              ))}
            </>
          )}
          {!out && !quick && <div className="field"><span className="field__label">{t('food.edit.fullName')}</span><span className="ui-muted field__static">{e.name}</span></div>}
          {(() => {
            const liveG = byPiece && per && pc > 0 ? piecesToGrams(pc, per) : gr > 0 ? gr : e.grams;
            const ratio = e.grams > 0 && liveG > 0 ? liveG / e.grams : 1;
            const rows = ITEM_NUTRIENTS.map((k) => {
              const raw = e.nutrients?.[k];
              if (raw == null || raw <= 0) return null;
              const val = raw * ratio;
              const unit = NUTRIENT_UNITS[k] === 'ug' ? '\u00b5g' : NUTRIENT_UNITS[k];
              const tgt = targets[k];
              const pct = tgt && tgt.amount > 0 ? Math.round((val / tgt.amount) * 100) : null;
              return { k, val, unit, pct };
            }).filter((x): x is NonNullable<typeof x> => x !== null);
            if (!rows.length) return null;
            return (
              <div className="field" data-testid="entry-nutrients">
                <span className="field__label">{t('food.nutrients')}</span>
                <ul className="nutrients__list">
                  {rows.map((r) => (
                    <li key={r.k} className="nutrients__row">
                      <span className="nutrients__name">{t(`food.nutrient.${r.k}`)}</span>
                      <span className="nutrients__val">
                        {`${fmtN(r.val)}\u00a0${r.unit}`}
                        {r.pct != null && r.pct > 0 ? ` (${r.pct}%)` : ''}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })()}
        </div>
      )}

      <div className="sheet__actions">
        <RemoveButton onClick={() => onRemove(e)} data-testid="entry-remove" />
        <Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="entry-save">{t('food.saveBtn')}</Button>
      </div>
    </form>
  );
}
