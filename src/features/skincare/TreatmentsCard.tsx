import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import type { DateKey } from '../../lib/db/entities.ts';
import { useLog } from '../../lib/log';
import type { TreatmentEntry } from '../../lib/skin/treatments.ts';
import type { Skin } from './hooks.ts';
import { skinNeedleApi, type NeedleApi } from './needleApi.ts';
import { AddToCalendarToggle, useWhenLabels } from '../calendar/AddToCalendarButton.tsx';
import { putOnceOnCalendar, takeOnceOff } from '../calendar/routines.ts';
import { whenText } from '../calendar/when.ts';
import { SessionSheet } from './NeedleSessions.tsx';
import './moreStrings.ts';

export const useDateText = () => {
  const { i18n } = useTranslation();
  return (d: DateKey) => new Date(`${d}T12:00:00`).toLocaleDateString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { day: 'numeric', month: 'short' });
};

/**
 * Microneedling card, snug: the title with a one-tap "Log session" (today, depth and place prefilled from the last session), when the next is due
 * (a default from the depth, editable, one tap onto the Calendar) and the recovery state. Gap, aftercare and "Other day" sit behind "More".
 */
export function MicroneedlingCard({ skin, date }: { skin: Skin; date?: DateKey }) {
  return <NeedleCard today={date ?? skin.today} actualToday={skin.today} sessions={skin.treatments.filter((e) => e.kind === 'microneedling')} api={skinNeedleApi} />;
}
/** The session card for any store of microneedling sessions (face or scalp): `api` says how to log, move, remove and schedule them. */
export function NeedleCard({ today, actualToday, sessions, api, testId = 'skin-treat' }: { today: DateKey; actualToday?: DateKey; sessions: TreatmentEntry[]; api: NeedleApi; testId?: string }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const last = sessions[0];
  const [sheet, setSheet] = useState(false);
  const items = useLog('calendarItems').items;
  const nn = api.next(sessions);
  const end = last ? api.pausedThrough(last) : null;
  const settling = !!last && !!end && today >= last.date && today <= end;
  const onceItem = last ? items.find((i) => i.id === api.calId(last.id) && !i.deletedAt) : undefined;
  const labels = useWhenLabels();
  const onceDue = onceItem?.recurrence.startDate;
  // an Undo, a sync from another device or an edit elsewhere: the item follows the sessions
  useEffect(() => { if (onceItem && (!nn || onceItem.id !== api.calId(nn.last.id) || onceDue !== nn.due)) void api.sync(); }, [onceItem, onceDue, nn?.last.id, nn?.due]); // eslint-disable-line react-hooks/exhaustive-deps
  const dueShown = onceDue ?? nn?.due;
  return (
    <Card className="skin-treat ui-stack" data-testid={testId} data-card={testId}>
      <h2 className="ui-card__title">{t('skin.treat.nextTitle')}</h2>
      {last && nn && (
        <div className="skin-treat__glance" data-testid="skin-treat-next">
          <div className="skin-treat__row">
            <span className="skin-treat__v" data-testid="skin-treat-due">{t('skin.treat.next', { date: dateText(dueShown ?? nn.due) })}</span>
          </div>
          <div className="skin-treat__row">
            <span className="skin-treat__k">{t('skin.treat.recovery')}</span>
            <span className="skin-treat__v" data-testid="skin-treat-recovery">{settling && end ? t(api.settlingKey, { date: dateText(end) }) : t(api.calmKey)}</span>
          </div>
        </div>
      )}
      <div className="skin-treat__actions">
        <Button size="sm" variant="primary" onClick={() => setSheet(true)} data-testid="skin-treat-add"><Plus className="nav-icon" aria-hidden="true" />{t('skin.treat.log')}</Button>
        {last && nn && (
          <AddToCalendarToggle quiet item={onceItem} when={whenText({ kind: 'once', startDate: dueShown ?? nn.due }, undefined, dueShown ?? nn.due, labels)} onAdd={() => putOnceOnCalendar({ id: api.calId(last.id), date: nn.due, title: t(api.calTitleKey) }, t(api.calTitleKey), whenText({ kind: 'once', startDate: nn.due }, undefined, nn.due, labels))} onRemove={() => takeOnceOff(api.calId(last.id))} testId="skin-treat-cal" />
        )}
      </div>
      <SessionSheet open={sheet} onClose={() => setSheet(false)} session={null} today={actualToday ?? today} selectedDate={today} last={last} api={api} />
    </Card>
  );
}
