import { useTranslation } from 'react-i18next';
import { DnaBadge } from '../../components/ui';
import { NUTRIENT_UNITS, type NutrientKey } from '../../lib/foods/types.ts';
import type { DnaAdjust } from '../../lib/dna/resolve.ts';
import type { DnaProfile } from '../../lib/dna/types.ts';
import { dnaChangeFor } from '../dna/changeFor.ts';
import type { dayTotals } from './diary.ts';
import type { Target } from './targets.ts';
import { focusOrder } from './vegFocus.ts';
import './strings.ts';
import './foodFitStrings.ts';

export const fmtG = (v: number) => String(Math.round(v));
const fmt = (v: number) => (v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10));
/** Under "Nutrients": everything except energy, protein, carbs and fat, which the summary already shows. */
const LIST: NutrientKey[] = ['fibre', 'satFat', 'sugars', 'ala', 'fe', 'ca', 'mg', 'zn', 'k', 'na', 'se', 'i', 'b12', 'folate', 'vitD', 'vitC', 'vitA', 'vitE', 'vitK', 'choline'];

/** The micronutrient list with targets: one day's totals (Nutrition summary, Today) or averages over a range (history Details). */
export function NutrientList({ totals, targets, dna, profile, veg = false }: { totals: ReturnType<typeof dayTotals>; targets: Partial<Record<NutrientKey, Target>>; dna: Partial<Record<NutrientKey, DnaAdjust>>; profile: DnaProfile | null; /** vegetarian focus: iron, B12, zinc, omega-3 (ALA) and calcium first */ veg?: boolean }) {
  const { t } = useTranslation();
  const all: NutrientKey[] = dna.caffeine ? [...LIST, 'caffeine'] : LIST;
  const { focus, rest } = focusOrder(all, veg);
  const list: NutrientKey[] = [...focus, ...rest];
  const anyIncomplete = list.some((k) => k !== 'i' && totals.totals[k] != null && totals.unknownCount[k] > 0);
  return (
    <div className="nutrients" data-testid="nutrients">
      <ul className="nutrients__list">
        {list.map((k, i) => {
          const v = totals.totals[k];
          const unit = NUTRIENT_UNITS[k] === 'ug' ? '\u00b5g' : NUTRIENT_UNITS[k];
          const f = unit === 'g' && k !== 'ala' ? fmtG : fmt;
          const target = targets[k];
          const incomplete = k !== 'i' && v != null && totals.unknownCount[k] > 0;
          const pct = v != null && target ? Math.min(100, (v / target.amount) * 100) : 0;
          return (
            <li key={k} className="nutrients__row" data-testid={`nutrient-${k}`} data-focus={i < focus.length || undefined}>
              <span className="nutrients__name">{t(`food.nutrient.${k}`)}{dna[k] && <DnaBadge markers={dnaChangeFor(profile, dna[k].targetKey)} from={`${f(dna[k].baseline)} ${unit}`} to={`${f(dna[k].amount)} ${unit}`} />}</span>
              <span className="nutrients__val">
                {k === 'i' && (v == null || v === 0) ? <span className="ui-muted">{t('food.notTracked')}</span>
                  : v == null ? <span className="ui-muted" aria-label={t('food.unknown')}>{'\u2013'}</span>
                  : <>{`${f(v)}${incomplete ? '+' : ''}${target ? ` / ${target.kind === 'max' ? `${t('food.max')} ` : ''}${f(target.amount)}` : ''}\u00a0${unit}`}</>}
              </span>
              {target && (k !== 'i' || (v != null && v > 0)) && v != null && <div className="ui-progress nutrients__bar" aria-hidden="true"><span style={{ width: `${pct}%` }} /></div>}
            </li>
          );
        })}
      </ul>
      {totals.estimated > 0 && <p className="ui-muted" data-testid="estimated-line">{t('food.estimatedMeals', { count: totals.estimated })}</p>}
      {anyIncomplete && <p className="ui-muted">{t('food.partialNote')}</p>}
      <p className="ui-muted">{t('food.nutrientsNote')}</p>
    </div>
  );
}
