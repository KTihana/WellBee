import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Chip, CloseButton, Disclosure, RemoveButton, Segmented, StartedField } from '../../components/ui';
import type { HistoryKind, HistoryRecord } from '../../lib/db/health-entities.ts';
import { useLog } from '../../lib/log';
import { ALLERGIES, FAMILY_CONDITIONS, historyStart, historyStartFields, REACTIONS, RELATIVES, SEVERITIES, VACCINES, whenText } from '../../lib/medicalHistory.ts';
import type { StartWhen } from '../../lib/approxDate.ts';
import { dayKey } from '../water/water.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { removeRecord, saveRecord } from './actions.ts';
import './strings.ts';
import './health.css';

interface Props { open: boolean; onClose: () => void; kind: HistoryKind; entry?: HistoryRecord }

/** One compact sheet for a My history record. Name first; the rest is optional. An existing record also shows its dated changes. */
export function HistorySheet({ open, onClose, kind, entry }: Props) {
  return (
    <Sheet open={open} onClose={onClose} labelledBy="history-sheet-title">
      <Form key={`${kind}${entry?.id ?? 'new'}`} onClose={onClose} kind={kind} entry={entry} />
    </Sheet>
  );
}

function Form({ onClose, kind, entry }: Omit<Props, 'open'>) {
  const { t, i18n } = useTranslation();
  const uid = useId();
  const [name, setName] = useState(entry?.name ?? '');
  const [when, setWhen] = useState(entry?.when ?? '');
  const [start, setStart] = useState<StartWhen | undefined>(entry ? historyStart(entry) : undefined);
  const [reaction, setReaction] = useState(entry?.reaction ?? '');
  const [severity, setSeverity] = useState<HistoryRecord['severity'] | ''>(entry?.severity ?? '');
  const [relative, setRelative] = useState(entry?.relative ?? '');
  const [showChanges, setShowChanges] = useState(false);
  const changes = useLog('changes').items.filter((c) => c.store === 'medicalHistory' && c.entityId === entry?.id && c.from !== undefined && c.field !== '$deleted').sort((a, b) => b.at.localeCompare(a.at));
  const vaccineKey = (VACCINES as readonly string[]).includes(name);
  const allergyKey = kind === 'allergy' && (ALLERGIES as readonly string[]).includes(name);
  const familyKey = kind === 'family' && (FAMILY_CONDITIONS as readonly string[]).includes(name);
  const ok = name.trim() !== '' || kind === 'family' && relative !== '';
  const label = kind === 'allergy' ? t('tracker.h.allergen') : kind === 'vaccine' ? t('tracker.h.vaccineName') : kind === 'family' ? t('tracker.h.condition') : t('tracker.h.name');
  const ph = kind === 'diagnosis' ? t('tracker.h.namePh') : kind === 'surgery' ? t('tracker.h.surgeryPh') : kind === 'family' ? t('tracker.h.conditionPh') : undefined;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    await saveRecord({ kind, name: name.trim(), ...(kind === 'diagnosis' ? historyStartFields(start) : { when: when.trim() || undefined }), ...(kind === 'allergy' ? { reaction: reaction.trim() || undefined, severity: severity || undefined } : {}), ...(kind === 'family' ? { relative: relative || undefined } : {}) }, entry);
    onClose();
  };
  const field = (k: string, v: string) => (k === 'severity' && v ? t(`tracker.sev.${v}`) : k === 'relative' && v ? t(`tracker.rel.${v}`) : k === 'when' ? whenText(v, i18n.language) : v);
  return (
    <form className="sheet__body" onSubmit={save} data-testid="history-sheet">
      <div className="sheet__head">
        <h2 id="history-sheet-title" className="ui-card__title">{t(`tracker.h.${kind}`)}</h2>
        <CloseButton onClick={onClose} />
      </div>
      {kind === 'family' && (
        <div className="field">
          <span className="field__label">{t('tracker.h.relative')}</span>
          <div className="ui-chips" role="group" aria-label={t('tracker.h.relative')}>
            {RELATIVES.map((r) => <Chip key={r} active={relative === r} onClick={() => setRelative(relative === r ? '' : r)} data-testid={`history-rel-${r}`}>{t(`tracker.rel.${r}`)}</Chip>)}
          </div>
        </div>
      )}
      {kind === 'allergy' && (
        <div className="ui-chips" role="group" aria-label={t('tracker.h.allergen')}>
          {ALLERGIES.map((a) => <Chip key={a} active={name === a} onClick={() => setName(name === a ? '' : a)} data-testid={`history-allergy-${a}`}>{t(`tracker.allergy.${a}`)}</Chip>)}
        </div>
      )}
      {kind === 'family' && (
        <div className="ui-chips" role="group" aria-label={t('tracker.h.condition')}>
          {FAMILY_CONDITIONS.map((fc) => <Chip key={fc} active={name === fc} onClick={() => setName(name === fc ? '' : fc)} data-testid={`history-family-${fc}`}>{t(`tracker.familyCond.${fc}`)}</Chip>)}
        </div>
      )}
      {kind === 'vaccine' && (
        <div className="ui-chips" role="group" aria-label={t('tracker.h.vaccineName')}>
          {VACCINES.map((v) => <Chip key={v} active={name === v} onClick={() => setName(name === v ? '' : v)} data-testid={`history-vac-${v}`}>{t(`tracker.vaccine.${v}`)}</Chip>)}
        </div>
      )}
      {!(kind === 'vaccine' && vaccineKey) && !allergyKey && !familyKey && (
        <div className="field">
          <label htmlFor={`${uid}-n`} className="field__label">{label}</label>
          <input id={`${uid}-n`} className="ui-input field__input" value={name} placeholder={ph} onChange={(e) => setName(e.target.value)} autoComplete="off" autoFocus={!entry} data-autofocus={!entry ? '' : undefined} data-testid="history-name" />
        </div>
      )}
      {kind === 'allergy' && (
        <>
          <div className="field">
            <span className="field__label">{t('tracker.h.reaction')}</span>
            <div className="ui-chips" role="group" aria-label={t('tracker.h.reaction')}>
              {REACTIONS.map((r) => <Chip key={r} active={reaction === r} onClick={() => setReaction(reaction === r ? '' : r)} data-testid={`history-react-${r}`}>{t(`tracker.react.${r}`)}</Chip>)}
            </div>
          </div>
          <div className="field">
            <span className="field__label">{t('tracker.h.severity')}</span>
            <Segmented<string> label={t('tracker.h.severity')} value={severity || ''} onChange={(v) => setSeverity(v === severity ? '' : (v as HistoryRecord['severity']))}
              options={SEVERITIES.map((s) => ({ value: s, label: t(`tracker.sev.${s}`), testId: `history-sev-${s}` }))} />
          </div>
        </>
      )}
      {kind === 'diagnosis' && <StartedField value={start} onChange={setStart} today={dayKey()} label={t('tracker.h.since')} testId="history-started" />}
      {kind !== 'allergy' && kind !== 'diagnosis' && (
        <div className="field">
          <label htmlFor={`${uid}-w`} className="field__label">{kind === 'vaccine' ? t('tracker.h.date') : kind === 'family' ? t('tracker.h.year') : t('tracker.h.when')}</label>
          <input id={`${uid}-w`} className="ui-input field__input" value={when} placeholder={t('tracker.h.year')} onChange={(e) => setWhen(e.target.value)} autoComplete="off" data-testid="history-when" />
        </div>
      )}
      {changes.length > 0 && (
        <>
          <Disclosure open={showChanges} onToggle={() => setShowChanges(!showChanges)} testId="history-changes">{t('tracker.h.history')}</Disclosure>
          {showChanges && <ul className="health-changes">{changes.map((c) => <li key={c.id}>{whenText(c.day, i18n.language)} · {t('tracker.h.changed', { field: t(`tracker.h.${c.field === 'when' ? 'when' : c.field}`, { defaultValue: c.field }), to: field(c.field, String(c.to ?? '')) || '-' })}</li>)}</ul>}
        </>
      )}
      <div className="sheet__actions">
        {entry && <RemoveButton onClick={() => { onClose(); void removeRecord(entry); }} data-testid="history-remove" />}
        <Button type="submit" variant="primary" className="sheet__save" disabled={!ok} data-testid="history-save">{t('tracker.h.save')}</Button>
      </div>
    </form>
  );
}
