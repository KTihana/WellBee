import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';
import { Card, DnaBadge } from '../../components/ui';
import { DEFAULTS, HOUSE, shiftTime, type Source, type SleepWindow, type Usual, type WindowTime } from '../../lib/sleep.ts';
import { dnaChangeFor, type DnaMarkerRef } from '../dna/changeFor.ts';
import { useDnaTargetProfile } from '../dna/useDnaTargets.ts';
import { DnaReason } from '../dna/DnaReason.tsx';
import '../dna/dna.css';
import './strings.ts';

type Row = 'caffeine' | 'lastMeal' | 'windDown' | 'lightsOut' | 'wake';
const ORDER: Row[] = ['caffeine', 'lastMeal', 'windDown', 'lightsOut', 'wake'];

function SourceLine({ s, row }: { s: Source; row: Row }) {
  const { t } = useTranslation();
  if (s.kind === 'dna') {
    return (
      <li className="sleep-src" data-kind="dna">
        <DnaReason items={[{ gene: s.gene, genotype: s.genotype, evidence: row === 'lightsOut' || row === 'wake' ? 'preliminary' : s.evidence, evidenceLabel: row === 'lightsOut' || row === 'wake' ? t('sleep.win.weak') : undefined,
          change: row === 'caffeine' || row === 'lastMeal' ? t(`sleep.win.src.dna.${row}`) : undefined }]} />
      </li>
    );
  }
  if (s.kind === 'chrono') {
    if (!s.faded && s.minutes === 0) return null;
    return <li className="sleep-src" data-kind="chrono"><span className="ui-muted">{s.faded ? t('sleep.win.src.chronoFaded') : t(s.later ? 'sleep.win.src.chronoLater' : 'sleep.win.src.chronoEarlier', { min: Math.abs(s.minutes) })}</span></li>;
  }
  if (s.kind === 'clamp') return null;
  const text = s.kind === 'usual' ? t('sleep.win.src.usual', { n: s.nights })
    : s.kind === 'profile' ? t('sleep.win.src.profile')
    : s.kind === 'house' ? t('sleep.win.src.house', { h: s.hours })
    : s.kind === 'cycle' ? t('sleep.win.src.cycle')
    : s.id === 'windDown' ? t('sleep.win.src.windDown', { min: s.value }) : t('sleep.win.src.lastMeal', { h: s.value });
  return <li className="sleep-src" data-kind={s.kind} data-row={row}><span className="ui-muted">{text}</span></li>;
}

interface DnaShift { markers: DnaMarkerRef[]; from: string; to: string }

/** Which of the five times her DNA actually moved, with the default it moved from (same engine targets as "What my DNA changed"). */
function dnaShifts(win: SleepWindow, usual: Usual, profile: ReturnType<typeof useDnaTargetProfile>, t: (k: string, o?: Record<string, unknown>) => string): Partial<Record<Row, DnaShift>> {
  const out: Partial<Record<Row, DnaShift>> = {};
  const hours = (h: number) => t('sleep.win.hBefore', { h });
  if (win.caffeineHours !== HOUSE.caffeineHoursBeforeBed) {
    const markers = dnaChangeFor(profile, 'sleep.caffeineCutoffHoursBeforeBed');
    if (markers.length) out.caffeine = { markers, from: hours(HOUSE.caffeineHoursBeforeBed), to: hours(win.caffeineHours) };
  }
  if (win.lastMealHours !== DEFAULTS.lastMealHoursBeforeBed) {
    const markers = dnaChangeFor(profile, 'nutrition.lateMealCutoffHoursBeforeBed');
    if (markers.length) out.lastMeal = { markers, from: hours(DEFAULTS.lastMealHoursBeforeBed), to: hours(win.lastMealHours) };
  }
  const chrono = win.lightsOut.why.some((s) => s.kind === 'chrono' && !s.faded && s.minutes !== 0);
  // the nudge is capped and faded by the window (weak evidence), so the badge says so too, like the row's Why?
  const markers = chrono ? dnaChangeFor(profile, 'sleep.chronotypeShiftMin').map((m) => ({ ...m, evidence: 'preliminary' as const })) : [];
  if (markers.length) {
    out.lightsOut = { markers, from: usual.bed, to: win.lightsOut.time };
    out.wake = { markers, from: usual.wake, to: win.wake.time };
    out.windDown = { markers, from: shiftTime(usual.bed, -DEFAULTS.windDownMin), to: win.windDown.time };
  }
  return out;
}

/** "Recommended sleep window": five times from her usual bed/wake, DNA and the house rules. Each time opens a "Why?" with its sources. */
export function WindowCard({ win, usual }: { win: SleepWindow; usual: Usual }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<Row | null>(null);
  const shifts = dnaShifts(win, usual, useDnaTargetProfile(), t as never);
  const anyShift = Object.keys(shifts).length > 0;
  const times: Record<Row, WindowTime> = { caffeine: win.caffeine, lastMeal: win.lastMeal, windDown: win.windDown, lightsOut: win.lightsOut, wake: win.wake };
  return (
    <Card className="sleep-win" data-testid="sleep-window">
      <div className="ui-card__title">{t('sleep.win.title')}</div>
      <ul className="sleep-win__list">
        {ORDER.map((r) => (
          <li key={r} className="sleep-win__item">
            <div className="sleep-win__head">
              <button type="button" className="sleep-win__row" aria-expanded={open === r} onClick={() => setOpen(open === r ? null : r)} data-testid={`win-${r}`}>
                <span className="sleep-win__label">{t(`sleep.win.${r}`)}</span>
                <span className="sleep-win__time">{times[r].time}</span>
                <span className="sleep-win__why ui-muted">{t('sleep.win.why')}<ChevronDown className="sheet__chev" aria-hidden="true" /></span>
              </button>
              {shifts[r] ? <DnaBadge {...shifts[r]} /> : anyShift && <span className="sleep-win__slot" aria-hidden="true" />}
            </div>
            {open === r && (
              <ul className="sleep-src__list" data-testid={`win-why-${r}`}>
                {times[r].why.map((s, i) => <SourceLine key={i} s={s} row={r} />)}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
