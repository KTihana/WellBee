import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Minus, Pencil, Plus, ShoppingBasket } from 'lucide-react';
import { Button, CloseButton, Disclosure, FavoriteStar, RemoveButton } from '../../components/ui';
import { useFavourites } from '../nutrition/favourites.ts';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { activeFlags, flagsHit } from '../../lib/recipes/dnaFlags.ts';
import { matchRecipe, type Stock } from '../../lib/recipes/match.ts';
import { type PerServing } from '../../lib/recipes/compute.ts';
import type { RecipeView } from '../../lib/recipes/types.ts';
import { dayKeyOf } from '../nutrition/diary.ts';
import { DnaFlagLine } from './DnaFlagLine.tsx';
import { addMissing, logRecipe } from './actions.ts';
import { nutritionOf, resolveAll, type Resolved } from './load.ts';
import './strings.ts';

interface Props { recipe: RecipeView | null; stock: Stock[]; onClose: () => void; onEdit: (r: RecipeView) => void; onRemove: (r: RecipeView) => void }

/** The recipe view: ingredients (at home or missing), steps, Log to Diary, missing to the shopping list, favourite. */
export default function RecipeSheet({ recipe, stock, onClose, onEdit, onRemove }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (recipe && !d.open) d.showModal();
    if (!recipe && d.open) d.close();
  }, [recipe]);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="rec-title" onClose={onClose} onClick={(ev) => { if (ev.target === ref.current) onClose(); }} data-testid="recipe-sheet">
      {recipe && <View key={recipe.id} recipe={recipe} stock={stock} onClose={onClose} onEdit={onEdit} onRemove={onRemove} />}
    </dialog>
  );
}

function View({ recipe, stock, onClose, onEdit, onRemove }: Omit<Props, 'recipe'> & { recipe: RecipeView }) {
  const { t } = useTranslation();
  const favs = useFavourites();
  const profile = useDnaTargetProfile();
  const [rs, setRs] = useState<Resolved[] | null>(null);
  const [portions, setPortions] = useState(1);
  const [more, setMore] = useState(false);
  useEffect(() => { let a = true; void resolveAll(recipe).then((x) => { if (a) setRs(x); }); return () => { a = false; }; }, [recipe]);
  const m = useMemo(() => matchRecipe(recipe, stock, dayKeyOf()), [recipe, stock]);
  const p: PerServing | null = useMemo(() => (rs ? nutritionOf(rs, recipe.servings) : null), [rs, recipe.servings]);
  const flags = useMemo(() => flagsHit((rs ?? []).map((x) => ({ name: x.ing.name, category: x.food?.category })), activeFlags(profile)), [rs, profile]);
  const key = `recipe:${recipe.id}`;
  const fav = favs.ids.includes(key);
  const missingSet = new Set(m.missing);

  return (
    <div className="sheet__body">
      <div className="sheet__head">
        <h2 id="rec-title" className="ui-card__title entry-form__title">{recipe.name}</h2>
        <div className="rec-act">
          <FavoriteStar on={fav} onToggle={() => void favs.toggle(key)} testId="rec-fav" />
          <CloseButton onClick={onClose} />
        </div>
      </div>
      <p className="ui-muted inv__none" data-testid="rec-meta">
        {recipe.minutes ? `${t('rec.min', { count: recipe.minutes })} · ` : ''}{t('rec.servings', { count: recipe.servings })}
        {p ? <><br />{t('rec.perServingFull', { kcal: p.kcal, protein: p.protein, carbs: p.carbs, fat: p.fat })}</> : null}
      </p>
      {p?.incomplete && <p className="ui-muted inv__none">{t('rec.incomplete')}</p>}
      {(recipe.wholeFood || (recipe.groups?.length ?? 0) > 0) && (
        <div className="ui-chips rec-groups" data-testid="rec-groups">
          {recipe.wholeFood && <span className="fresh" data-testid="rec-wf">{t('rec.wholeFull')}</span>}
          {recipe.groups?.map((g) => <span key={g} className="rec-group">{t(`rec.g.${g}`)}</span>)}
        </div>
      )}
      {recipe.source === 'mine' && <DnaFlagLine flags={flags} />}

      <div className="ui-stack">
        <div className="ui-card__title">{t('rec.ingredients')}</div>
        <ul className="inv__list" data-testid="rec-ings">
          {recipe.ingredients.map((i, k) => {
            const need = missingSet.has(i);
            const Icon = need ? Plus : Check;
            return (
              <li key={k} className="rec-ing" data-testid="rec-ing" data-have={need ? 'no' : 'yes'}>
                <span>{i.name} · {Math.round(i.grams)} g</span>
                {!i.staple && <span className="rec-ing__mark"><Icon className="nav-icon" aria-hidden="true" />{t(need ? 'rec.need' : 'rec.have')}</span>}
              </li>
            );
          })}
        </ul>
        {m.missing.length > 0 && (
          <Button onClick={() => void addMissing(m.missing.map((i) => ({ name: i.name, priceId: i.priceId })))} data-testid="rec-add-missing"><ShoppingBasket className="nav-icon" aria-hidden="true" />{t('rec.addMissing', { count: m.missing.length })}</Button>
        )}
      </div>

      {recipe.steps.length > 0 && (
        <div className="ui-stack">
          <div className="ui-card__title">{t('rec.steps')}</div>
          <ol className="rec-steps" data-testid="rec-steps">{recipe.steps.map((s, k) => <li key={k}>{s}</li>)}</ol>
        </div>
      )}

      <div className="rec-act">
        <div className="stepper stepper--fit" role="group" aria-label={t('rec.portions')}>
          <button type="button" className="stepper__btn" aria-label="-1" disabled={portions <= 1} onClick={() => setPortions(portions - 1)} data-testid="rec-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
          <span className="stepper__val" style={{ display: 'grid', placeItems: 'center' }} data-testid="rec-portions">{portions}</span>
          <button type="button" className="stepper__btn" aria-label="+1" disabled={portions >= 9} onClick={() => setPortions(portions + 1)} data-testid="rec-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
        </div>
        <Button variant="primary" disabled={!p} onClick={() => { if (p) { void logRecipe(recipe, p, portions); onClose(); } }} data-testid="rec-log">{t('rec.log')}</Button>
      </div>

      <Disclosure open={more} onToggle={() => setMore(!more)}>{more ? t('rec.less') : t('log.more')}</Disclosure>
      {more && (
        <div className="sheet__actions">
          {recipe.source === 'mine' && <RemoveButton onClick={() => onRemove(recipe)} data-testid="rec-remove" />}
          <Button className="sheet__save" onClick={() => onEdit(recipe)} data-testid={recipe.source === 'mine' ? 'rec-edit' : 'rec-copy'}><Pencil className="nav-icon" aria-hidden="true" />{t(recipe.source === 'mine' ? 'rec.edit' : 'rec.editCopy')}</Button>
        </div>
      )}
    </div>
  );
}
