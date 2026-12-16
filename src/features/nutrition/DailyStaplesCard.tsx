import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil } from 'lucide-react';
import { Card, CloseButton, Disclosure, Tick } from '../../components/ui';
import { isALot, piecesLogged, SELENIUM, stapleRecordId, supplementsWith, type StapleState } from '../../lib/dailyStaples.ts';
import { useLog } from '../../lib/log';
import { suppLabel } from '../../lib/supplements/names.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { DailyFoodsSettings } from './DailyFoodsSettings.tsx';
import { entriesOfStaple, toggleStaple, useStapleStates } from './dailyStaples.ts';
import { dayKeyOf } from './diary.ts';
import './stapleStrings.ts';

/**
 * "Every day": one round tick per daily food staple or custom daily tick.
 * Food-linked ticks log directly to the Diary; custom ticks log to calendarCompletions.
 * Includes an Edit button right on Today so users can add/rename/remove their own daily ticks.
 */
export function DailyStaplesCard({ date = dayKeyOf(), testId = 'staples-card' }: { date?: string; testId?: string }) {
  const states = useStapleStates().filter((s) => s.on);
  if (!states.length) return null;
  return <StaplesInner states={states} date={date} testId={testId} />;
}

function StaplesInner({ states, date, testId }: { states: StapleState[]; date: string; testId: string }) {
  const { t, i18n } = useTranslation();
  const food = useLog('foodLog', { date });
  const comps = useLog('calendarCompletions', { date });
  const stack = useLog('supplements');
  const [why, setWhy] = useState(false);
  const [editing, setEditing] = useState(false);
  const hr = i18n.language === 'hr';
  const hasWhy = states.some(({ def }) => !!def.nutrient);
  return (
    <Card className="staples ui-stack" data-testid={testId}>
      <div className="ui-card__head">
        <div className="ui-card__title">{t('staples.title')}</div>
        <button type="button" className="ui-link" onClick={() => setEditing(true)} data-testid="staples-edit" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)' }}>
          <Pencil className="nav-icon" aria-hidden="true" />
          <span>{t('staples.edit')}</span>
        </button>
      </div>
      <div className="staples__list">
        {states.map(({ def, pieces }) => {
          const mine = entriesOfStaple(food.items, def);
          const customDone = !def.foodId && comps.items.some((c) => !c.deletedAt && c.itemId === stapleRecordId(def.key) && c.status === 'done');
          const checked = def.foodId ? mine.length > 0 : customDone;
          const n = def.foodId ? piecesLogged(food.items, def) : 0;
          const name = hr ? def.hr : def.en;
          const id = `${testId}-${def.key}`;
          const rowText = pieces === 1 && def.custom ? name : t('staples.perDay', { name, count: pieces });
          return (
            <div className="staples__row" key={def.key} data-testid="staple" data-staple={def.key} data-ticked={checked ? '1' : '0'}>
              <Tick id={id} label={t('staples.tick', { name })} checked={checked} onChange={() => void toggleStaple(def, pieces, date, food.items, comps.items)} data-testid="staple-tick" />
              <label htmlFor={id} className="staples__main"><span className="staples__name">{rowText}</span>{n >= 2 && <span className="staples__n">×{n}</span>}</label>
            </div>
          );
        })}
      </div>
      {states.filter(({ def }) => isALot(def, piecesLogged(food.items, def))).map(({ def }) => <p key={def.key} className="ui-muted staples__lot" data-testid="staple-lot">{t('staples.lot')}</p>)}
      {hasWhy && <Disclosure open={why} onToggle={() => setWhy(!why)} testId="staple-why">{t('staples.why')}</Disclosure>}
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
      <Sheet open={editing} onClose={() => setEditing(false)} labelledBy="staples-edit-title">
        <div className="sheet__body" data-testid="staples-edit-sheet">
          <div className="sheet__head">
            <h2 id="staples-edit-title" className="ui-card__title">{t('staples.editTitle')}</h2>
            <CloseButton onClick={() => setEditing(false)} />
          </div>
          <DailyFoodsSettings embedded />
        </div>
      </Sheet>
    </Card>
  );
}
