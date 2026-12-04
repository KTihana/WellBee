import { useId } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Minus, Plus } from 'lucide-react';
import type { SleepEntry } from '../../lib/db/entities.ts';
import { DISTURBANCES, nightMinutes, type Usual } from '../../lib/sleep.ts';
import { TimeRange } from '../../components/ui';
import { Choice } from '../calendar/ScheduleFields.tsx';
import { dayKey } from '../water/water.ts';
import { lenText, nightLabel } from './format.ts';
import './strings.ts';

/** The optional night details (behind "More"): bed and wake (pre-filled), wake-ups, rested, disturbances. */
export interface Details { bed: string; wake: string; awakenings?: number; rested?: boolean; tags: string[] }

/** Pre-filled: the entry's own values, else her usual times (median of the last 14 nights, or the profile defaults). */
export function initialDetails(entry: SleepEntry | undefined, usual: Pick<Usual, 'bed' | 'wake'>): Details {
  return { bed: entry?.bedTime ?? usual.bed, wake: entry?.wakeTime ?? usual.wake, awakenings: entry?.awakenings, rested: entry?.rested, tags: entry?.disturbances ?? [] };
}

/** What to store. The length is computed across midnight and DST from the times. */
export function detailsPatch(d: Details, date: string): Partial<SleepEntry> {
  return { bedTime: d.bed, wakeTime: d.wake, durationMin: nightMinutes(date, d.bed, d.wake), awakenings: d.awakenings, rested: d.rested, disturbances: d.tags };
}

/** Bed and wake on one line with the shared stepper (tap a time, then - / +). The length follows live; the night is named plainly above. */
export function SleepTimesFields({ d, set, date }: { d: Details; set: (p: Partial<Details>) => void; date: string }) {
  const { t, i18n } = useTranslation();
  const len = nightMinutes(date, d.bed, d.wake);
  return (
    <div className="sheet__extra" data-testid="sleep-times">
      <span className="ui-muted" data-testid="sleep-night-label">{nightLabel(t, i18n.language, date, dayKey())}</span>
      <TimeRange start={d.bed} end={d.wake} onStart={(v) => set({ bed: v })} onEnd={(v) => set({ wake: v })}
        startLabel={t('sleep.bed')} endLabel={t('sleep.wake')} startShort={t('sleep.bedShort')} endShort={t('sleep.wakeShort')}
        summary={len != null ? t('sleep.lengthIs', { len: lenText(t, len) }) : t('sleep.sameTime')} />
    </div>
  );
}

/** One short line for the closed "More" row: what is already filled in (wake-ups, rested, disturbances). */
export function detailsSummary(t: TFunction, d: Details): string {
  const parts: string[] = [];
  if (d.awakenings) parts.push(t('sleep.wakeUps', { count: d.awakenings }));
  if (d.rested !== undefined) parts.push(t(d.rested ? 'sleep.rested' : 'sleep.notRested'));
  parts.push(...d.tags.map((k) => t(`sleep.dist.${k}`)));
  return parts.length > 3 ? `${parts.slice(0, 3).join(', ')} +${parts.length - 3}` : parts.join(', ');
}

/** The rest of the night details (behind "More"): wake-ups, rested, disturbances. */
export function SleepMoreFields({ d, set }: { d: Details; set: (p: Partial<Details>) => void }) {
  const { t } = useTranslation();
  const uid = useId();
  const toggle = (k: string) => set({ tags: d.tags.includes(k) ? d.tags.filter((x) => x !== k) : [...d.tags, k] });
  const n = d.awakenings ?? 0;
  return (
    <div className="sheet__extra" data-testid="sleep-details">
      <div className="sleep-step">
        <span className="field__label" id={`${uid}-a`}>{t('sleep.wakeUpsLabel')}</span>
        <div className="sleep-step__ctl" role="group" aria-labelledby={`${uid}-a`}>
          <button type="button" className="icon-btn" aria-label={t('sleep.less1')} disabled={n <= 0} onClick={() => set({ awakenings: Math.max(0, n - 1) })} data-testid="wake-minus"><Minus className="nav-icon" aria-hidden="true" /></button>
          <span className="sleep-step__val" data-testid="wake-count" aria-live="polite">{n}</span>
          <button type="button" className="icon-btn" aria-label={t('sleep.more1')} disabled={n >= 9} onClick={() => set({ awakenings: n + 1 })} data-testid="wake-plus"><Plus className="nav-icon" aria-hidden="true" /></button>
        </div>
      </div>
      <div className="field">
        <span className="field__label">{t('sleep.restedLabel')}</span>
        <Choice label={t('sleep.restedLabel')} cols={2} options={[true, false].map((v) => ({ key: String(v), label: t(v ? 'sleep.yes' : 'sleep.no'), on: d.rested === v, onPick: () => set({ rested: d.rested === v ? undefined : v }), testId: `rested-${v ? 'yes' : 'no'}` }))} />
      </div>
      <div className="field">
        <span className="field__label">{t('sleep.disturbed')}</span>
        <Choice label={t('sleep.disturbed')} cols={4} options={DISTURBANCES.map((k) => ({ key: k, label: t(`sleep.dist.${k}`), on: d.tags.includes(k), onPick: () => toggle(k), testId: `dist-${k}` }))} />
      </div>
    </div>
  );
}

/** Everything together (Today's check-in keeps it behind its own More). */
export function SleepDetailsFields({ d, set, date }: { d: Details; set: (p: Partial<Details>) => void; date: string }) {
  return <><SleepTimesFields d={d} set={set} date={date} /><SleepMoreFields d={d} set={set} /></>;
}
