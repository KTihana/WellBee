import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronLeft, Info } from 'lucide-react';
import { Button, CloseButton, Disclosure, Segmented, Tick } from '../../components/ui';
import { NutrientEditor } from '../nutrition/NutrientEditor.tsx';
import type { DateKey, FoodNutrients, MealSlot, NutrientMap } from '../../lib/db/entities.ts';
import { mealTotals, scaleMealItem, type ScannedMeal, type ScannedMealItem } from '../../lib/ai/visionSuite.ts';
import { saveScannedMeal } from '../../lib/ai/saveVisionResult.ts';

const MEALS: readonly MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];

function itemMicros(it: ScannedMealItem): FoodNutrients {
  const out: FoodNutrients = { ...(it.extraNutrients ?? {}) };
  if (it.fibre != null) out.fibre = it.fibre;
  if (it.iron != null) out.fe = it.iron;
  if (it.b12 != null) out.b12 = it.b12;
  if (it.calcium != null) out.ca = it.calcium;
  if (it.zinc != null) out.zn = it.zinc;
  return out;
}

function applyItemMicros(it: ScannedMealItem, next: FoodNutrients): ScannedMealItem {
  const extra: NutrientMap = {};
  for (const [k, v] of Object.entries(next)) {
    if (k === 'fibre' || k === 'fe' || k === 'b12' || k === 'ca' || k === 'zn') continue;
    if (v != null) extra[k] = v;
  }
  return {
    ...it,
    fibre: next.fibre ?? null,
    iron: next.fe ?? null,
    b12: next.b12 ?? null,
    calcium: next.ca ?? null,
    zinc: next.zn ?? null,
    extraNutrients: Object.keys(extra).length ? extra : undefined,
  };
}

export function MealReview({
  meal,
  defaultSlot,
  date,
  onChange,
  onBack,
  onClose,
  onSaved,
}: {
  meal: ScannedMeal;
  defaultSlot?: MealSlot;
  date?: DateKey;
  onChange: (next: ScannedMeal) => void;
  onBack: () => void;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const { t } = useTranslation();
  const [slot, setSlot] = useState<MealSlot>(defaultSlot ?? meal.suggestedSlot);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [draftGrams, setDraftGrams] = useState<Record<string, string>>({});
  const [openMicros, setOpenMicros] = useState<Record<string, boolean>>({});

  const totals = mealTotals(meal.items);

  const updateItem = (id: string, fn: (it: ScannedMealItem) => ScannedMealItem) => {
    onChange({ ...meal, items: meal.items.map((it) => (it.id === id ? fn(it) : it)) });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!totals.count || saving) return;
    setSaving(true);
    setErr(null);
    try {
      const ok = await saveScannedMeal(meal, slot, date);
      if (ok) {
        onSaved?.();
        onClose();
      }
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : t('log.error'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="sheet__body pscan" onSubmit={(e) => void handleSave(e)} data-testid="pscan-meal-review">
      <div className="sheet__head">
        <Button type="button" size="sm" onClick={onBack} data-testid="pscan-back">
          <ChevronLeft className="nav-icon" aria-hidden="true" />
          {t('scanner.retake')}
        </Button>
        <CloseButton onClick={onClose} />
      </div>
      <h2 id="pscan-title" className="ui-card__title">{meal.title || t('scanner.mealTitle')}</h2>

      <Segmented
        label={t('food.sheet.meals')}
        value={slot}
        onChange={setSlot}
        options={MEALS.map((m) => ({ value: m, label: t(`food.meal.${m}`) }))}
      />

      <div className="pscan__totals" data-testid="pscan-meal-totals">
        <div className="pscan__stat">
          <span className="pscan__stat-val">{totals.kcal}</span>
          <span className="pscan__stat-lbl">{t('scanner.kcal')}</span>
        </div>
        <div className="pscan__stat">
          <span className="pscan__stat-val">{totals.protein} g</span>
          <span className="pscan__stat-lbl">P</span>
        </div>
        <div className="pscan__stat">
          <span className="pscan__stat-val">{totals.carbs} g</span>
          <span className="pscan__stat-lbl">C</span>
        </div>
        <div className="pscan__stat">
          <span className="pscan__stat-val">{totals.fat} g</span>
          <span className="pscan__stat-lbl">F</span>
        </div>
      </div>

      {meal.accuracyTip && (
        <div className="pscan__warn" style={{ fontWeight: 500 }}>
          <Info className="nav-icon" aria-hidden="true" />
          <span>{meal.accuracyTip}</span>
        </div>
      )}

      {meal.barcode && totals.count === 1 && (
        <div className="pscan__warn" style={{ fontWeight: 500 }} data-testid="pscan-meal-barcode">
          <Info className="nav-icon" aria-hidden="true" />
          <span>{t('scanner.mealBarcodeNote', { code: meal.barcode })}</span>
        </div>
      )}

      {meal.items.length === 0 ? (
        <p className="pscan__sub">{t('scanner.mealEmpty')}</p>
      ) : (
        <ul className="pscan__list">
          {meal.items.map((it) => (
            <li key={it.id} className="pscan__row" data-off={it.selected ? undefined : '1'}>
              <div className="pscan__row-top">
                <Tick
                  id={`meal-it-${it.id}`}
                  label={it.name}
                  checked={it.selected}
                  onChange={() => updateItem(it.id, (x) => ({ ...x, selected: !x.selected }))}
                />
                <div className="pscan__row-main">
                  <span className="pscan__row-name">{it.name}</span>
                  <span className="pscan__row-sub">
                    {it.kcal} kcal · P {it.protein}g · C {it.carbs}g · F {it.fat}g
                    {it.portionNote ? ` · ${it.portionNote}` : ''}
                  </span>
                </div>
              </div>
              {it.selected && (
                <div className="pscan__meal-controls">
                  <label className="pscan__grams">
                    <input
                      type="number"
                      className="ui-input"
                      inputMode="numeric"
                      min={1}
                      max={3000}
                      value={draftGrams[it.id] ?? String(it.grams)}
                      aria-label={`${it.name} (${t('scanner.grams')})`}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setDraftGrams((d) => ({ ...d, [it.id]: raw }));
                        const g = Number(raw);
                        if (raw.trim() !== '' && Number.isFinite(g) && g > 0) {
                          updateItem(it.id, (x) => scaleMealItem(x, g));
                        }
                      }}
                      onBlur={() => {
                        setDraftGrams((d) => {
                          if (!(it.id in d)) return d;
                          const next = { ...d };
                          delete next[it.id];
                          return next;
                        });
                      }}
                    />
                    <span>{t('scanner.grams')}</span>
                  </label>
                  <div className="pscan__scale-btns">
                    {[0.75, 1.25].map((m) => (
                      <button
                        key={m}
                        type="button"
                        className="pscan__mini-btn"
                        onClick={() => {
                          setDraftGrams((d) => {
                            if (!(it.id in d)) return d;
                            const next = { ...d };
                            delete next[it.id];
                            return next;
                          });
                          updateItem(it.id, (x) => scaleMealItem(x, x.grams * m));
                        }}
                      >
                        {m === 0.75 ? '−25%' : '+25%'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {it.selected && (
                <>
                  <Disclosure
                    open={Boolean(openMicros[it.id])}
                    onToggle={() => setOpenMicros((m) => ({ ...m, [it.id]: !m[it.id] }))}
                    testId={`meal-micros-toggle-${it.id}`}
                  >
                    {t('food.nutrients')}
                  </Disclosure>
                  {openMicros[it.id] && (
                    <NutrientEditor
                      values={itemMicros(it)}
                      onChange={(next) => updateItem(it.id, (x) => applyItemMicros(x, next))}
                      testIdPrefix={`meal-micros-${it.id}`}
                    />
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {err && <p className="pscan__err" role="alert">{err}</p>}

      <div className="sheet__actions">
        <Button type="submit" variant="primary" block disabled={!totals.count || saving} data-testid="pscan-meal-save">
          <Check className="nav-icon" aria-hidden="true" />
          {saving ? t('scanner.saving') : t('scanner.mealLogBtn', { kcal: totals.kcal })}
        </Button>
      </div>
    </form>
  );
}
