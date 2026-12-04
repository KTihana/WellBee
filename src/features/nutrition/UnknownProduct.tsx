import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui';
import { cacheProduct } from '../../lib/barcode/cache.ts';
import { productToFood, type ProductDraft } from '../../lib/barcode/product.ts';
import type { Food, NutrientKey } from '../../lib/foods';
import './strings.ts';
import './scanStrings.ts';

const FIELDS: { key: NutrientKey; label: string }[] = [
  { key: 'kcal', label: 'food.kcal' }, { key: 'protein', label: 'food.nutrient.protein' }, { key: 'carbs', label: 'food.nutrient.carbs' }, { key: 'fat', label: 'food.nutrient.fat' },
];

/** Number from a text box (comma or dot); undefined when empty or not a sensible amount, so unknown stays unknown, never 0. */
export function parseAmount(s: string): number | undefined {
  const n = Number(s.trim().replace(',', '.'));
  return s.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 10000 ? n : undefined;
}

/** A barcode nobody knows: name it (the only required field) and add kcal / protein / carbs / fat per 100 g if she has them. Saved on this device. */
export default function UnknownProduct({ code, offline, onSaved }: { code: string; offline: boolean; onSaved: (food: Food) => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [vals, setVals] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const nutrients: ProductDraft['nutrients'] = {};
    for (const f of FIELDS) { const v = parseAmount(vals[f.key] ?? ''); if (v !== undefined) nutrients[f.key] = v; }
    setBusy(true);
    const draft: ProductDraft = { code, name: name.trim(), nutrients, source: 'manual' };
    try { await cacheProduct(draft); } catch { /* the food still works for this log */ }
    onSaved(productToFood(draft));
  };
  return (
    <form className="unknown" data-testid="unknown-product" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void save(); }}>
      <p className="ui-muted unknown__code">{code}{offline ? ` · ${t('food.scan.offline')}` : ''}</p>
      <div className="field">
        <label htmlFor="unk-name" className="field__label">{t('food.scan.newName')}</label>
        <input id="unk-name" className="ui-input field__input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" data-testid="unknown-name" />
      </div>
      <div className="ui-muted">{t('food.scan.per100')}</div>
      <div className="unknown__grid">
        {FIELDS.map((f) => (
          <div className="field" key={f.key}>
            <label htmlFor={`unk-${f.key}`} className="field__label">{t(f.label)}</label>
            <input id={`unk-${f.key}`} className="ui-input field__input" inputMode="decimal" autoComplete="off" value={vals[f.key] ?? ''}
              onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} data-testid={`unknown-${f.key}`} />
          </div>
        ))}
      </div>
      <Button variant="primary" block type="submit" disabled={!name.trim() || busy} data-testid="unknown-save">{t('food.scan.save')}</Button>
    </form>
  );
}
