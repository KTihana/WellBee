import { useTranslation } from 'react-i18next';
import { Button, Chip, CloseButton, RemoveButton, Segmented, TimeField } from '../../components/ui';
import type { StoolEntry } from '../../lib/db/health-entities.ts';
import { useLog } from '../../lib/log';
import { BRISTOL, exactPatch, stoolsOf } from '../../lib/symptoms.ts';
import { dayKey } from '../water/water.ts';
import { Sheet } from '../calendar/Sheet.tsx';
import { removeHealth, updateHealth } from './actions.ts';
import { BloodControls, ShapeTiles, SizePicker } from './StoolParts.tsx';
import './strings.ts';
import './health.css';

/** Details of one bowel movement: time, Bristol type, and what came with it. Blood gets one calm line. */
export function StoolSheet({ id, onClose }: { /** the movement to edit; null = closed */ id: string | null; onClose: () => void }) {
  return <Sheet open={!!id} onClose={onClose} labelledBy="stool-sheet-title">{id && <Form id={id} onClose={onClose} />}</Sheet>;
}

function Form({ id, onClose }: { id: string; onClose: () => void }) {
  const { t } = useTranslation();
  const items = useLog('healthLog').items; // live, so a tap on a chip shows at once
  const e = stoolsOf(items).find((x) => x.id === id);
  const set = (patch: Partial<StoolEntry>) => e && void updateHealth(e.id, patch, t('tracker.dig.saved'));
  if (!e) return null;
  return (
    <div className="sheet__body" data-testid="stool-sheet">
      <div className="sheet__head"><h2 id="stool-sheet-title" className="ui-card__title">{t('tracker.dig.sheet')}</h2><CloseButton onClick={onClose} /></div>
      <div className="field">
        <label htmlFor="stool-date" className="field__label">{t('tracker.sx.day')}</label>
        <div className="health-when">
          <input id="stool-date" type="date" className="ui-input field__input" value={e.date} max={dayKey()} onChange={(ev) => ev.target.value && set({ date: ev.target.value })} data-testid="stool-date" />
          <TimeField id="stool-time" value={e.time} onChange={(v) => set({ time: v })} testId="stool-time" />
        </div>
      </div>
      <div className="field">
        <span className="field__label">{t('tracker.dig.type')}</span>
        <ShapeTiles entry={e} />
        <Segmented className="seg--sev" label={t('tracker.dig.exact')} value={String(e.bristol ?? '')} onChange={(v) => set(exactPatch(e, Number(v)))} testId="stool-type"
          options={BRISTOL.map((n) => ({ value: String(n), label: String(n), testId: `stool-type-${n}` }))} />
      </div>
      <SizePicker entry={e} />
      <div className="field">
        <span className="field__label">{t('tracker.dig.flags')}</span>
        <div className="ui-chips" role="group" aria-label={t('tracker.dig.flags')}>
          {(['urgency', 'pain', 'straining'] as const).map((f) => <Chip key={f} active={!!e[f]} onClick={() => set({ [f]: !e[f] || undefined } as Partial<StoolEntry>)} data-testid={`stool-flag-${f}`}>{t(`tracker.dig.flag.${f}`)}</Chip>)}
        </div>
      </div>
      <div className="field"><span className="field__label">{t('tracker.dig.bloodLabel')}</span><BloodControls entry={e} /></div>
      <div className="sheet__actions">
        <RemoveButton onClick={() => { onClose(); void removeHealth(e, t('tracker.dig.entryRemoved')); }} data-testid="stool-remove" />
        <Button type="button" variant="primary" className="sheet__save" onClick={onClose} data-testid="stool-done">{t('tracker.dig.save')}</Button>
      </div>
    </div>
  );
}
