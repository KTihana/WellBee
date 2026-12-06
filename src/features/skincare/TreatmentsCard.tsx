import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Moon, Plus } from 'lucide-react';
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

const useHeroDateText = () => {
  const { i18n } = useTranslation();
  return (d: DateKey) => new Date(`${d}T12:00:00`).toLocaleDateString(i18n.language === 'hr' ? 'hr-HR' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
};

const diffDays = (from: DateKey, to: DateKey): number => Math.round((new Date(`${to}T12:00:00`).getTime() - new Date(`${from}T12:00:00`).getTime()) / 86400000);

/**
 * Microneedling card, snug: next session date + status badge, gentle recovery notice (shown whenever inside a recent session's recovery window,
 * even if nothing is planned next), and clean side-by-side actions ("Log session" + "Add to calendar").
 */
export function MicroneedlingCard({ skin, date }: { skin: Skin; date?: DateKey }) {
  return <NeedleCard today={date ?? skin.today} actualToday={skin.today} sessions={skin.treatments.filter((e) => e.kind === 'microneedling')} api={skinNeedleApi} />;
}

/** The session card for any store of microneedling sessions (face or scalp): `api` says how to log, move, remove and schedule them. */
export function NeedleCard({ today, actualToday, sessions, api, testId = 'skin-treat' }: { today: DateKey; actualToday?: DateKey; sessions: TreatmentEntry[]; api: NeedleApi; testId?: string }) {
  const { t } = useTranslation();
  const dateText = useDateText();
  const heroDateText = useHeroDateText();
  const last = sessions[0];
  const [sheet, setSheet] = useState(false);
  const items = useLog('calendarItems').items;
  const nn = api.next(sessions);

  // Find the latest active recovery end date across all logged sessions, independent of whether a next session is planned.
  const activeRecoveryEnd = sessions.reduce<DateKey | null>((best, s) => {
    const end = api.pausedThrough(s);
    if (!end || today < s.date || today > end) return best;
    return !best || end > best ? end : best;
  }, null);

  const onceItem = last ? items.find((i) => i.id === api.calId(last.id) && !i.deletedAt) : undefined;
  const labels = useWhenLabels();
  const onceDue = onceItem?.recurrence.startDate;
  // an Undo, a sync from another device or an edit elsewhere: the item follows the sessions
  useEffect(() => { if (onceItem && (!nn || onceItem.id !== api.calId(nn.last.id) || onceDue !== nn.due)) void api.sync(); }, [onceItem, onceDue, nn?.last.id, nn?.due]); // eslint-disable-line react-hooks/exhaustive-deps

  const dueShown = onceDue ?? nn?.due;
  const badgeKey = onceItem ? 'skin.treat.badge.planned' : dueShown ? 'skin.treat.badge.suggested' : 'skin.treat.badge.none';

  const daysUntil = dueShown ? diffDays(today, dueShown) : null;
  const countdownText = daysUntil === null
    ? t('skin.treat.nothingSub')
    : daysUntil === 0
      ? t('skin.treat.inToday')
      : daysUntil === 1
        ? t('skin.treat.inTomorrow')
        : daysUntil > 1
          ? t('skin.treat.inDays', { count: daysUntil })
          : t('skin.treat.overdue', { count: Math.abs(daysUntil) });

  return (
    <Card className="skin-treat ui-stack" data-testid={testId} data-card={testId}>
      <div className="skin-treat__head">
        <h2 className="ui-card__title">{t('skin.treat.nextTitle')}</h2>
        <span className="skin-treat__badge" data-state={onceItem ? 'planned' : dueShown ? 'suggested' : 'none'}>
          {t(badgeKey)}
        </span>
      </div>

      <div className="skin-treat__hero" data-testid="skin-treat-next">
        <p className="skin-treat__date" data-testid="skin-treat-due">
          {dueShown ? heroDateText(dueShown) : t('skin.treat.nothingYet')}
        </p>
        <p className="skin-treat__sub">{countdownText}</p>
      </div>

      {activeRecoveryEnd && (
        <div className="skin-treat__rec" role="status" data-testid="skin-treat-recovery">
          <Moon className="skin-treat__rec-ic" aria-hidden="true" />
          <div className="skin-treat__rec-body">
            <span className="skin-treat__rec-k">{t('skin.treat.recovery')}</span>
            <span className="skin-treat__rec-v">{t(api.settlingKey, { date: dateText(activeRecoveryEnd) })}</span>
          </div>
        </div>
      )}

      <div className="skin-treat__actions">
        <Button size="sm" variant="primary" onClick={() => setSheet(true)} data-testid="skin-treat-add">
          <Plus className="nav-icon" aria-hidden="true" />
          {t('skin.treat.log')}
        </Button>
        {last && nn && (
          <AddToCalendarToggle
            quiet
            item={onceItem}
            when={whenText({ kind: 'once', startDate: dueShown ?? nn.due }, undefined, dueShown ?? nn.due, labels)}
            onAdd={() => putOnceOnCalendar({ id: api.calId(last.id), date: nn.due, title: t(api.calTitleKey) }, t(api.calTitleKey), whenText({ kind: 'once', startDate: nn.due }, undefined, nn.due, labels))}
            onRemove={() => takeOnceOff(api.calId(last.id))}
            testId="skin-treat-cal"
          />
        )}
      </div>
      <SessionSheet open={sheet} onClose={() => setSheet(false)} session={null} today={actualToday ?? today} selectedDate={today} last={last} api={api} />
    </Card>
  );
}
