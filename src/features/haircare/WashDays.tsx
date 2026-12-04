import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import { Button, Card, Segmented } from '../../components/ui';
import { MAX_EVERY, MIN_EVERY } from '../../lib/hair/catalog.ts';
import { AddToCalendarToggle, useWhenLabels } from '../calendar/AddToCalendarButton.tsx';
import { whenText } from '../calendar/when.ts';
import { chooseEvery, DEFAULT_TIME, setOnCalendar, setWashMode } from './actions.ts';
import { useRoutineItem, type Hair } from './hooks.ts';
import './strings.ts';

/**
 * How she washes, ONE choice used on Plan (Wash days card) and in the routine editor: "Set days" (a plan: wash every N days with the -/+, as before) or
 * "When I wash" (no plan at all; each wash is logged on the day it happens). In the plan the scalp answers only SUGGEST a rhythm ("Use this"); her choice is never changed by itself.
 */
export function WashFrequency({ hair }: { hair: Hair }) {
  const { t } = useTranslation();
  return (
    <div className="hair-wash" data-testid="hair-wash">
      <Segmented<'plan' | 'log'> label={t('hair.wash.title')} value={hair.free ? 'log' : 'plan'} onChange={(m) => { if ((m === 'log') !== hair.free) void setWashMode(m); }} testId="hair-wash-mode"
        options={[{ value: 'plan', label: t('hair.wash.plan'), testId: 'hair-wash-plan' }, { value: 'log', label: t('hair.wash.log'), testId: 'hair-wash-log' }]} />
      {!hair.free && (
        <>
          <div className="hair-every" data-testid="hair-every">
            <span className="field__label" id="hair-every-l">{t('hair.edit.every')}</span>
            <div className="hair-every__ctl">
              <button type="button" className="icon-btn" aria-label={t('hair.edit.less1')} disabled={hair.every <= MIN_EVERY} onClick={() => void chooseEvery(hair.every - 1)} data-testid="hair-every-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
              <span className="hair-every__n" aria-labelledby="hair-every-l" data-testid="hair-every-n">{t('hair.edit.days', { count: hair.every })}</span>
              <button type="button" className="icon-btn" aria-label={t('hair.edit.more1')} disabled={hair.every >= MAX_EVERY} onClick={() => void chooseEvery(hair.every + 1)} data-testid="hair-every-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
            </div>
          </div>
          {hair.suggestEvery !== null && (
            <div className="hair-wash__suggest" data-testid="hair-wash-suggest">
              <span className="ui-muted">{t('hair.wash.suggest', { count: hair.suggestEvery })}</span>
              <Button size="sm" variant="add" onClick={() => void chooseEvery(hair.suggestEvery!)} data-testid="hair-wash-use">{t('hair.wash.use')}</Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** The routine's calendar toggle (wash days on the calendar); shared by the Wash days card and the editor. Not offered in "When I wash" (nothing repeats). */
export function WashCalendar({ hair }: { hair: Hair }) {
  const item = useRoutineItem();
  const labels = useWhenLabels();
  if (hair.free) return null;
  const on = !!item && !item.archived;
  return (
    <div className="hair-cal__block" data-testid="hair-cal">
      <AddToCalendarToggle item={on ? item : undefined} when={on && item ? whenText(item.recurrence, item.time, undefined, labels) : `${labels.every(hair.every)} · ${DEFAULT_TIME}`} onAdd={() => setOnCalendar(true)} onRemove={() => setOnCalendar(false)} testId="hair-oncal" />
    </div>
  );
}

/** Plan tab, top: "Wash days". In the plan the next wash days show in the Week list below (no second list). */
export function WashDaysCard({ hair }: { hair: Hair }) {
  const { t } = useTranslation();
  return (
    <Card className="hair-washcard ui-stack" data-testid="hair-washcard" data-card="hair-wash">
      <div className="ui-card__title">{t('hair.wash.title')}</div>
      <WashFrequency hair={hair} />
      <WashCalendar hair={hair} />
    </Card>
  );
}
