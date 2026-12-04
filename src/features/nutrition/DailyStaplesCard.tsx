import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card, Disclosure, Tick } from '../../components/ui';
import { isALot, piecesLogged, SELENIUM, supplementsWith, type StapleState } from '../../lib/dailyStaples.ts';
import { useLog } from '../../lib/log';
import { suppLabel } from '../../lib/supplements/names.ts';
import { entriesOfStaple, toggleStaple, useStapleStates } from './dailyStaples.ts';
import { dayKeyOf } from './diary.ts';
import './stapleStrings.ts';

/**
 * "Every day": one round tick per daily food staple (Brazil nut, 1 a day). The tick IS the food entry for that day (logged in the staple's meal),
 * so Today and the Diary always agree, and its nutrients (selenium) count like any food. Nothing here changes size when ticked; the
 * quiet "a lot" line only appears once 3 or more are logged. Off in Settings = no card.
 */
export function DailyStaplesCard({ date = dayKeyOf(), testId = 'staples-card' }: { date?: string; testId?: string }) {
  const states = useStapleStates().filter((s) => s.on);
  if (!states.length) return null;
  return <StaplesInner states={states} date={date} testId={testId} />;
}

function StaplesInner({ states, date, testId }: { states: StapleState[]; date: string; testId: string }) {
  const { t, i18n } = useTranslation();
  const food = useLog('foodLog', { date });
  const stack = useLog('supplements');
  const [why, setWhy] = useState(false);
  const hr = i18n.language === 'hr';
  return (
    <Card className="staples ui-stack" data-testid={testId}>
      <div className="ui-card__title">{t('staples.title')}</div>
      <div className="staples__list">
        {states.map(({ def, pieces }) => {
          const mine = entriesOfStaple(food.items, def);
          const n = piecesLogged(food.items, def);
          const name = hr ? def.hr : def.en;
          const id = `${testId}-${def.key}`;
          return (
            <div className="staples__row" key={def.key} data-testid="staple" data-staple={def.key} data-ticked={mine.length ? '1' : '0'}>
              <Tick id={id} label={t('staples.tick', { name })} checked={mine.length > 0} onChange={() => void toggleStaple(def, pieces, date, food.items)} data-testid="staple-tick" />
              <label htmlFor={id} className="staples__main"><span className="staples__name">{t('staples.perDay', { name, count: pieces })}</span>{n >= 2 && <span className="staples__n">×{n}</span>}</label>
            </div>
          );
        })}
      </div>
      {states.filter(({ def }) => isALot(def, piecesLogged(food.items, def))).map(({ def }) => <p key={def.key} className="ui-muted staples__lot" data-testid="staple-lot">{t('staples.lot')}</p>)}
      <Disclosure open={why} onToggle={() => setWhy(!why)} testId="staple-why">{t('staples.why')}</Disclosure>
      {why && states.filter(({ def }) => def.nutrient).map(({ def }) => {
        const also = supplementsWith(SELENIUM, stack.items);
        return (
          <div className="staples__why ui-stack" key={def.key} data-testid="staple-why-text">
            <p className="ui-muted">{t('staples.whySe')}</p>
            {also.length > 0 && <p className="ui-muted" data-testid="staple-supp-se">{t('staples.suppSe', { name: suppLabel(also[0].name) })}</p>}
            <p className="ui-muted">{t('staples.sources')}: <a href="https://www.efsa.europa.eu/en/efsajournal/pub/7704" target="_blank" rel="noopener noreferrer">{t('staples.efsa')}</a>, <a href="https://ods.od.nih.gov/factsheets/Selenium-HealthProfessional/" target="_blank" rel="noopener noreferrer">{t('staples.nih')}</a></p>
          </div>
        );
      })}
    </Card>
  );
}
