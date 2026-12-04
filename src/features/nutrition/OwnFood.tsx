import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Disclosure, Segmented } from '../../components/ui';
import { DEFAULT_PORTION_G, OWN_NAME_MAX, ownValid, type OwnFoodInput } from './ownFood.ts';
import './strings.ts';
import './diaryStrings.ts';
import './foodFitStrings.ts';

interface Props { initialName: string; mealName: string; onAdd: (i: OwnFoodInput) => void }
const num = (v: string): number | null => (v.trim() === '' ? null : Number(v.replace(',', '.')));

/** "No match" > Add yourself: the name (prefilled from the search) and calories are required; protein, carbs and fat are optional behind More. Per portion or per 100 g. */
export default function OwnFood({ initialName, mealName, onAdd }: Props) {
  const { t } = useTranslation();
  const [name, setName] = useState(initialName);
  const [kcal, setKcal] = useState('');
  const [basis, setBasis] = useState<OwnFoodInput['basis']>('portion');
  const [portion, setPortion] = useState(String(DEFAULT_PORTION_G));
  const [more, setMore] = useState(false);
  const [g, setG] = useState({ protein: '', carbs: '', fat: '' });
  const input: OwnFoodInput = { name, kcal: Number(kcal), protein: num(g.protein), carbs: num(g.carbs), fat: num(g.fat), basis, portionG: Number(portion) };
  const ok = kcal.trim() !== '' && ownValid(input);
  return (
    <form className="quickcal" onSubmit={(e) => { e.preventDefault(); if (ok) onAdd(input); }} data-testid="own-food">
      <div className="field">
        <label htmlFor="own-name" className="field__label">{t('food.quick.name')}</label>
        <input id="own-name" className="ui-input field__input" type="text" maxLength={OWN_NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" data-testid="own-name" />
      </div>
      <div className="field">
        <label htmlFor="own-kcal" className="field__label">{t('food.quick.kcal')}</label>
        <input id="own-kcal" className="ui-input field__input" type="number" inputMode="numeric" min={1} step={1} value={kcal} autoFocus data-autofocus onChange={(e) => setKcal(e.target.value)} data-testid="own-kcal" />
      </div>
      <Segmented label={t('food.own.basis')} value={basis} onChange={setBasis} testId="own-basis" options={[{ value: 'portion', label: t('food.own.portion') }, { value: 'per100', label: t('food.own.per100') }]} />
      {basis === 'portion' && (
        <div className="field">
          <label htmlFor="own-portion" className="field__label">{t('food.own.portionG')}</label>
          <input id="own-portion" className="ui-input field__input" type="number" inputMode="decimal" min={1} step="any" value={portion} onChange={(e) => setPortion(e.target.value)} data-testid="own-portion" />
        </div>
      )}
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="own-more">{more ? t('log.less') : t('log.more')}</Disclosure>
      {more && (
        <div className="sheet__extra" data-testid="own-extra">
          {(['protein', 'carbs', 'fat'] as const).map((k) => (
            <div className="field" key={k}>
              <label htmlFor={`own-${k}`} className="field__label">{t(`food.quick.${k}`)} <span className="ui-muted">({t('food.optional')})</span></label>
              <input id={`own-${k}`} className="ui-input field__input" type="number" inputMode="decimal" min={0} step="any" value={g[k]} onChange={(e) => setG({ ...g, [k]: e.target.value })} data-testid={`own-${k}`} />
            </div>
          ))}
        </div>
      )}
      <Button type="submit" variant="primary" block disabled={!ok} data-testid="own-add">{t('food.quick.add', { meal: mealName })}</Button>
    </form>
  );
}
