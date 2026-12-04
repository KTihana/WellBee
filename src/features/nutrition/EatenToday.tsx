import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Card, SeeLink } from '../../components/ui';
import { useLog } from '../../lib/log';
import { MEALS, dayKeyOf, displayName } from './diary.ts';
import { entryPieceGrams } from './pieces.ts';
import { useFoodUi } from './ui.ts';
import { useNow } from '../today/useNow';
import { useMealWindow } from './mealWindow.ts';
import { useSettings } from '../../store/settings';
import { useSectionOn } from '../../lib/sections.ts';
import './windowStrings.ts';
import './strings.ts';
import './mealStrings.ts';

/** Today card: what she has eaten, one line per meal (max 4) with total kcal; links to the Diary. */
export function EatenToday({ day }: { day?: string } = {}) {
  const { t } = useTranslation();
  const food = useFoodUi();
  const nutritionOn = useSectionOn('nutrition');
  const targetDay = day ?? dayKeyOf();
  const log = useLog('foodLog', { date: targetDay });
  const rows = useMemo(() => MEALS.map((m) => {
    const items = log.items.filter((e) => e.meal === m).sort((a, b) => (a.time ?? '').localeCompare(b.time ?? ''));
    return { m, kcal: Math.round(items.reduce((s, e) => s + e.kcal, 0)),
      names: items.map((e) => (e.source === 'eating-out' ? e.name : displayName(e.name, e.foodRef?.kind === 'food' ? e.foodRef.id : undefined)) + (entryPieceGrams(e) ? ` (${t('food.pieces', { count: e.pieces })})` : '')).join(', ') };
  }).filter((r) => r.names), [log.items, t]);
  const hour = useNow().getHours();
  const lastBy = useMealWindow()?.win.end;
  const applied = useSettings((s) => s.eatingWindow.on); // the status line on Today already says it
  const total = rows.reduce((s, r) => s + r.kcal, 0);
  if (!nutritionOn) return null;
  return (
    <Card className="eaten" data-testid="eaten-today">
      <div className="eaten__head">
        <div>
          <div className="ui-card__title">{t('food.eatenToday')}</div>
          <div className="ui-muted">{rows.length ? t('food.total', { kcal: total }) : t('food.eatenNone')}</div>
          {lastBy && !applied && hour >= 17 && <div className="ui-muted" data-testid="eaten-last-by">{t('mealWin.lastBy', { time: lastBy })}</div>}
        </div>
        {rows.length > 0 && (
          <button type="button" className="icon-btn" aria-label={t('food.logFood')} onClick={() => food.show({ date: targetDay })} data-testid="eaten-add"><Plus className="nav-icon" aria-hidden="true" /></button>
        )}
      </div>
      {rows.length === 0 ? <Button block onClick={() => food.show({ date: targetDay })} data-testid="eaten-log"><Plus className="nav-icon" aria-hidden="true" />{t('food.logFood')}</Button> : (
        <>
          <ul className="eaten__list">
            {rows.map((r) => (
              <li key={r.m} className="eaten__row">
                <span className="eaten__meal">{t(`food.meal.${r.m}`)}</span>
                <span className="eaten__names">{r.names}</span>
                <span className="eaten__kcal">{r.kcal} {t('food.kcal')}</span>
              </li>
            ))}
          </ul>
          <SeeLink to={targetDay === dayKeyOf() ? '/nutrition/diary' : `/nutrition/diary?day=${targetDay}`}>{t('food.seeAll')}</SeeLink>
        </>
      )}
    </Card>
  );
}
