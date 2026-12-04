import { useTranslation } from 'react-i18next';
import { phaseRanges, type CycleLayout, type Phase } from '../../lib/cycle.ts';
import './strings.ts';

const SIZE = 220, C = SIZE / 2, R = 90, W = 18;

export const PHASE_COLOUR: Record<Phase, string> = { menstrual: 'var(--color-cycle-menstrual)', follicular: 'var(--color-cycle-follicular)', ovulatory: 'var(--color-cycle-ovulation)', luteal: 'var(--color-cycle-luteal)' };

function Arc({ from, to, length, colour, phase }: { from: number; to: number; length: number; colour: string; phase: Phase }) {
  const a = Math.max(1, from), b = Math.min(length, to);
  if (b < a) return null;
  const circ = 2 * Math.PI * R;
  const len = ((b - a + 1) / length) * circ;
  return <circle className="cycle-ring__arc" data-cyc={phase} cx={C} cy={C} r={R} fill="none" stroke={colour} strokeWidth={W} strokeDasharray={`${len} ${circ - len}`} strokeDashoffset={-((a - 1) / length) * circ} />;
}

function Divider({ day, length }: { day: number; length: number }) {
  if (day <= 1 || day > length) return null;
  const a = ((day - 1) / length) * 2 * Math.PI;
  const r1 = R - W / 2, r2 = R + W / 2;
  return <line className="cycle-ring__div" x1={C + r1 * Math.cos(a)} y1={C + r1 * Math.sin(a)} x2={C + r2 * Math.cos(a)} y2={C + r2 * Math.sin(a)} />;
}

/** The cycle as a ring: the four phases as coloured arcs (the period is the menstrual arc, the ovulation window the yellow one), today's marker; "Day 19" and the phase in the middle. */
export function CycleRing({ layout, phase }: { layout: CycleLayout; phase: Phase }) {
  const { t } = useTranslation();
  const { length, day } = layout;
  const ranges = phaseRanges(layout);
  const angle = ((Math.min(day, length) - 0.5) / length) * 2 * Math.PI;
  const mx = C + R * Math.cos(angle), my = C + R * Math.sin(angle);
  return (
    <div className="ui-ring cycle-ring" role="img" aria-label={`${t('cycle.dayN', { n: day })}, ${t(`cycle.phaseLong.${phase}`)}`} data-testid="cycle-ring">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`}>
        <defs>
          <pattern id="cyc-dots" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" className="cycle-pat__bg" /><circle cx="4" cy="4" r="1.6" className="cycle-pat__ink" /></pattern>
          <pattern id="cyc-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" className="cycle-pat__bg" /><rect width="2" height="7" className="cycle-pat__ink" /></pattern>
        </defs>
        <circle className="ui-ring__track" cx={C} cy={C} r={R} fill="none" strokeWidth={W} />
        {ranges.map((r) => <Arc key={r.phase} from={r.from} to={r.to} length={length} colour={PHASE_COLOUR[r.phase]} phase={r.phase} />)}
        {length > layout.cycleLength && <Arc from={layout.cycleLength + 1} to={length} length={length} colour={PHASE_COLOUR.luteal} phase="luteal" />}
        {ranges.map((r) => <Divider key={`div-${r.phase}`} day={r.from} length={length} />)}
        <Divider day={1} length={length} />
        <line className="cycle-ring__div" x1={C + R - W / 2} y1={C} x2={C + R + W / 2} y2={C} />
        <circle className="ui-ring__edge" cx={C} cy={C} r={R + W / 2} fill="none" />
        <circle className="ui-ring__edge" cx={C} cy={C} r={R - W / 2} fill="none" />
        <circle className="cycle-ring__dot" cx={mx} cy={my} r="11" />
      </svg>
      <div className="cycle-ring__label">
        <span className="cycle-ring__phase">{t('cycle.dayWord')}</span>
        <span className="cycle-ring__day">{day}</span>
      </div>
    </div>
  );
}
