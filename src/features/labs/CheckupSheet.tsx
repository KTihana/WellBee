import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton, Disclosure, RemoveButton, Tick } from '../../components/ui';
import type { Checkup, DateKey } from '../../lib/db/entities.ts';
import { INTERVALS } from '../../lib/checkups.ts';
import { useLog } from '../../lib/log';
import { dayKey } from '../water/water.ts';
import { Choice } from '../calendar/ScheduleFields.tsx';
import { Sheet } from '../calendar/Sheet.tsx';
import { checkupName, createCheckup, latestItem, removeCheckup, saveCheckup } from './actions.ts';
import './strings.ts';

export interface CheckupDraft {
  title: string;
  specialty?: Checkup['specialty'];
  everyMonths?: number;
}

/** Add or edit a check-up: name, specific appointment / next date (can be weeks in advance), add to calendar, repeat interval, and (under More) last done. */
export function CheckupSheet({ open, checkup, draft, onClose }: { open?: boolean; checkup: Checkup | null; draft?: CheckupDraft | null; onClose: () => void }) {
  const isOpen = open ?? !!checkup;
  return (
    <Sheet open={isOpen} onClose={onClose} labelledBy="checkup-sheet-title">
      {isOpen && <Form key={checkup?.id ?? draft?.title ?? 'new'} checkup={checkup} draft={draft ?? null} onClose={onClose} />}
    </Sheet>
  );
}

function Form({ checkup, draft, onClose }: { checkup: Checkup | null; draft: CheckupDraft | null; onClose: () => void }) {
  const { t } = useTranslation();
  const uid = useId();
  const cal = useLog('calendarItems');
  const existingItem = checkup ? latestItem(cal.items.filter((i) => i.checkupId === checkup.id && !i.archived)) : undefined;
  const [title, setTitle] = useState(checkup ? checkupName(checkup) : (draft?.title ?? ''));
  const [months, setMonths] = useState(checkup?.everyMonths ?? draft?.everyMonths ?? 12);
  const [nextDue, setNextDue] = useState<DateKey>(checkup?.nextDue ?? '');
  const [last, setLast] = useState(checkup?.lastDate ?? '');
  const [addToCal, setAddToCal] = useState<boolean>(checkup ? !!existingItem : true);
  const [more, setMore] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const ok = checkup
      ? await saveCheckup(checkup, { title: title.trim(), everyMonths: months, lastDate: last || undefined, nextDue: nextDue || undefined, addToCal })
      : await createCheckup({ title: title.trim(), specialty: draft?.specialty, everyMonths: months, lastDate: last || undefined, nextDue: nextDue || undefined, addToCal });
    if (ok) onClose();
  };
  const opts = INTERVALS.includes(months) ? INTERVALS : [...INTERVALS, months].sort((a, b) => a - b);
  return (
    <form className="sheet__body" onSubmit={submit} data-testid="checkup-form">
      <div className="sheet__head">
        <h2 id="checkup-sheet-title" className="ui-card__title">{t(checkup ? 'checkups.editTitle' : 'checkups.newTitle')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <label htmlFor={`${uid}-n`} className="field__label">{t('checkups.name')}</label>
        <input id={`${uid}-n`} className="ui-input field__input" value={title} onChange={(e) => setTitle(e.target.value)} data-testid="checkup-name" />
      </div>
      <div className="field">
        <label htmlFor={`${uid}-nd`} className="field__label">{t('checkups.nextDate')}</label>
        <input id={`${uid}-nd`} type="date" className="ui-input field__input" value={nextDue} onChange={(e) => setNextDue(e.target.value)} data-testid="checkup-next-date" />
      </div>
      <div className="ui-row" onClick={() => setAddToCal((v) => !v)} data-testid="checkup-cal-wrap">
        <Tick checked={addToCal} onChange={(e) => setAddToCal(e.target.checked)} label={t('checkups.addCal')} data-testid="checkup-cal" onClick={(e) => e.stopPropagation()} />
        <span>{t('checkups.addCal')}</span>
      </div>
      <div className="field">
        <span className="field__label">{t('checkups.repeat')}</span>
        <Choice label={t('checkups.repeat')} cols={2} options={opts.map((m) => ({ key: String(m), label: t(`checkups.intervals.${m}`, { defaultValue: t('checkups.every', { n: m }) }), on: months === m, onPick: () => setMonths(m), testId: `checkup-every-${m}` }))} />
      </div>
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="checkup-more">{more ? t('checkups.less') : t('checkups.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <div className="field">
            <label htmlFor={`${uid}-l`} className="field__label">{t('checkups.lastDone')}</label>
            <input id={`${uid}-l`} type="date" className="ui-input field__input" value={last} max={dayKey()} onChange={(e) => setLast(e.target.value)} data-testid="checkup-last" />
          </div>
        </div>
      )}
      <div className="sheet__actions">
        {checkup && <RemoveButton onClick={() => { onClose(); void removeCheckup(checkup); }} data-testid="checkup-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!title.trim()} data-testid="checkup-save">{t('checkups.save')}</Button>
      </div>
    </form>
  );
}
