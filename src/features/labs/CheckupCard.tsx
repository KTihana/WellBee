import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Check, Clock, Pencil } from 'lucide-react';
import { Button, Card, Disclosure } from '../../components/ui';
import type { Checkup, DateKey } from '../../lib/db/entities.ts';
import { CHECKUP_KINDS, dueState, nextDueFor } from '../../lib/checkups.ts';
import { useLog } from '../../lib/log';
import { shortDay } from '../calendar/dates.ts';
import { AddToCalendarToggle } from '../calendar';
import { addToCalendar, checkupName, doneToday, latestItem, removeFromCalendar } from './actions.ts';
import './strings.ts';

const monthsText = (m: number, t: TFunction) => (m === 12 ? t('checkups.everyYear') : m % 12 === 0 ? t('checkups.everyYears', { n: m / 12 }) : t('checkups.every', { n: m }));

/** One check-up as a card: how often, last and next, "Done today" and "Add to calendar" on one row, edit. The one component for Health > Check-ups and Teeth > Gums (dentist), so wording, buttons and dates are the same. */
export function CheckupCard({ c, today, day, onEdit, title }: { c: Checkup; today: DateKey; day?: DateKey; onEdit: (c: Checkup) => void; /** replaces the name (a section's own heading) */ title?: string }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const cal = useLog('calendarItems');
  const [why, setWhy] = useState(false);
  const next = c.nextDue ?? nextDueFor(c, today);
  const due = dueState(next, today);
  const name = checkupName(c);
  const kind = CHECKUP_KINDS.find((k) => k.specialty === c.specialty);
  const item = latestItem(cal.items.filter((i) => i.checkupId === c.id && !i.archived));
  return (
    <Card className="ui-stack" data-testid="checkup-card" data-specialty={c.specialty} data-due={due.kind}>
      <div className="checkups__head">
        <h2 className="ui-card__title">{title ?? name}</h2>
        {due.kind !== 'later' && <span className="checkups__due" data-due={due.kind} data-testid="checkup-due"><Clock className="nav-icon" aria-hidden="true" />{due.kind === 'now' ? t('checkups.now') : t('checkups.soon', { count: due.days })}</span>}
        <button type="button" className="checkups__edit" onClick={() => onEdit(c)} aria-label={t('checkups.edit', { name })} data-testid="checkup-edit"><Pencil className="nav-icon" aria-hidden="true" /></button>
      </div>
      <p className="ui-muted checkups__sub" data-testid="checkup-sub">{monthsText(c.everyMonths ?? 12, t)} · {c.lastDate ? t('checkups.last', { date: shortDay(c.lastDate, i18n.language) }) : t('checkups.never')} · {t('checkups.next', { date: shortDay(next, i18n.language) })}</p>
      <div className="checkups__actions">
        <Button className="checkups__done" onClick={() => void doneToday(c, day ?? today)} data-testid="checkup-done"><Check className="nav-icon" aria-hidden="true" />{t('checkups.done')}</Button>
        <AddToCalendarToggle quiet item={item} when={shortDay(item?.recurrence.startDate ?? (next < today ? today : next), i18n.language)} loading={cal.loading}
          onAdd={() => addToCalendar(c, shortDay(next < today ? today : next, i18n.language))} onRemove={(it) => removeFromCalendar(it.id)} testId="checkup-atc" />
      </div>
      {kind?.rule && <Disclosure open={why} onToggle={() => setWhy(!why)} testId="checkup-why">{t('checkups.why')}</Disclosure>}
      {kind?.rule && why && (
        <div className="labs__why" data-testid="checkup-why-panel">
          <p>{kind.rule[lang]}</p>
          {kind.sources?.slice(0, 2).map((x) => <p key={x.url} className="ui-muted"><a href={x.url} target="_blank" rel="noreferrer">{x.label}</a></p>)}
        </div>
      )}
    </Card>
  );
}
