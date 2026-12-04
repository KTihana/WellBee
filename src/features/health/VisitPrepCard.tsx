import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { Button, Card, CloseButton, RemoveButton, SwipeRow, Tick } from '../../components/ui';
import type { VisitRec } from '../../lib/db/health-entities.ts';
import { logUpdate, useLog } from '../../lib/log';
import { sortedQuestions, visitsOf } from '../../lib/visitPrep.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { shortDay } from '../calendar/dates.ts';
import { dayKey } from '../water/water.ts';
import { addQuestion, addVisit, removeVisitItem, setAnswered } from './actions.ts';
import './strings.ts';
import './health.css';

/** Health > Review: "Questions for my doctor" (add any time, printed at the top of the doctor report) and notes after a visit. */
export function VisitPrepCard() {
  const { t, i18n } = useTranslation();
  const { items } = useLog('visitPrep');
  const [text, setText] = useState('');
  const [revealed, setRevealed] = useState<string | null>(null);
  const [visit, setVisit] = useState<{ entry?: VisitRec } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [params] = useSearchParams();
  const ask = params.get('ask');
  useEffect(() => { if (ask) { input.current?.focus(); input.current?.scrollIntoView({ block: 'center' }); } }, [ask]);
  const qs = sortedQuestions(items);
  const visits = visitsOf(items).slice(0, 3);
  const add = async (e: React.FormEvent) => { e.preventDefault(); if (!text.trim()) return; const v = text; setText(''); await addQuestion(v); };
  return (
    <Card className="ui-stack" data-testid="visitprep-card">
      <h2 className="ui-card__title">{t('tracker.q.title')}</h2>
      <form className="q-add" onSubmit={add}>
        <input ref={input} className="ui-input" aria-label={t('tracker.q.title')} placeholder={t('tracker.q.ph')} value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" enterKeyHint="done" data-testid="question-input" />
        <Button type="submit" size="sm" disabled={!text.trim()} aria-label={t('tracker.q.add')} data-testid="question-add"><Plus className="nav-icon" aria-hidden="true" /></Button>
      </form>
      {qs.length > 0 && (
        <ul className="labs__hist">
          {qs.map((q) => (
            <li key={q.id}>
              <SwipeRow id={q.id} revealed={revealed === q.id} setRevealed={setRevealed} onRemove={() => { setRevealed(null); void removeVisitItem(q); }} label={q.text} testId="question-item">
                <div className={`q-row${q.answered ? ' q-row--done' : ''}`}>
                  <Tick label={t('tracker.q.open')} checked={!!q.answered} onChange={(e) => void setAnswered(q.id, e.target.checked)} data-testid="question-tick" />
                  <span className="q-row__text" data-testid="question-text">{q.text}</span>
                </div>
              </SwipeRow>
            </li>
          ))}
        </ul>
      )}
      <div className="field">
        <span className="field__label">{t('tracker.q.visit')}</span>
        {visits.length > 0 && (
          <ul className="labs__hist">
            {visits.map((v) => <li key={v.id}><button type="button" className="labs__row" onClick={() => setVisit({ entry: v })} data-testid="visit-row"><span>{shortDay(v.date, i18n.language)}{v.doctor ? ` · ${v.doctor}` : ''}</span></button></li>)}
          </ul>
        )}
        <Button onClick={() => setVisit({})} data-testid="visit-add">{t('tracker.q.visitAdd')}</Button>
      </div>
      <VisitSheet open={!!visit} onClose={() => setVisit(null)} entry={visit?.entry} />
    </Card>
  );
}

function VisitSheet({ open, onClose, entry }: { open: boolean; onClose: () => void; entry?: VisitRec }) {
  return <Sheet open={open} onClose={onClose} labelledBy="visit-sheet-title"><VisitForm key={entry?.id ?? 'new'} onClose={onClose} entry={entry} /></Sheet>;
}
function VisitForm({ onClose, entry }: { onClose: () => void; entry?: VisitRec }) {
  const { t } = useTranslation();
  const [date, setDate] = useState(entry?.date ?? dayKey());
  const [doctor, setDoctor] = useState(entry?.doctor ?? '');
  const [notes, setNotes] = useState(entry?.notes ?? '');
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) return;
    if (entry) await logUpdate('visitPrep', entry.id, { date, doctor: doctor.trim() || undefined, notes: notes.trim() } as never, t('tracker.q.visitSaved'));
    else await addVisit(date, notes, doctor);
    onClose();
  };
  return (
    <form className="sheet__body" onSubmit={save} data-testid="visit-sheet">
      <div className="sheet__head"><h2 id="visit-sheet-title" className="ui-card__title">{t('tracker.q.visitTitle')}</h2><CloseButton onClick={onClose} /></div>
      <div className="field">
        <label className="field__label" htmlFor="visit-date">{t('tracker.q.date')}</label>
        <input id="visit-date" type="date" className="ui-input field__input" value={date} max={dayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} data-testid="visit-date" />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="visit-doctor">{t('tracker.q.doctor')}</label>
        <input id="visit-doctor" className="ui-input field__input" value={doctor} onChange={(e) => setDoctor(e.target.value)} autoComplete="off" data-testid="visit-doctor" />
      </div>
      <div className="field">
        <label className="field__label" htmlFor="visit-notes">{t('tracker.q.notes')}</label>
        <textarea id="visit-notes" className="ui-input field__input field__input--area" value={notes} onChange={(e) => setNotes(e.target.value)} data-testid="visit-notes" />
      </div>
      <div className="sheet__actions">
        {entry && <RemoveButton onClick={() => { onClose(); void removeVisitItem(entry); }} data-testid="visit-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!notes.trim()} data-testid="visit-save">{t('tracker.h.save')}</Button>
      </div>
    </form>
  );
}
