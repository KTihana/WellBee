import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, CloseButton, Disclosure, TimeStepper, RemoveButton } from '../../components/ui';
import type { DateKey, SleepEntry } from '../../lib/db/entities.ts';
import { logCreate, logRemove, logUpdate } from '../../lib/log';
import { NAP_LENGTHS, napEntry, type Usual } from '../../lib/sleep.ts';
import { Choice } from '../calendar/ScheduleFields.tsx';
import { Sheet } from '../calendar/Sheet.tsx';
import { SLEEP_ICONS } from '../../components/ui/FaceIcons.tsx';
import { FaceRow } from '../../components/ui/FaceRow.tsx';
import { SLEEP_SCALE } from '../today/scales.ts';
import { timeKey } from '../water/water.ts';
import { DreamFields, type DreamInput } from './DreamFields.tsx';
import { detailsPatch, detailsSummary, initialDetails, SleepMoreFields, SleepTimesFields, type Details } from './SleepDetails.tsx';
import './strings.ts';

type Quality = NonNullable<SleepEntry['quality']>;

/** The face row used on Today and here: one tap picks the quality. */
export function QualityRow({ value, onPick, label }: { value?: number; onPick: (q: Quality) => void; label: string }) {
  const { t } = useTranslation();
  return (
    <FaceRow label={label} selected={value ? String(value) : undefined} onPick={(id) => onPick(Number(id) as Quality)}
      options={SLEEP_SCALE.map((s, i) => { const Icon = SLEEP_ICONS[i]; return { id: String(s.value), icon: <Icon />, label: t(`today.sleep.level.${s.key}`), colour: s.colour, ink: s.ink }; })} />
  );
}

interface NightProps { open: boolean; onClose: () => void; date: DateKey; entry?: SleepEntry; usual: Usual; }

/** Edit or add a night: quality up front (one tap), bed and wake times (pre-filled with her usual times); wake-ups, rested and disturbances behind More, closed every time. */
export function NightSheet({ open, onClose, date, entry, usual }: NightProps) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="night-sheet-title">
      <NightForm key={`${entry?.id ?? 'new'}-${date}`} onClose={onClose} date={date} entry={entry} usual={usual} />
    </Sheet>
  );
}

function NightForm({ onClose, date, entry, usual }: Omit<NightProps, 'open'>) {
  const { t } = useTranslation();
  const [quality, setQuality] = useState<Quality | undefined>(entry?.quality);
  const [more, setMore] = useState(false);
  const [d, setD] = useState<Details>(() => initialDetails(entry, usual));
  const set = (p: Partial<Details>) => setD((x) => ({ ...x, ...p }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = { ...detailsPatch(d, date), ...(quality ? { quality } : {}) };
    const ok = entry ? await logUpdate('sleepLog', entry.id, data, t('sleep.updated')) : !!(await logCreate('sleepLog', { date, ...data }, t('sleep.saved')));
    if (ok) onClose();
  };
  const summary = detailsSummary(t, d);
  return (
    <form className="sheet__body" onSubmit={save}>
      <div className="sheet__head">
        <h2 id="night-sheet-title" className="ui-card__title">{entry ? t('sleep.editTitle') : t('sleep.newTitle')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <QualityRow value={quality} onPick={setQuality} label={t('sleep.quality')} />
      <SleepTimesFields d={d} set={set} date={date} />
      <Disclosure open={more} onToggle={() => setMore(!more)} testId="night-more">{more ? t('sleep.less') : <>{t('sleep.more')}{summary && <span className="ui-muted"> · {summary}</span>}</>}</Disclosure>
      {more && <SleepMoreFields d={d} set={set} />}
      <div className="sheet__actions">
        {entry && <RemoveButton onClick={() => { void logRemove('sleepLog', entry.id, t('sleep.removed')); onClose(); }} data-testid="night-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" data-testid="night-save">{t('sleep.save')}</Button>
      </div>
    </form>
  );
}

/** Add or edit a nap: start time (now by default) and a length chip. Counted apart from the night. Editing shows Remove next to Save. */
export function NapSheet({ open, onClose, date, entry }: { open: boolean; onClose: () => void; date: DateKey; entry?: SleepEntry }) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="nap-sheet-title">
      <NapForm key={`${open}-${entry?.id ?? 'new'}`} onClose={onClose} date={date} entry={entry} />
    </Sheet>
  );
}

function NapForm({ onClose, date, entry }: { onClose: () => void; date: DateKey; entry?: SleepEntry }) {
  const { t } = useTranslation();
  const [start, setStart] = useState(entry?.bedTime ?? timeKey());
  const [len, setLen] = useState<number>(entry?.durationMin ?? 30);
  const lengths = NAP_LENGTHS.includes(len as (typeof NAP_LENGTHS)[number]) ? [...NAP_LENGTHS] : [...NAP_LENGTHS, len].sort((a, b) => a - b);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = napEntry(date, start, len);
    const ok = entry ? await logUpdate('sleepLog', entry.id, data, t('sleep.nap.updated')) : !!(await logCreate('sleepLog', data, t('sleep.nap.saved')));
    if (ok) onClose();
  };
  return (
    <form className="sheet__body" onSubmit={save}>
      <div className="sheet__head">
        <h2 id="nap-sheet-title" className="ui-card__title">{entry ? t('sleep.nap.editTitle') : t('sleep.nap.title')}</h2>
        <CloseButton onClick={onClose} />
      </div>
      <div className="field">
        <span className="field__label">{t('sleep.nap.start')}</span>
        <TimeStepper value={start} onChange={setStart} label={t('sleep.nap.start')} testId="nap-start" />
      </div>
      <div className="field">
        <span className="field__label">{t('sleep.nap.length')}</span>
        <Choice label={t('sleep.nap.length')} cols={lengths.length} options={lengths.map((m) => ({ key: String(m), label: t('sleep.nap.len', { min: m }), on: len === m, onPick: () => setLen(m), testId: `nap-len-${m}` }))} />
      </div>
      <span className="ui-muted">{t('sleep.nap.separate')}</span>
      <div className="sheet__actions">
        {entry && <RemoveButton onClick={() => { void logRemove('sleepLog', entry.id, t('sleep.nap.removed')); onClose(); }} data-testid="nap-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" data-testid="nap-save">{t('sleep.nap.save')}</Button>
      </div>
    </form>
  );
}

/** Add a dream for a night (the same fields as Today's check-in). */
export function DreamSheet({ open, onClose, date, dictate }: { open: boolean; onClose: () => void; date: DateKey; /** start the microphone at once */ dictate?: boolean }) {
  const { t } = useTranslation();
  const save = (d: DreamInput) => { onClose(); void logCreate('dreams', { date, ...d }, t('sleep.dreamFields.saved')); };
  return (
    <Sheet open={open} onClose={onClose} labelledBy="dream-sheet-title">
      <div className="sheet__body">
        <div className="sheet__head">
          <h2 id="dream-sheet-title" className="ui-card__title">{t('sleep.dream.addTitle')}</h2>
          <CloseButton onClick={onClose} />
        </div>
        <DreamFields onSave={save} autoDictate={dictate} />
      </div>
    </Sheet>
  );
}
