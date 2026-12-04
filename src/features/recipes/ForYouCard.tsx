import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Disclosure } from '../../components/ui';
import { dietOf } from '../../lib/diet.ts';
import { useProfile } from '../setup/profileStore.ts';
import { phaseOn } from '../../lib/cycle.ts';
import { useCalorieBudget } from '../nutrition/useCalorieBudget.ts';
import { useLog } from '../../lib/log';
import type { PerServing } from '../../lib/recipes/compute.ts';
import type { RecipeView } from '../../lib/recipes/types.ts';
import { useCycle } from '../cycle/store.ts';
import { useDnaRecs } from '../dna/useDnaRecs.ts';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { applyDnaTargets } from '../nutrition/dnaTargets.ts';
import { dailyTargets } from '../nutrition/targets.ts';
import '../nutrition/strings.ts';
import '../dna/dnaStrings.ts';
import '../dna/badgeStrings.ts';
import './strings.ts';
import { suggest, weeklyGaps, type Reason } from './suggest.ts';

/**
 * "For you": up to three recipes ranked by this week's nutrient gaps, the current cycle phase and DNA food preferences, each with a
 * one-line reason and a Why? for the detail. Without any signal (no logs, no cycle, no DNA) the card is not drawn at all.
 */
export function ForYouCard({ recipes, per, today, onOpen }: { recipes: RecipeView[]; per: Map<string, PerServing>; today: string; onOpen: (r: RecipeView) => void }) {
  const { t } = useTranslation();
  const entries = useLog('foodLog').items;
  const diet = dietOf(useProfile((s) => s.profile));
  const budget = useCalorieBudget(today);
  const dnaProfile = useDnaTargetProfile();
  const recs = useDnaRecs('nutrition').defaults;
  const { model } = useCycle();
  const [why, setWhy] = useState<string | null>(null);
  const phase = useMemo(() => (model ? phaseOn(model, today)?.phase : undefined), [model, today]);
  const targets = useMemo(() => applyDnaTargets(dailyTargets({ kcal: budget.total }), dnaProfile).targets, [dnaProfile, budget.total]);
  const gaps = useMemo(() => weeklyGaps(entries, today, targets), [entries, today, targets]);
  const list = useMemo(() => suggest(recipes, per, { gaps, phase, dna: recs, targets, diet }, 3), [recipes, per, gaps, phase, recs, targets, diet]);
  if (!list.length) return null;
  const line = (r: Reason, full = false): string => {
    const n = (k: string) => { const s = t(`food.nutrient.${k}`); return s.charAt(0).toLowerCase() + s.slice(1); };
    if (r.kind === 'gap') return t('rec.fy.gap', { n: n(r.nutrient) });
    if (r.kind === 'phase') return t('rec.fy.phase', { phase: t(`cycle.${r.phase}`).toLowerCase(), n: n(r.nutrient) });
    return full ? `${t('rec.fy.dna', { line: t(`dna.val.${r.slug}`) })} ${t('rec.fy.dnaFull', { genes: r.genes.join(', '), evidence: t(`dna.evidence.${r.evidence}`).toLowerCase() })}`
      : t('rec.fy.dna', { line: t(`dna.val.${r.slug}`) });
  };
  return (
    <Card className="ui-stack" data-slot="2" data-testid="foryou">
      <div className="ui-card__title">{t('rec.fy.title')}</div>
      <ul className="inv__list">
        {list.map((s) => (
          <li key={s.recipe.id} data-testid="foryou-row">
            <div className="rec-row">
              <button type="button" className="inv-row__main" onClick={() => onOpen(s.recipe)} aria-label={t('rec.open', { name: s.recipe.name })}>
                <span className="inv-row__name">{s.recipe.name}</span>
                <span className="inv-row__sub">{line(s.reasons[0])}</span>
              </button>
              {s.reasons.length > 1 || s.reasons[0].kind === 'dna'
                ? <Disclosure open={why === s.recipe.id} onToggle={() => setWhy(why === s.recipe.id ? null : s.recipe.id)} testId="foryou-why">{t('rec.fy.why')}</Disclosure> : null}
            </div>
            {why === s.recipe.id && <div className="ui-stack">{s.reasons.map((r, i) => <p key={i} className="ui-muted">{line(r, true)}</p>)}</div>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
