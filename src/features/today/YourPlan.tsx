import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { CalendarPlus, Utensils } from 'lucide-react';
import { Card, SeeLink, TickMark } from '../../components/ui';
import { useTodayPlan } from './planSource.ts';
import { StartIcon } from '../live';
import { SkinStartIcon } from '../skincare/StartIcon.tsx';
import { HairStartIcon } from '../haircare/StartIcon.tsx';
import { dayKey } from '../water/water.ts';
import { PhaseNote } from './PhaseNote.tsx';
import { usePhasePlan } from './phasePlan.ts';
import { useSectionOn } from '../../lib/sections.ts';
import './strings.ts';

/** How many rows Today shows; the rest stay in the calendar. */
export const PLAN_ROWS = 6;

/** Today's checklist: one tap ticks an item (with Undo). Empty: one friendly line and a link to the calendar. No guilt. */
export function YourPlan({ day }: { day?: string } = {}) {
  const { t } = useTranslation();
  const today = day ?? dayKey();
  const plan = useTodayPlan(today);
  const done = plan.items.filter((i) => i.done).length;
  const shown = plan.items.slice(0, PLAN_ROWS);
  const { adjustments, extras, keep } = usePhasePlan(plan.items);
  const calendarOn = useSectionOn('calendar');
  const idea = useSectionOn('nutrition') ? extras.find((a) => a.kind === 'ironMeal') : undefined;
  const ideaRow = idea && (
    <li className="plan__item plan__item--adjusted plan__idea" data-testid="plan-idea">
      <span className="plan__idea-icon" aria-hidden="true"><Utensils className="nav-icon" /></span>
      <span className="plan__idea-text">{t('today.phase.ironMeal.title')}</span>
      <PhaseNote adj={idea} onKeep={() => keep(idea.key)} />
    </li>
  );
  if (!calendarOn || plan.items.length === 0) return null;
  return (
    <Card className="plan" data-testid="your-plan">
      <div className="plan__head">
        <div className="ui-card__title">{t('today.plan.title')}</div>
        {plan.items.length > 0 && <div className="ui-muted" data-testid="plan-progress">{t('today.plan.progress', { done, total: plan.items.length })}</div>}
      </div>
      {plan.items.length === 0 ? (
        <>
          <p className="ui-muted plan__empty">{t('today.plan.empty')}</p>
          {ideaRow && <ul className="plan__list">{ideaRow}</ul>}
          <Link to={today === dayKey() ? '/calendar' : `/calendar?view=day&date=${today}`} className="ui-btn plan__add" data-testid="plan-add"><CalendarPlus className="nav-icon" aria-hidden="true" />{t('today.plan.add')}</Link>
        </>
      ) : (
        <>
          <ul className="plan__list">
            {shown.map((i) => {
              const adj = adjustments.get(i.id);
              const lighter = adj?.kind === 'lighter';
              const time = adj?.time ?? i.time;
              return (
                <li key={i.id} className={`plan__item${adj ? ' plan__item--adjusted' : ''}`} data-adjusted={adj?.kind}>
                  <button type="button" className="plan__row" aria-pressed={i.done} data-done={i.done || undefined} onClick={() => void plan.toggle(i.id)} data-testid="plan-tick">
                    {/* same round tick as the Calendar agenda (cal-occ__*) */}
                    <span className="cal-occ__tick"><TickMark /></span>
                    {lighter
                      ? <span className="plan__text"><span className="plan__title">{t('today.phase.lighter.title')}</span><span className="plan__sub">{t('today.phase.lighter.instead', { title: i.title })}</span></span>
                      : <span className="plan__title">{i.title}</span>}
                    {time && <span className="plan__time">{time}</span>}
                  </button>
                  {/* the trailing 44px slot exists in every state, so ticking never moves the time or the title */}
                  <span className="row-slot">
                    {!i.done && !lighter && <StartIcon routineId={i.routineId} itemId={i.id} date={today} title={i.title} />}
                    {!i.done && !lighter && i.type === 'skincare' && <SkinStartIcon itemId={i.id} title={i.title} />}
                    {!i.done && !lighter && i.type === 'haircare' && <HairStartIcon itemId={i.id} title={i.title} />}
                  </span>
                  {adj && <PhaseNote adj={adj} onKeep={() => keep(adj.key)} />}
                </li>
              );
            })}
            {ideaRow}
          </ul>
          {plan.items.length > PLAN_ROWS && <SeeLink to={today === dayKey() ? '/calendar' : `/calendar?view=day&date=${today}`}>{t('today.plan.more', { count: plan.items.length - PLAN_ROWS })}</SeeLink>}
        </>
      )}
    </Card>
  );
}
