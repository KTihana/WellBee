import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, Dumbbell, ListChecks, Minus, Pill, Plus, Sparkles, Stethoscope, type LucideIcon } from 'lucide-react';
import { Segmented, SwitchRow, TimeField as TypedTime } from '../../components/ui';
import { WEEKDAY_LETTERS } from './dates.ts';
import { resizeWeekdays, spreadWeekdays } from '../../lib/recurrence.ts';
import { ensureReminders } from '../../lib/reminders/permission.ts';
import { useSettings } from '../../store/settings.ts';
import type { ReminderOffset } from '../../lib/db/entities.ts';
import '../reminders/strings.ts';
import './strings.ts';

export type Repeat = 'none' | 'daily' | 'weekly' | 'every';
export const REPEATS: Repeat[] = ['none', 'daily', 'weekly', 'every'];
const TIMES: { key: 'morning' | 'midday' | 'evening'; at: string }[] = [{ key: 'morning', at: '08:00' }, { key: 'midday', at: '12:00' }, { key: 'evening', at: '18:00' }];
const DURATIONS = [15, 30, 45, 60];

export interface ChoiceOption { key: string; label: string; sub?: string; icon?: ReactNode; on: boolean; onPick: () => void; testId?: string }
/** Equal-width option grid: fills the row exactly, one height everywhere. 5 options = 3 + 2 wide ones (still full rows). */
export function Choice({ label, options, cols, split, inline }: { label: string; options: ChoiceOption[]; cols?: number; split?: boolean; inline?: boolean }) {
  const n = cols ?? options.length;
  return (
    <div className={`opts opts--${n}${split ? ' opts--split' : ''}${inline ? ' opts--inline' : ''}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.key} type="button" className={`opt${o.on ? ' opt--on' : ''}`} aria-pressed={o.on} onClick={o.onPick} data-testid={o.testId}>
          {o.icon}
          <span className="opt__label">{o.label}</span>
          {o.sub !== undefined && <span className="opt__sub">{o.sub}</span>}
        </button>
      ))}
    </div>
  );
}

export interface Schedule { time: string; customTime: boolean; repeat: Repeat; days: number[]; interval: number; duration: string; customDur: boolean; remind?: ReminderOffset }
export function initialSchedule(o: { time?: string; durationMin?: number; remindMin?: ReminderOffset; repeat?: Repeat; days?: number[]; interval?: number }): Schedule {
  return {
    time: o.time ?? '', customTime: !!o.time && !TIMES.some((x) => x.at === o.time),
    repeat: o.repeat ?? 'none', days: o.days ?? [], interval: Math.max(2, o.interval ?? 2),
    duration: o.durationMin ? String(o.durationMin) : '', customDur: !!o.durationMin && !DURATIONS.includes(o.durationMin), remind: o.remindMin,
  };
}
/** `[schedule, patch]`: patch merges fields. */
export function useSchedule(init: Parameters<typeof initialSchedule>[0]): [Schedule, (p: Partial<Schedule>) => void] {
  const [s, setS] = useState(() => initialSchedule(init));
  return [s, (p) => setS((x) => ({ ...x, ...p }))];
}

const KIND_ICONS: Record<string, LucideIcon> = { workout: Dumbbell, skincare: Sparkles, supplement: Pill, checkup: Stethoscope, custom: ListChecks };

/** Kind picker with small icons. `labels` maps kind -> text; 5 kinds split 3 + 2, 4 kinds are 4 columns. */
export function KindField({ kinds, value, labels, onPick, testPrefix }: { kinds: string[]; value: string; labels: Record<string, string>; onPick: (k: string) => void; testPrefix: string }) {
  const { t } = useTranslation();
  const options: ChoiceOption[] = kinds.map((k) => {
    const Icon = KIND_ICONS[k] ?? ListChecks;
    return { key: k, label: labels[k], icon: <Icon className="opt__icon" aria-hidden="true" />, on: value === k, onPick: () => onPick(k), testId: `${testPrefix}-${k}` };
  });
  return (
    <div className="field">
      <span className="field__label">{t('calendar.sheet.kind')}</span>
      <Choice label={t('calendar.sheet.kind')} options={options} split={kinds.length === 5} cols={kinds.length === 5 ? undefined : 2} inline={kinds.length !== 5} />
    </div>
  );
}

interface P { s: Schedule; set: (p: Partial<Schedule>) => void }

export function TimeField({ s, set }: P) {
  const { t } = useTranslation();
  const options: ChoiceOption[] = [
    ...TIMES.map((x) => {
      const on = s.time === x.at && !s.customTime;
      return { key: x.key, label: t(`calendar.sheet.${x.key}`), sub: x.at, on, onPick: () => set({ customTime: false, time: on ? '' : x.at }), testId: `time-${x.key}` };
    }),
    { key: 'custom', label: t('calendar.sheet.custom'), sub: s.customTime && s.time ? s.time : t('calendar.sheet.pick'), on: s.customTime, onPick: () => set(s.customTime ? { customTime: false, time: '' } : { customTime: true }), testId: 'time-custom' },
  ];
  return (
    <div className="field">
      <span className="field__label">{t('calendar.sheet.time')}</span>
      <Choice label={t('calendar.sheet.time')} options={options} />
      {s.customTime && <TypedTime label={t('calendar.sheet.time')} allowEmpty value={s.time} onChange={(v) => set({ time: v })} testId="time-input" />}
    </div>
  );
}

/** Repeat pill + weekday chips (Some days) or the interval stepper (Every X days). `fallbackDay` = ISO weekday used when none is picked. */
export function RepeatField({ s, set, fallbackDay }: P & { fallbackDay: number }) {
  const { t, i18n } = useTranslation();
  const letters = WEEKDAY_LETTERS[i18n.language === 'hr' ? 'hr' : 'en'];
  const days = s.days.length ? s.days : [fallbackDay];
  return (
    <>
      <div className="field">
        <span className="field__label">{t('calendar.sheet.repeat')}</span>
        <Choice label={t('calendar.sheet.repeat')} cols={2} options={REPEATS.map((r) => ({ key: r, label: t(`calendar.sheet.rep.${r}`), on: r === s.repeat, onPick: () => set({ repeat: r, ...(r === 'weekly' && !s.days.length ? { days: spreadWeekdays(3) } : {}) }), testId: `repeat-${r}` }))} />
      </div>
      {s.repeat === 'weekly' && (
        <div className="field">
          <span className="field__label">{t('calendar.sheet.weekdays')}</span>
          <div className="stepper stepper--fit" role="group" aria-label={t('calendar.sheet.perWeek')}>
            <button type="button" className="stepper__btn" aria-label="-" disabled={days.length <= 1} onClick={() => set({ days: resizeWeekdays(days, days.length - 1) })}><Minus className="nav-icon" aria-hidden="true" /></button>
            <span className="stepper__val" data-testid="per-week">{t('routines.perWeek', { count: days.length })}</span>
            <button type="button" className="stepper__btn" aria-label="+" disabled={days.length >= 7} onClick={() => set({ days: resizeWeekdays(days, days.length + 1) })}><Plus className="nav-icon" aria-hidden="true" /></button>
          </div>
          <div className="cal-days" role="group" aria-label={t('calendar.sheet.weekdays')}>
            {letters.map((l, i) => {
              const on = days.includes(i + 1);
              return <button key={i} type="button" className={`cal-day-chip${on ? ' cal-day-chip--on' : ''}`} aria-pressed={on} aria-label={t(`calendar.wd.${i}`)}
                onClick={() => set({ days: on ? days.filter((x) => x !== i + 1) : [...days, i + 1] })}>{l}</button>;
            })}
          </div>
        </div>
      )}
      {s.repeat === 'every' && (
        <div className="field">
          <span className="field__label">{t('calendar.sheet.every')}</span>
          <div className="stepper stepper--fit" role="group" aria-label={t('calendar.sheet.every')}>
            <button type="button" className="stepper__btn" aria-label="-" disabled={s.interval <= 2} onClick={() => set({ interval: Math.max(2, s.interval - 1) })}><Minus className="nav-icon" aria-hidden="true" /></button>
            <span className="stepper__val" data-testid="interval">{t('calendar.sheet.nDays', { n: s.interval })}</span>
            <button type="button" className="stepper__btn" aria-label="+" disabled={s.interval >= 365} onClick={() => set({ interval: Math.min(365, s.interval + 1) })}><Plus className="nav-icon" aria-hidden="true" /></button>
          </div>
        </div>
      )}
    </>
  );
}

export function DurationField({ s, set }: P) {
  const { t } = useTranslation();
  const options: ChoiceOption[] = [
    ...DURATIONS.map((m) => {
      const on = s.duration === String(m) && !s.customDur;
      return { key: String(m), label: `${m} min`, on, onPick: () => set({ customDur: false, duration: on ? '' : String(m) }) };
    }),
    { key: 'other', label: t('calendar.sheet.other'), on: s.customDur, onPick: () => set(s.customDur ? { customDur: false, duration: '' } : { customDur: true }), testId: 'dur-other' },
  ];
  return (
    <div className="field">
      <span className="field__label">{t('calendar.sheet.duration')}</span>
      <Choice label={t('calendar.sheet.duration')} options={options} />
      {s.customDur && <input type="number" min={1} max={600} inputMode="numeric" aria-label={t('calendar.sheet.duration')} className="ui-input field__input" value={s.duration} onChange={(e) => set({ duration: e.target.value })} placeholder="min" />}
    </div>
  );
}

export const durationOf = (s: Schedule): number | undefined => (Number(s.duration) > 0 ? Number(s.duration) : undefined);

export const remindOf = (s: Schedule): ReminderOffset | undefined => (s.time ? s.remind : undefined);

/** "Remind me" switch (off by default, only with a time) and, when on, the When pills. Turning it on asks for notification permission once. */
export function ReminderField({ s, set }: P) {
  const { t } = useTranslation();
  const master = useSettings((x) => x.remindersOn);
  const [blocked, setBlocked] = useState<string | null>(null);
  const on = s.remind !== undefined && !!s.time;
  const toggle = async () => {
    if (on) { set({ remind: undefined }); setBlocked(null); return; }
    set({ remind: s.remind ?? 0 });
    if (master) return;
    const p = await ensureReminders();
    setBlocked(p === 'granted' ? null : p === 'unsupported' ? t('reminders.unsupported') : t('reminders.denied'));
  };
  const offsets: ReminderOffset[] = [0, 10, 30];
  return (
    <div className="field">
      <SwitchRow label={t('reminders.remindMe')} icon={<Bell className="opt__icon" aria-hidden="true" />} on={on} disabled={!s.time} onToggle={() => void toggle()} testId="remind-switch" />
      {!s.time && <span className="ui-muted">{t('reminders.pickTime')}</span>}
      {on && <Segmented label={t('reminders.when')} value={String(s.remind) as `${ReminderOffset}`} onChange={(v) => set({ remind: Number(v) as ReminderOffset })} options={offsets.map((m) => ({ value: String(m) as `${ReminderOffset}`, label: t(`reminders.off${m}`), testId: `remind-${m}` }))} />}
      {on && blocked && <span className="ui-muted" data-testid="remind-note">{blocked}</span>}
    </div>
  );
}

/** Kept for existing imports; the control lives in components/ui. */
export { SwitchRow };
