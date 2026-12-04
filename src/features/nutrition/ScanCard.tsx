import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { dietOf, dietRules } from '../../lib/diet.ts';
import { useProfile } from '../setup/profileStore.ts';
import { Disclosure } from '../../components/ui';
import type { Food } from '../../lib/foods';
import './scanStrings.ts';

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Under the product name on the portion step: what it has per 100 g, and a gentle "May not be vegetarian" with its reason. */
export default function ScanCard({ food }: { food: Food }) {
  const { t } = useTranslation();
  const [why, setWhy] = useState(false);
  const n = food.nutrients;
  const parts = [
    n.protein != null ? `${r1(n.protein)} g ${t('food.nutrient.protein').toLowerCase()}` : null,
    n.carbs != null ? `${r1(n.carbs)} g ${t('food.nutrient.carbs').toLowerCase()}` : null,
    n.fat != null ? `${r1(n.fat)} g ${t('food.nutrient.fat').toLowerCase()}` : null,
  ].filter(Boolean);
  const rules = dietRules(dietOf(useProfile((s) => s.profile)));
  // gelatin, carmine, rennet and other animal ingredients matter unless she eats everything
  const doubt = rules.noMeat ? food.tags.find((x) => x.startsWith('veg-doubt-'))?.slice('veg-doubt-'.length) : undefined;
  return (
    <div className="scancard" data-testid="scan-card">
      <p className="ui-muted scancard__line" data-testid="scan-per100">{t('food.sheet.per100', { kcal: n.kcal == null ? '?' : Math.round(n.kcal) })}{parts.length > 0 && <><br />{parts.join(' · ')}</>}</p>
      {doubt && (
        <div className="scancard__veg" data-testid="scan-veg">
          <span className="scancard__vegtext">{t('food.scan.veg')}</span>
          <Disclosure open={why} onToggle={() => setWhy(!why)} testId="scan-veg-why">{t('food.scan.why')}</Disclosure>
        </div>
      )}
      {doubt && why && <p className="ui-muted scancard__line" data-testid="scan-veg-text">{t(`food.scan.vegWhy.${doubt}`)}</p>}
    </div>
  );
}
