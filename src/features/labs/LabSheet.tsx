import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton, Disclosure, RemoveButton } from '../../components/ui';
import type { LabReport } from '../../lib/db/entities.ts';
import { LAB_TESTS, flagOf, labName, labShort, labTest, parseValue } from '../../lib/labs/tests.ts';
import { logCreate, logRemove, logUpdate } from '../../lib/log';
import { dayKey } from '../water/water.ts';
import { Choice } from '../calendar/ScheduleFields.tsx';
import { Sheet } from '../calendar/Sheet.tsx';
import './strings.ts';

interface Props { open: boolean; onClose: () => void; /** a test picked already (new result for it) */ test?: string; /** edit this result */ report?: LabReport }

/** Add / edit one result: pick the test, type the value (unit and range come with the test). Date is today unless changed under More. */
export function LabSheet({ open, onClose, test, report }: Props) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="lab-sheet-title">
      <Form key={report?.id ?? test ?? 'new'} onClose={onClose} test={test} report={report} />
    </Sheet>
  );
}

function Form({ onClose, test, report }: Omit<Props, 'open'>) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const row = report?.results[0];
  const [id, setId] = useState<string | null>(row?.analyte ?? test ?? null);
  const [value, setValue] = useState(row ? String(row.value) : '');
  const [date, setDate] = useState(report?.date ?? dayKey());
  const [note, setNote] = useState(report?.note ?? '');
  const [more, setMore] = useState(false);
  const def = id ? labTest(id) : undefined;
  const num = parseValue(value);
  const ok = !!def && num !== null;
  const name = def ? labName(def, i18n.language) : '';

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!def || num === null) return;
    const result = { analyte: def.id, value: num, unit: def.unit, refLow: def.low, refHigh: def.high, flag: flagOf(def, num) };
    const data = { date, results: [result], attachmentPhotoIds: report?.attachmentPhotoIds ?? [], note: note.trim() || undefined };
    const msg = t('labs.saved', { name, value: num, unit: def.unit });
    const done = report ? await logUpdate('labs', report.id, data, msg) : !!(await logCreate('labs', data, msg));
    if (done) onClose();
  };

  return (
    <form className="sheet__body" onSubmit={save}>
      <div className="sheet__head">
        <h2 id="lab-sheet-title" className="ui-card__title">{report ? t('labs.editTitle') : t('labs.sheetTitle')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {!report && (
        <div className="field">
          <span className="field__label">{t('labs.pick')}</span>
          <Choice label={t('labs.pick')} cols={3} options={LAB_TESTS.map((x) => ({ key: x.id, label: labShort(x, i18n.language), on: id === x.id, onPick: () => setId(x.id), testId: `lab-test-${x.id}` }))} />
        </div>
      )}
      <div className="field">
        <label htmlFor={`${uid}-v`} className="field__label">{def ? `${name} (${def.unit})` : t('labs.value')}</label>
        <input id={`${uid}-v`} className="ui-input field__input" inputMode="decimal" autoComplete="off" value={value} disabled={!def} onChange={(e) => setValue(e.target.value)} autoFocus={!!def} data-testid="lab-value" />
      </div>
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="lab-more">{more ? t('labs.less') : t('labs.more')}</Disclosure>
      {more && (
        <div className="sheet__extra">
          <div className="field">
            <label htmlFor={`${uid}-d`} className="field__label">{t('labs.date')}</label>
            <input id={`${uid}-d`} type="date" className="ui-input field__input" value={date} max={dayKey()} onChange={(e) => e.target.value && setDate(e.target.value)} data-testid="lab-date" />
          </div>
          <div className="field">
            <label htmlFor={`${uid}-n`} className="field__label">{t('labs.note')}</label>
            <textarea id={`${uid}-n`} className="ui-input field__input field__input--area" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>
      )}
      <div className="sheet__actions">
        {report && (
          <RemoveButton onClick={() => { onClose(); void logRemove('labs', report.id, t('labs.removed', { name })); }} data-testid="lab-remove" />
        )}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="lab-save">{t('labs.save')}</Button>
      </div>
    </form>
  );
}
