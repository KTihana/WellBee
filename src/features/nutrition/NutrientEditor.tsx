import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { NUTRIENT_UNITS, type NutrientKey } from '../../lib/foods/types.ts';
import type { FoodNutrients } from '../../lib/db/entities.ts';
import type { Target } from './targets.ts';
import './strings.ts';

export const EDITABLE_NUTRIENTS: readonly NutrientKey[] = [
  'fibre', 'satFat', 'sugars', 'ala',
  'fe', 'ca', 'mg', 'zn', 'k', 'na', 'se', 'i',
  'b12', 'folate', 'vitD', 'vitC', 'vitA', 'vitE', 'vitK', 'choline',
];

const unitLabel = (k: NutrientKey) => (NUTRIENT_UNITS[k] === 'ug' ? '\u00b5g' : NUTRIENT_UNITS[k]);
const fmtVal = (v: number) => (v >= 10 ? String(Math.round(v * 10) / 10) : String(Math.round(v * 100) / 100));

interface Props {
  values: FoodNutrients;
  onChange: (next: FoodNutrients) => void;
  targets?: Partial<Record<NutrientKey, Target>>;
  keys?: readonly NutrientKey[];
  testIdPrefix?: string;
}

/** Shared editable list + "+ Add vitamin or mineral" picker for logged meals and AI meal reviews. */
export function NutrientEditor({
  values,
  onChange,
  targets,
  keys = EDITABLE_NUTRIENTS,
  testIdPrefix = 'nutrient-edit',
}: Props) {
  const { t } = useTranslation();
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const activeKeys = keys.filter((k) => values[k] != null);
  const availableKeys = keys.filter((k) => values[k] == null);

  const setKey = (k: NutrientKey, val: number | null) => {
    const next: FoodNutrients = { ...values };
    if (val == null) delete next[k];
    else next[k] = val;
    onChange(next);
  };

  return (
    <div className="nutrient-edit" data-testid={testIdPrefix}>
      {activeKeys.length > 0 && (
        <ul className="nutrient-edit__list">
          {activeKeys.map((k) => {
            const raw = values[k];
            const val = raw ?? 0;
            const unit = unitLabel(k);
            const tgt = targets?.[k];
            const pct = tgt && tgt.amount > 0 && val > 0 ? Math.round((val / tgt.amount) * 100) : null;
            return (
              <li key={k} className="nutrient-edit__row" data-testid={`${testIdPrefix}-row-${k}`}>
                <span className="nutrient-edit__name">
                  {t(`food.nutrient.${k}`)}
                  {pct != null && pct > 0 && <span className="nutrient-edit__pct">({pct}%)</span>}
                </span>
                <span className="nutrient-edit__ctrl">
                  <input
                    type="number"
                    className="ui-input nutrient-edit__input"
                    inputMode="decimal"
                    min={0}
                    step="any"
                    value={drafts[k] ?? (raw != null && raw > 0 ? fmtVal(raw) : '')}
                    placeholder="0"
                    aria-label={`${t(`food.nutrient.${k}`)} (${unit})`}
                    data-testid={`${testIdPrefix}-input-${k}`}
                    onChange={(ev) => {
                      const s = ev.target.value;
                      setDrafts((d) => ({ ...d, [k]: s }));
                      if (s.trim() === '') {
                        setKey(k, 0);
                        return;
                      }
                      const n = Number(s.replace(',', '.'));
                      if (Number.isFinite(n) && n >= 0) setKey(k, n);
                    }}
                    onBlur={() => {
                      setDrafts((d) => {
                        if (!(k in d)) return d;
                        const next = { ...d };
                        delete next[k];
                        return next;
                      });
                    }}
                  />
                  <span className="nutrient-edit__unit">{unit}</span>
                </span>
                <button
                  type="button"
                  className="nutrient-edit__rm"
                  aria-label={t('food.removeNutrient', { name: t(`food.nutrient.${k}`) })}
                  data-testid={`${testIdPrefix}-rm-${k}`}
                  onClick={() => {
                    setDrafts((d) => {
                      if (!(k in d)) return d;
                      const next = { ...d };
                      delete next[k];
                      return next;
                    });
                    setKey(k, null);
                  }}
                >
                  <X className="nav-icon" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {availableKeys.length > 0 && (
        <select
          className="ui-input nutrient-edit__add"
          value=""
          aria-label={t('food.addNutrient')}
          data-testid={`${testIdPrefix}-add`}
          onChange={(ev) => {
            const k = ev.target.value as NutrientKey;
            if (!k) return;
            setDrafts((d) => ({ ...d, [k]: '' }));
            setKey(k, 0);
          }}
        >
          <option value="">{t('food.addNutrient')}</option>
          {availableKeys.map((k) => (
            <option key={k} value={k}>
              {t(`food.nutrient.${k}`)} ({unitLabel(k)})
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
