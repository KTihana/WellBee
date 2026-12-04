import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Card, TickMark } from '../../components/ui';
import { useSectionOn } from '../../lib/sections.ts';
import { ITEM_ID as HAIR_ITEM, tapAll as hairTapAll, washedToday } from '../haircare/actions.ts';
import { hairRows } from '../haircare/dayRows.ts';
import { useHair, useTicks as useHairTicks } from '../haircare/hooks.ts';
import { ITEM_ID as SKIN_ITEM, tapAll as skinTapAll } from '../skincare/actions.ts';
import { skinDayRows } from '../skincare/dayRows.tsx';
import { useSkin, useTicks as useSkinTicks } from '../skincare/hooks.ts';
import { tapSlot } from '../teeth/actions.ts';
import { useTeeth } from '../teeth/data.ts';
import { skippedOn, slotDone, tickedOn } from '../../lib/teeth.ts';
import { useNow } from '../today/useNow.ts';
import { useTodayPlan } from '../today/planSource.ts';
import '../teeth/strings.ts';
import './strings.ts';

/**
 * Today (home): today's Skin and Hair routines as rows with the same round tick as everywhere else (same state as the Skin / Hair care Today tabs). A routine that is
 * already a row of "Your plan" (it is on the Calendar) is not repeated. Nothing when both sections are off or already in the plan.
 */
export function HomeCare({ day: dayProp }: { day?: string } = {}) {
  const { t } = useTranslation();
  const skinOn = useSectionOn('skincare'), hairOn = useSectionOn('haircare'), teethOn = useSectionOn('teeth');
  const teeth = useTeeth();
  const skin = useSkin(), hair = useHair();
  const skinDay = dayProp ?? skin.today;
  const hairDay = dayProp ?? hair.today;
  const teethDay = dayProp ?? teeth.today;
  const plan = useTodayPlan(skinDay);
  const w = useNow().getHours() >= 15 ? 'pm' : 'am';
  const skinTicks = useSkinTicks(skinDay, skinDay);
  const hairDone = useHairTicks(hairDay, hairDay).has(hairDay);
  const inPlan = (id: string) => plan.items.some((i) => i.id === id);
  const rows: { id: string; to: string; name: string; sub: string; done: boolean; tick: () => void }[] = [];
  if (skinOn && !inPlan(SKIN_ITEM[w])) {
    const d = skinDayRows(skin, skinDay, w, skinTicks[w].has(skinDay), t);
    rows.push({ id: 'skin', to: skinDay === skin.today ? '/skincare/today' : `/skincare/today?day=${skinDay}`, name: `${t('nav.skincare')} · ${t(`skin.sched.${w}`)}`, sub: t('routine.steps', { count: d.rows.length }), done: skinTicks[w].has(skinDay), tick: () => void skinTapAll(w, skinDay, d.all, d.snap) });
  }
  const day = hair.free ? { date: hairDay, kind: 'wash' as const, mask: false, oil: false } : hair.now;
  if (hairOn && (day.kind !== 'rest' || hair.free) && !inPlan(HAIR_ITEM)) {
    const r = hairRows(hair, day, hairDay, t);
    const washed = hair.washes.includes(hairDay);
    const isDone = hair.free ? (washed || hairDone) : hairDone;
    rows.push({
      id: 'hair',
      to: hairDay === hair.today ? '/haircare/today' : `/haircare/today?day=${hairDay}`,
      name: `${t('nav.haircare')} · ${day.kind === 'wash' ? t(day.mask ? 'hair.hero.mask' : 'hair.kind.wash') : t('hair.kind.light')}`,
      sub: t('routine.steps', { count: r.rows.length }),
      done: isDone,
      tick: () => void (hair.free ? washedToday(hairDay, r.all, isDone, r.snap) : hairTapAll(hairDay, r.all, r.snap)),
    });
  }
  const tslot = useNow().getHours() < 12 ? 'am' : 'pm';
  if (teethOn && !teeth.loading) {
    const steps = teeth.steps(tslot), done = slotDone(steps, tickedOn(teeth.ticks, teethDay), tslot, skippedOn(teeth.skips, teethDay));
    if (steps.length) rows.push({ id: 'teeth', to: teethDay === teeth.today ? '/teeth/today' : `/teeth/today?day=${teethDay}`, name: `${t('nav.teeth')} \u00b7 ${t(`teeth.slot.${tslot}`)}`, sub: t('routine.steps', { count: steps.length }), done, tick: () => void tapSlot(teethDay, tslot, teeth.ticks, steps) });
  }
  if (!rows.length) return null;
  return (
    <Card className="rt-home ui-stack" data-testid="home-care" data-card="home-care">
      <div className="ui-card__title">{t('routine.home.title')}</div>
      <ul className="rt-rlist">
        {rows.map((r) => (
          <li key={r.id}>
            <div className="rt-rrow">
              <Link to={r.to} className="rt-rrow__main" data-testid={`home-care-${r.id}`}><span className="rt-rrow__name">{r.name}</span><span className="rt-rrow__sub">{r.sub}</span></Link>
              <button type="button" className="rt-rrow__tick" role="checkbox" aria-checked={r.done} aria-label={`${r.name}: ${t('routine.done')}`} onClick={r.tick} data-testid={`home-care-${r.id}-tick`}><TickMark /></button>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
