import { useState, type ReactNode } from 'react';
import { Segmented } from './Segmented.tsx';
import { TimeStepper } from './TimeStepper.tsx';

interface Props {
  start: string; end: string;
  onStart: (v: string) => void; onEnd: (v: string) => void;
  startLabel: string; endLabel: string;
  /** Short captions for the two tiles (the full labels name the stepper for screen readers). */
  startShort?: string; endShort?: string;
  /** The line under the stepper (e.g. the length of the night). Its row is always there, so nothing moves. */
  summary?: ReactNode;
  testId?: string;
}

/** Two times on one line (bed -> wake): tap one (black) and adjust it with the shared stepper. Used for sleep everywhere. */
export function TimeRange({ start, end, onStart, onEnd, startLabel, endLabel, startShort, endShort, summary, testId }: Props) {
  const [which, setWhich] = useState<'start' | 'end'>('start');
  return (
    <div className="time-range" data-testid={testId}>
      <Segmented value={which} onChange={setWhich} label={`${startLabel} / ${endLabel}`} className="time-range__tiles"
        options={[{ value: 'start', label: `${startShort ?? startLabel} ${start}`, testId: 'sleep-bed' }, { value: 'end', label: `${endShort ?? endLabel} ${end}`, testId: 'sleep-wake' }]} />
      {which === 'start'
        ? <TimeStepper key="s" value={start} onChange={onStart} label={startLabel} />
        : <TimeStepper key="e" value={end} onChange={onEnd} label={endLabel} />}
      <span className="ui-muted time-range__sum" data-testid="sleep-len">{summary}</span>
    </div>
  );
}
