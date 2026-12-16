import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Minus, Plus } from 'lucide-react';
import { Button, Card, Chip, CloseButton, RemoveButton, SwipeRow } from '../../components/ui';
import { search as searchFoods, type FoodHit } from '../../lib/foods';
import type { StapleDef } from '../../lib/dailyStaples.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { foodName } from './foodEntry.ts';
import { addCustomStaple, saveStaple, useStapleStates } from './dailyStaples.ts';
import './stapleStrings.ts';

/** Settings / Habits > Daily foods (also opened from Today's "Every day" Edit): toggle/rename/remove built-ins or add your own daily ticks. */
export function DailyFoodsSettings({ embedded = false }: { embedded?: boolean } = {}) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const states = useStapleStates();
  const [open, setOpen] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [pickedFood, setPickedFood] = useState<{ id: string; name: string; grams: number } | null>(null);
  const [hits, setHits] = useState<FoodHit[]>([]);

  const nameOf = (d: StapleDef) => (lang === 'hr' ? d.hr : d.en);
  const on = states.filter((s) => s.on), off = states.filter((s) => !s.on && !s.def.custom);
  const cur = states.find((s) => s.def.key === open);

  useEffect(() => {
    setDraftName(cur ? nameOf(cur.def) : '');
  }, [open]);

  useEffect(() => {
    const q = newLabel.trim();
    if (q.length < 2 || pickedFood) { setHits([]); return; }
    let cancelled = false;
    void searchFoods(q, 4).then((res) => { if (!cancelled) setHits(res); }).catch(() => { if (!cancelled) setHits([]); });
    return () => { cancelled = true; };
  }, [newLabel, pickedFood]);

  const remove = (d: StapleDef) => { setOpen(null); void saveStaple(d, { on: false }, t('staples.off', { name: nameOf(d) })); };
  const handleAdd = async () => {
    const label = newLabel.trim();
    if (!label) return;
    await addCustomStaple({
      label,
      ...(pickedFood ? { foodId: pickedFood.id, pieceGrams: pickedFood.grams } : {}),
    });
    setNewLabel('');
    setPickedFood(null);
    setHits([]);
  };

  const body = (
    <>
      {!embedded && <div className="ui-card__title">{t('staples.settingsTitle')}</div>}
      {on.length === 0 && <p className="ui-muted">{t('staples.none')}</p>}
      {on.map(({ def, pieces }) => (
        <SwipeRow key={def.key} id={def.key} revealed={revealed === def.key} setRevealed={setRevealed} onRemove={() => remove(def)} label={nameOf(def)} className="staples-set__row" testId="staple-set-row">
          <button type="button" className="meal__row staples-set__btn" onClick={() => setOpen(def.key)} data-testid="staple-set-open">
            <span className="meal__name">{nameOf(def)}</span>
            <span className="meal__kcal">{t('staples.countDay', { count: pieces })}</span>
            <ChevronRight className="nav-icon" aria-hidden="true" />
          </button>
        </SwipeRow>
      ))}
      <div className="field" style={{ marginTop: 'var(--space-2)' }}>
        <label htmlFor="staple-add-input" className="field__label">{t('staples.addLabel')}</label>
        <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
          <input
            id="staple-add-input"
            className="input"
            type="text"
            value={newLabel}
            placeholder={t('staples.addPlaceholder')}
            onChange={(e) => { setNewLabel(e.target.value); if (pickedFood) setPickedFood(null); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void handleAdd(); } }}
            data-testid="staple-custom-input"
          />
          <Button type="button" variant="primary" size="sm" disabled={!newLabel.trim()} onClick={() => void handleAdd()} data-testid="staple-custom-add">
            {t('staples.addBtn')}
          </Button>
        </div>
        {pickedFood && (
          <div className="ui-chips" style={{ marginTop: 'var(--space-1)' }}>
            <Chip active onClick={() => setPickedFood(null)}>
              {t('staples.linkedFood', { name: pickedFood.name, g: pickedFood.grams })} ×
            </Chip>
          </div>
        )}
        {!pickedFood && hits.length > 0 && (
          <div className="ui-chips" style={{ marginTop: 'var(--space-1)' }}>
            {hits.map((h) => {
              const fn = foodName(h.food, lang);
              const g = h.food.portions[0]?.grams ?? 10;
              return (
                <Chip key={h.food.id} onClick={() => { setPickedFood({ id: h.food.id, name: fn, grams: g }); if (!newLabel.trim()) setNewLabel(fn); }}>
                  <Plus className="quick__plus" aria-hidden="true" />{fn} ({g} g)
                </Chip>
              );
            })}
          </div>
        )}
      </div>
      {off.length > 0 && (
        <div className="ui-chips">
          {off.map(({ def }) => <Chip key={def.key} onClick={() => void saveStaple(def, { on: true })} data-testid="staple-set-add"><Plus className="quick__plus" aria-hidden="true" />{t('staples.addOne', { name: nameOf(def) })}</Chip>)}
        </div>
      )}
      <Sheet open={!!cur} onClose={() => setOpen(null)} labelledBy="staple-sheet-title">
        {cur && (
          <div className="sheet__body" data-testid="staple-sheet">
            <div className="sheet__head"><h2 id="staple-sheet-title" className="ui-card__title">{nameOf(cur.def)}</h2><CloseButton onClick={() => setOpen(null)} /></div>
            <div className="field">
              <label htmlFor="staple-edit-name" className="field__label">{t('staples.nameLabel')}</label>
              <input
                id="staple-edit-name"
                className="input"
                type="text"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                data-testid="staple-name-input"
              />
            </div>
            <div className="field">
              <span className="field__label">{t('staples.amount')}</span>
              <div className="staples-set__step">
                <button type="button" className="icon-btn" aria-label="-" disabled={cur.pieces <= 1} onClick={() => void saveStaple(cur.def, { pieces: cur.pieces - 1 })} data-testid="staple-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
                <span className="staples-set__n" data-testid="staple-n">{cur.pieces}</span>
                <button type="button" className="icon-btn" aria-label="+" disabled={cur.pieces >= 10} onClick={() => void saveStaple(cur.def, { pieces: cur.pieces + 1 })} data-testid="staple-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
              </div>
            </div>
            <div className="sheet__actions">
              <RemoveButton label={t('staples.remove')} onClick={() => remove(cur.def)} data-testid="staple-remove" />
              <Button type="button" variant="primary" className="sheet__save" onClick={() => {
                const nextName = draftName.trim();
                if (nextName && nextName !== nameOf(cur.def)) void saveStaple(cur.def, { label: nextName }, t('staples.amountSaved'));
                setOpen(null);
              }} data-testid="staple-done">{t('staples.done')}</Button>
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
  if (embedded) return <div className="ui-stack staples-set" data-testid="staples-settings">{body}</div>;
  return <Card className="ui-stack staples-set" data-testid="staples-settings">{body}</Card>;
}
