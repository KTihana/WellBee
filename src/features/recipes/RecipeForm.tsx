import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '../../i18n';
import { ToastHost } from '../../components/log/ToastHost.tsx';
import { Minus, Plus, Search, Trash2 } from 'lucide-react';
import { Button, CloseButton, Disclosure } from '../../components/ui';
import { TOAST_MS, useToast } from '../../lib/log';
import { getFoodForPriceId, search, type Food } from '../../lib/foods';
import { matchFood } from '../../lib/inventory/shelfLife.ts';
import { perServing } from '../../lib/recipes/compute.ts';
import { gramsFrom, parseRecipeText, type ParsedIngredient } from '../../lib/recipes/paste.ts';
import type { RecipeView } from '../../lib/recipes/types.ts';
import { defaultGrams, displayFood, foodName } from '../nutrition/foodEntry.ts';
import { pieceInfo } from '../nutrition/pieces.ts';
import { resolveAll } from './load.ts';
import './strings.ts';

export interface FormIng { key: number; name: string; grams: string; food: Food }
/** A pasted ingredient with no food yet: tap Find to search for it. */
interface Todo { key: number; name: string; grams?: number }
export interface RecipeDraft { id?: string; name: string; servings: number; ings: { name: string; grams: number; food: Food }[]; steps: string[] }
interface Props { open: boolean; recipe: RecipeView | null; onClose: () => void; onSave: (d: RecipeDraft) => void }

let seq = 0;
/** Remove a sub-item from a form list with the shared "removed" toast; Undo puts it back where it was. */
function removeWithUndo<T extends { key: number }>(name: string, at: number, item: T, set: (f: (l: T[]) => T[]) => void) {
  set((l) => l.filter((x) => x.key !== item.key));
  useToast.getState().show(i18n.t('rec.removed', { name }) as string, {
    expiresAt: Date.now() + TOAST_MS,
    undo: async () => { set((l) => (l.some((x) => x.key === item.key) ? l : [...l.slice(0, at), item, ...l.slice(at)])); return true; },
  });
}
/** Best-effort food for a typed name: the Inventory matcher (price-foods) first, then the food search. */
async function findFood(name: string): Promise<Food | null> {
  const m = matchFood(name);
  if (m) { const f = await getFoodForPriceId(m.id); if (f) return f; }
  return (await search(name, 1))[0]?.food ?? null;
}

/** New / edit recipe: name, servings, ingredients from the food search with grams, optional steps and paste behind "More". Kcal and protein per serving are live. */
export default function RecipeForm({ open, recipe, onClose, onSave }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className="sheet sheet--tall" aria-labelledby="recform-title" onClose={onClose} onClick={(ev) => { if (ev.target === ref.current) onClose(); }} data-testid="recipe-form">
      {open && <Form key={`${recipe?.id ?? 'new'}`} recipe={recipe} onClose={onClose} onSave={onSave} />}
      {open && <ToastHost />} {/* the page's toast sits behind a modal sheet: this one carries the Undo for removed ingredients */}
    </dialog>
  );
}

function Form({ recipe, onClose, onSave }: Omit<Props, 'open'>) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const [name, setName] = useState(recipe?.name ?? '');
  const [servings, setServings] = useState(recipe?.servings ?? 2);
  const [ings, setIngs] = useState<FormIng[]>([]);
  const [steps, setSteps] = useState((recipe?.steps ?? []).join('\n'));
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Food[]>([]);
  const [pasteOpen, setPasteOpen] = useState(!recipe);
  const [paste, setPaste] = useState('');
  const [todo, setTodo] = useState<Todo[]>([]);
  const [fixing, setFixing] = useState<number | null>(null);
  const [stepsOpen, setStepsOpen] = useState(!!recipe?.steps.length);

  useEffect(() => {
    if (!recipe) return;
    let a = true;
    void resolveAll(recipe).then((rs) => { if (a) setIngs(rs.filter((r) => r.food).map((r) => ({ key: ++seq, name: r.ing.name, grams: String(Math.round(r.ing.grams)), food: r.food! }))); });
    return () => { a = false; };
  }, [recipe]);
  useEffect(() => {
    let a = true;
    if (!q.trim()) { setHits([]); return; }
    const id = window.setTimeout(() => {
      void (async () => {
        const m = matchFood(q); // the plain everyday food first (the Inventory matcher), then the general search
        const first = m ? await getFoodForPriceId(m.id) : null;
        const rest = (await search(q, 6)).map((x) => x.food).filter((f) => f.id !== first?.id);
        if (a) setHits((first ? [first, ...rest] : rest).slice(0, 6));
      })();
    }, 120);
    return () => { a = false; window.clearTimeout(id); };
  }, [q]);

  const grams = (i: FormIng) => Number(i.grams.replace(',', '.'));
  const valid = ings.filter((i) => grams(i) > 0);
  const per = useMemo(() => perServing(valid.map((i) => ({ food: i.food, grams: grams(i) })), servings), [ings, servings]); // eslint-disable-line react-hooks/exhaustive-deps
  const ok = name.trim().length > 0 && valid.length > 0;

  const add = (food: Food) => {
    const fix = todo.find((x) => x.key === fixing);
    setIngs((l) => [...l, { key: ++seq, name: fix ? fix.name : displayFood(food, lang), grams: String(fix?.grams ?? defaultGrams(food)), food }]);
    if (fix) setTodo((l) => l.filter((x) => x.key !== fix.key));
    setFixing(null); setQ(''); setHits([]);
  };
  const gramsOfParsed = (pi: ParsedIngredient, food: Food): number => {
    const g = gramsFrom(pi.amount, pi.unit, { name: pi.name, category: food.category, hint: pi.hint });
    if (g != null) return g;
    const piece = pieceInfo(food)?.grams;
    if (pi.amount && !pi.unit && piece) return Math.round(pi.amount * piece);
    if (!pi.amount) return food.category === 'spice' ? 2 : defaultGrams(food);
    return defaultGrams(food);
  };
  const fill = async () => {
    const p = parseRecipeText(paste);
    if (!name.trim() && p.name) setName(p.name);
    if (p.servings) setServings(Math.min(20, p.servings));
    const missed: Todo[] = [];
    const added: FormIng[] = [];
    for (const pi of p.ingredients) {
      const food = await findFood(pi.name);
      if (!food) { missed.push({ key: ++seq, name: pi.name.replace(/^./, (c) => c.toUpperCase()), grams: pi.unit && pi.amount ? gramsFrom(pi.amount, pi.unit, { name: pi.name, hint: pi.hint }) ?? undefined : undefined }); continue; }
      added.push({ key: ++seq, name: pi.name.replace(/^./, (c) => c.toUpperCase()), grams: String(gramsOfParsed(pi, food)), food });
    }
    setIngs((l) => [...l, ...added]);
    setTodo((l) => [...l, ...missed]);
    if (p.steps.length) { setSteps(p.steps.join('\n')); setStepsOpen(true); }
    setPaste(''); setPasteOpen(false);
  };
  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!ok) return;
    onSave({ id: recipe?.source === 'mine' ? recipe.id : undefined, name: name.trim(), servings, ings: valid.map((i) => ({ name: i.name, grams: grams(i), food: i.food })), steps: steps.split('\n').map((s) => s.trim()).filter(Boolean) });
  };

  return (
    <form className="sheet__body" onSubmit={submit}>
      <div className="sheet__head">
        <h2 id="recform-title" className="ui-card__title">{recipe ? t('rec.editTitle') : t('rec.newTitle')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <label htmlFor="rec-name" className="field__label">{t('rec.name')}</label>
        <input id="rec-name" className="ui-input field__input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" data-testid="rec-name" />
      </div>
      <div className="field">
        <span className="field__label">{t('rec.servingsLabel')}</span>
        <div className="stepper stepper--fit" role="group" aria-label={t('rec.servingsLabel')}>
          <button type="button" className="stepper__btn" aria-label="-1" disabled={servings <= 1} onClick={() => setServings(servings - 1)}><Minus className="nav-icon" aria-hidden="true" /></button>
          <span className="stepper__val" style={{ display: 'grid', placeItems: 'center' }} data-testid="rec-servings">{servings}</span>
          <button type="button" className="stepper__btn" aria-label="+1" disabled={servings >= 20} onClick={() => setServings(servings + 1)}><Plus className="nav-icon" aria-hidden="true" /></button>
        </div>
      </div>

      <div className="ui-stack">
        <span className="field__label">{t('rec.ingredientsLabel')}</span>
        {ings.map((i) => (
          <div key={i.key} className="rec-form__ing" data-testid="form-ing">
            <span className="inv-row__name">{i.name}</span>
            <input className="ui-input" inputMode="decimal" aria-label={`${i.name} ${t('rec.grams')}`} value={i.grams} onChange={(e) => setIngs((l) => l.map((x) => (x.key === i.key ? { ...x, grams: e.target.value } : x)))} data-testid="form-grams" />
            <button type="button" className="icon-btn" aria-label={t('rec.removeIng', { name: i.name })} onClick={() => removeWithUndo(i.name, ings.findIndex((x) => x.key === i.key), i, setIngs)}><Trash2 className="nav-icon" aria-hidden="true" /></button>
          </div>
        ))}
        <div className="addfood__search">
          <Search className="search__icon addfood__searchicon" aria-hidden="true" />
          <input className="ui-input addfood__input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('rec.addIng')} aria-label={t('rec.search')} autoComplete="off" spellCheck={false} data-testid="form-search" />
        </div>
        {q.trim() && hits.length === 0 && <p className="ui-muted inv__none">{t('rec.noFood')}</p>}
        <div className="rec-form__hits">
          {hits.map((f) => (
            <button key={f.id} type="button" className="food-row" onClick={() => add(f)} data-testid="form-hit">
              <span className="food-row__text"><span className="food-row__name">{displayFood(f, lang)}</span>{displayFood(f, lang) !== foodName(f, lang) && <span className="ui-muted food-row__full">{foodName(f, lang)}</span>}</span>
              <Plus className="nav-icon" aria-hidden="true" />
            </button>
          ))}
        </div>
      </div>
      {valid.length > 0 && <p className="ui-muted inv__none" data-testid="form-per">{t('rec.perServing', { kcal: per.kcal, protein: per.protein })}</p>}

      {todo.length > 0 && (
        <div className="ui-stack" data-testid="form-todo">
          <span className="field__label">{t('rec.notFoundHead')}</span>
          {todo.map((x) => (
            <div key={x.key} className="rec-form__ing">
              <button type="button" className="food-row" onClick={() => { setFixing(x.key); setQ(x.name); }} data-testid="form-todo-find" aria-label={`${t('rec.findIt')}: ${x.name}`}>
                <span className="food-row__text"><span className="food-row__name">{x.name}</span>{fixing === x.key && <span className="ui-muted">{t('rec.fixing', { name: x.name })}</span>}</span>
                <Search className="nav-icon" aria-hidden="true" />
              </button>
              <button type="button" className="icon-btn" aria-label={t('rec.removeIng', { name: x.name })} onClick={() => removeWithUndo(x.name, todo.findIndex((y) => y.key === x.key), x, setTodo)}><Trash2 className="nav-icon" aria-hidden="true" /></button>
            </div>
          ))}
        </div>
      )}

      <Disclosure open={pasteOpen} onToggle={() => setPasteOpen(!pasteOpen)} testId="form-paste-toggle">{t('rec.paste')}</Disclosure>
      {pasteOpen && (
        <div className="field">
          <textarea id="rec-paste" className="ui-input rec-form__area" value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={t('rec.pastePh')} aria-label={t('rec.paste')} data-testid="form-paste" />
          <Button disabled={!paste.trim()} onClick={() => void fill()} data-testid="form-paste-go">{t('rec.pasteGo')}</Button>
        </div>
      )}
      <Disclosure open={stepsOpen} onToggle={() => setStepsOpen(!stepsOpen)}>{t('rec.stepsLabel')}</Disclosure>
      {stepsOpen && (
        <div className="field">
          <textarea id="rec-steps" className="ui-input rec-form__area" value={steps} onChange={(e) => setSteps(e.target.value)} placeholder={t('rec.stepsPh')} aria-label={t('rec.stepsLabel')} data-testid="form-steps" />
        </div>
      )}
      <div className="sheet__actions">
        <Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="form-save">{t('rec.save')}</Button>
      </div>
    </form>
  );
}
