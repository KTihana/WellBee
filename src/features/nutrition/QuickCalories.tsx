import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Disclosure } from '../../components/ui';
import { QUICK_G_MAX, QUICK_KCAL_MAX, QUICK_NAME_MAX, quickValid, type QuickInput } from './quickAdd.ts';
import './diaryStrings.ts';

interface Props { mealName: string; onAdd: (q: QuickInput) => void; /** the search text, so "No match" > Just calories starts with the name filled in */ initialName?: string }
const num = (v: string): number | null => (v.trim() === '' ? null : Number(v.replace(',', '.')));

/** "Just calories": one required number. Name and protein / carbs / fat are optional, behind More. */
export default function QuickCalories({ mealName, onAdd, initialName = '' }: Props) {
  const { t } = useTranslation();
  const [kcal, setKcal] = useState('');
  const [more, setMore] = useState(!!initialName.trim());
  const [name, setName] = useState(initialName.trim().slice(0, QUICK_NAME_MAX));
  const [g, setG] = useState({ protein: '', carbs: '', fat: '' });
  const q: QuickInput = { kcal: Number(kcal), name, protein: num(g.protein), carbs: num(g.carbs), fat: num(g.fat) };
  const ok = kcal.trim() !== '' && quickValid(q);
  const submit = (e: React.FormEvent) => { e.preventDefault(); if (ok) onAdd(q); };
  return (
    <form className="quickcal" onSubmit={submit} data-testid="quick-cal">
      <div className="field">
        <label htmlFor="quick-kcal" className="field__label">{t('food.quick.kcal')}</label>
        <input id="quick-kcal" className="ui-input field__input" type="number" inputMode="numeric" min={1} max={QUICK_KCAL_MAX} step={1} value={kcal} autoFocus data-autofocus
          onChange={(e) => setKcal(e.target.value)} data-testid="quick-kcal" />
      </div>
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="quick-more">{more ? t('log.less') : t('log.more')}</Disclosure>
      {more && (
        <div className="sheet__extra" data-testid="quick-extra">
          <div className="field">
            <label htmlFor="quick-name" className="field__label">{t('food.quick.name')} <span className="ui-muted">({t('food.optional')})</span></label>
            <input id="quick-name" className="ui-input field__input" type="text" maxLength={60} placeholder={t('food.quick.namePh')} value={name} onChange={(e) => setName(e.target.value)} data-testid="quick-name" />
          </div>
          {(['protein', 'carbs', 'fat'] as const).map((k) => (
            <div className="field" key={k}>
              <label htmlFor={`quick-${k}`} className="field__label">{t(`food.quick.${k}`)} <span className="ui-muted">({t('food.optional')})</span></label>
              <input id={`quick-${k}`} className="ui-input field__input" type="number" inputMode="decimal" min={0} max={QUICK_G_MAX} step="any" value={g[k]} onChange={(e) => setG({ ...g, [k]: e.target.value })} data-testid={`quick-${k}`} />
            </div>
          ))}
        </div>
      )}
      <Button type="submit" variant="primary" block disabled={!ok} data-testid="quick-add">{t('food.quick.add', { meal: mealName })}</Button>
    </form>
  );
}
