import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Card, Disclosure, FavoriteStar, Segmented, SeeLink, SortableStack } from '../../components/ui';
import { useLog } from '../../lib/log';
import { dayKeyOf } from '../nutrition/diary.ts';
import { useFavourites } from '../nutrition/favourites.ts';
import { useNow } from '../today/useNow';
import { cookWithWhatYouHave, type RecipeMatch, type Stock } from '../../lib/recipes/match.ts';
import type { RecipeView } from '../../lib/recipes/types.ts';
import type { PerServing } from '../../lib/recipes/compute.ts';
import { FreshBadge } from '../inventory/FreshBadge.tsx';
import { addMissing } from './actions.ts';
import { mineToView, useNutrition, useRecipeViews } from './load.ts';
import RecipeForm, { type RecipeDraft } from './RecipeForm.tsx';
import RecipeSheet from './RecipeSheet.tsx';
import { SeasonalCard } from './SeasonalCard.tsx';
import { ForYouCard } from './ForYouCard.tsx';
import './strings.ts';
import '../nutrition/foodFitStrings.ts';
import '../inventory/strings.ts';

/** The recipe list opens with this many; the rest is one tap away. */
const SHOWN = 8;
type Filter = 'all' | 'fav' | 'whole' | 'mine';

function Meta({ r, n, t }: { r: RecipeView; n?: PerServing; t: (k: string, o?: Record<string, unknown>) => string }) {
  return <>{r.minutes ? `${t('rec.min', { count: r.minutes })} · ` : ''}{n ? t('rec.perServing', { kcal: n.kcal, protein: n.protein }) : t('rec.servings', { count: r.servings })}</>;
}

export default function RecipesPage() {
  const { t: tr, i18n } = useTranslation();
  const t = tr as unknown as (k: string, o?: Record<string, unknown>) => string;
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const now = useNow();
  const today = dayKeyOf(now);
  const { all, log } = useRecipeViews(lang);
  const inv = useLog('inventory');
  const favs = useFavourites();
  const nutri = useNutrition(all);
  const [filter, setFilter] = useState<Filter>('all');
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<RecipeView | null>(null);
  const [form, setForm] = useState<{ recipe: RecipeView | null } | null>(null);
  const [params, setParams] = useSearchParams();
  const wanted = params.get('open');
  useEffect(() => { // search result: ?open=<recipe id>
    if (!wanted) return;
    const r = all.find((x) => x.id === wanted);
    if (r) { setOpen(r); setParams({}, { replace: true }); }
  }, [wanted, all, setParams]);

  const stock: Stock[] = useMemo(() => inv.items.filter((i) => i.kind === 'food').map((i) => ({ name: i.name, priceId: i.priceId, expiry: i.expiry })), [inv.items]);
  const cook = useMemo(() => cookWithWhatYouHave(all, stock, today), [all, stock, today]);
  const list = useMemo(() => {
    const isFav = (r: RecipeView) => favs.ids.includes(`recipe:${r.id}`);
    const inFilter = (r: RecipeView) => filter === 'all' || (filter === 'fav' ? isFav(r) : filter === 'mine' ? r.source === 'mine' : !!r.wholeFood);
    return all.filter(inFilter).sort((a, b) => Number(b.source === 'mine') - Number(a.source === 'mine'));
  }, [all, filter, favs.ids]);

  const save = async (d: RecipeDraft) => {
    const p = (await import('../../lib/recipes/compute.ts')).perServing(d.ings.map((i) => ({ food: i.food, grams: i.grams })), d.servings);
    const nutrientsPerServing = Object.fromEntries(Object.entries(p.nutrients).filter(([, v]) => v != null)) as Record<string, number>;
    const body = {
      name: d.name, servings: d.servings, steps: d.steps, tags: [], favourite: false, nutrientsPerServing, kcalPerServing: p.kcal,
      ingredients: d.ings.map((i) => ({ name: i.name, foodRef: i.food.id, priceId: i.food.priceId ?? undefined, grams: i.grams })),
    };
    setForm(null);
    if (d.id) await log.update(d.id, body, t('rec.saved', { name: d.name }));
    else { const r = await log.create(body, t('rec.saved', { name: d.name })); if (r) setOpen(mineToView(r)); }
  };

  const row = (m: RecipeMatch, almost: boolean) => {
    const r = m.recipe;
    return (
      <li key={r.id} className="rec-row" data-testid={almost ? 'cook-almost' : 'cook-ready'}>
        <button type="button" className="inv-row__main" onClick={() => setOpen(r)} aria-label={t('rec.open', { name: r.name })}>
          <span className="inv-row__name">{r.name}</span>
          <span className="inv-row__sub"><Meta r={r} n={nutri.get(r.id)} t={t} /></span>
          {m.soon.length > 0 && <span className="inv-row__sub"><FreshBadge state="soon" /><span>{t('rec.soonUse', { names: [...new Set(m.soon)].join(', ').toLowerCase() })}</span></span>}
          {almost && <span className="inv-row__sub">{t('rec.missing', { names: m.missing.map((i) => i.name.toLowerCase()).join(', ') })}</span>}
        </button>
        {almost && <Button size="sm" onClick={() => void addMissing(m.missing.map((i) => ({ name: i.name, priceId: i.priceId })))} data-testid="cook-add"><Plus className="nav-icon" aria-hidden="true" />{t('rec.addToList')}</Button>}
      </li>
    );
  };

  return (
    <>
      <SortableStack pageId="recipes" testId="recipes" className="rec" items={[
        { id: 'cook', node: (
      <Card className="ui-stack" data-slot="1" data-testid="cook">
        <div className="ui-card__title">{t('rec.cook')}</div>
        {cook.ready.length === 0 && cook.almost.length === 0 && <><p className="ui-muted inv__none" data-testid="cook-none">{t('rec.cookNone')}</p><SeeLink to="/nutrition/inventory" data-testid="cook-inventory">{t('inv.nudgeTo')}</SeeLink></>}
        {cook.ready.length > 0 && <><p className="rec__sub">{t('rec.ready')}</p><ul className="inv__list">{cook.ready.map((m) => row(m, false))}</ul></>}
        {cook.almost.length > 0 && <><p className="rec__sub">{t('rec.almost')}</p><ul className="inv__list">{cook.almost.map((m) => row(m, true))}</ul></>}
      </Card>) },
        { id: 'foryou', node: <ForYouCard recipes={all} per={nutri} today={today} onOpen={setOpen} /> },
        { id: 'seasonal', node: <SeasonalCard month={now.getMonth() + 1} /> },
        { id: 'all', node: (
      <Card className="ui-stack" data-slot="4" data-testid="all-recipes">
        <div className="inv__head">
          <div className="ui-card__title">{t('rec.all')}</div>
          <Button size="sm" onClick={() => setForm({ recipe: null })} data-testid="rec-new"><Plus className="nav-icon" aria-hidden="true" />{t('rec.new')}</Button>
        </div>
        <Segmented label={t('rec.filterLabel')} value={filter} onChange={(f) => { setFilter(f); setShowAll(false); }} options={(['all', 'fav', 'whole', 'mine'] as const).map((f) => ({ value: f, label: t(`rec.f${f[0]!.toUpperCase()}${f.slice(1)}`), testId: `rf-${f}` }))} />
        {list.length === 0 && <p className="ui-muted inv__none" data-testid="rec-none">{t(filter === 'fav' ? 'rec.noFav' : 'rec.none')}</p>}
        <ul className="inv__list">
          {(showAll ? list : list.slice(0, SHOWN)).map((r) => (
            <li key={r.id} className="rec-row" data-testid="recipe-row">
              <button type="button" className="inv-row__main" onClick={() => setOpen(r)} aria-label={t('rec.open', { name: r.name })}>
                <span className="inv-row__name rec-name">{r.name}</span>
                <span className="inv-row__sub"><Meta r={r} n={nutri.get(r.id)} t={t} />{r.source === 'mine' ? ` · ${t('rec.mine')}` : ''}</span>
              </button>
              <FavoriteStar on={favs.ids.includes(`recipe:${r.id}`)} onToggle={() => void favs.toggle(`recipe:${r.id}`)} testId="rec-row-fav" />
            </li>
          ))}
        </ul>
        {list.length > SHOWN && <Disclosure open={showAll} onToggle={() => setShowAll(!showAll)} testId="rec-show-all">{showAll ? t('rec.showFewer') : t('rec.showAll', { count: list.length })}</Disclosure>}
      </Card>) },
      ]} />

      <RecipeSheet recipe={open} stock={stock} onClose={() => setOpen(null)}
        onEdit={(r) => { setOpen(null); setForm({ recipe: r }); }} /* starters open as a copy */ onRemove={(r) => { setOpen(null); void log.remove(r.id, t('rec.removed', { name: r.name })); }} />
      <RecipeForm open={!!form} recipe={form?.recipe ?? null} onClose={() => setForm(null)} onSave={(d) => void save(d)} />
    </>
  );
}
