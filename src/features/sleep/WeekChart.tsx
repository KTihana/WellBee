import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Card, Segmented } from '../../components/ui';
import type { DateKey, SleepEntry } from '../../lib/db/entities.ts';
import { goalPill, weekTop, weekSeries, type Usual } from '../../lib/sleep.ts';
import { SLEEP_SCALE } from '../today/scales.ts';
import { lenText } from './format.ts';
import { NightSheet } from './Sheets.tsx';
import './strings.ts';
import { GoalKey } from './SleepGoal.tsx';
import { useSleepGoal } from './useSleepGoal.ts';

interface Props { end: DateKey; selected: DateKey; entries: SleepEntry[]; usual: Usual; onPick: (d: DateKey) => void }
type SleepRange = 7 | 30 | 'all';

/**
 * Multi-range sleep bar chart (7 nights, 30 nights, or all logged nights, oldest left):
 * - Consistent 2-line day/month ticks whenever dates are shown (so 1–9 and 10–31 align identically).
 * - Non-breaking units in Best/Shortest footer so "h" never wraps onto its own line.
 * - Horizontally scrollable plot when viewing 30 or all nights so bars stay readable and tappable.
 */
export function WeekChart({ end, selected, entries, usual, onPick }: Props) {
  const { t, i18n } = useTranslation();
  const [range, setRange] = useState<SleepRange>(7);
  const [logDay, setLogDay] = useState<DateKey | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const loc = lang === 'hr' ? 'hr-HR' : 'en-GB';
  const week = weekSeries(entries, end, undefined, range);
  const counted = week.filter((d) => d.minutes != null);
  const logged = week.filter((d) => d.logged).length;
  const hasGaps = week.length > 1 && Math.round((Date.parse(week[week.length - 1].date) - Date.parse(week[0].date)) / 864e5) >= week.length;
  const showDates = hasGaps || range !== 7;
  const avg = counted.length ? Math.round(counted.reduce((s, d) => s + d.minutes!, 0) / counted.length) : undefined;
  const goal = useSleepGoal();
  const top = weekTop(Math.max(0, ...counted.map((d) => d.minutes!)), goal);
  const y = (min: number) => `${(min / 60 / top) * 100}%`;
  const hours = (min: number) => (min / 60).toLocaleString(loc, { maximumFractionDigits: 1 });
  const dayName = (d: string, style: 'long' | 'short') => new Date(`${d}T12:00:00`).toLocaleDateString(loc,
    style === 'long' ? { weekday: 'long', day: 'numeric', month: 'short' } : showDates ? { day: 'numeric', month: 'short' } : { weekday: 'short' });
  const dateParts = (d: string) => {
    const dt = new Date(`${d}T12:00:00`);
    return {
      num: dt.toLocaleDateString(loc, { day: 'numeric' }),
      mon: dt.toLocaleDateString(loc, { month: 'short' }),
    };
  };
  const level = (q?: number) => (q ? t(`today.sleep.level.${SLEEP_SCALE[q - 1].key}`) : '');
  const labelOf = (d: (typeof week)[number]) => d.minutes != null ? [dayName(d.date, 'long'), lenText(t, d.minutes), level(d.quality)].filter(Boolean).join(', ')
    : d.logged ? t('sleep.week.barQ', { day: dayName(d.date, 'long'), q: level(d.quality) }) : t('sleep.week.barNone', { day: dayName(d.date, 'long') });
  const pill = goalPill(avg, goal);
  const chip = pill ? t(pill.kind === 'under' ? 'sleep.week.under' : 'sleep.week.over', { len: lenText(t, pill.min) }) : null;
  const sorted = [...counted].sort((a, b) => b.minutes! - a.minutes!);
  const best = sorted[0], short = sorted[sorted.length - 1];
  const openLog = (d: DateKey) => { onPick(d); setLogDay(d); };
  const title = range === 'all' ? t('sleep.week.titleAll') : t('sleep.week.titleN', { n: range });
  const scrollable = week.length > 7;

  useEffect(() => {
    if (scrollable && scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
  }, [range, week.length, scrollable]);

  return (
    <Card className="sleep-week" data-testid="sleep-week" data-empty={logged ? undefined : ''}>
      <div className="sleep-week__head">
        <div className="sleep-week__title">{title}</div>
        <GoalKey />
      </div>
      <Segmented<string>
        label={t('sleep.week.rangeLabel')}
        value={String(range)}
        onChange={(v) => setRange(v === 'all' ? 'all' : (Number(v) as SleepRange))}
        options={[
          { value: '7', label: t('sleep.week.ranges.d7'), testId: 'sleep-range-7' },
          { value: '30', label: t('sleep.week.ranges.d30'), testId: 'sleep-range-30' },
          { value: 'all', label: t('sleep.week.ranges.all'), testId: 'sleep-range-all' },
        ]}
      />
      <div className="sleep-week__sum">
        {avg != null ? (
          <div className="sleep-week__avg">
            <span className="sleep-week__big">{lenText(t, avg)}</span>
            <span className="sleep-week__avg-word">{t('sleep.week.average')}</span>
            {chip && <span className="sleep-week__chip" data-testid="sleep-week-chip">{chip}</span>}
          </div>
        ) : null}
        <div className="sleep-week__sub">{logged ? (range === 'all' ? t('sleep.week.loggedAll', { n: logged }) : t('sleep.week.logged', { n: logged, total: range })) : null}</div>
      </div>
      <div className={`sleep-week__scroll${scrollable ? ' sleep-week__scroll--x' : ''}`} ref={scrollRef}>
        <div className="sleep-week__chart" style={{ '--wk-cols': week.length } as CSSProperties}>
          <div className="sleep-week__zone" aria-hidden="true"><span className="sleep-week__line" style={{ bottom: y(goal) }} /></div>
          <div className="sleep-week__plot" role="group" aria-label={title}>
            {week.map((d) => {
              const q = d.quality ? SLEEP_SCALE[d.quality - 1] : undefined;
              const on = d.date === selected;
              const dp = showDates ? dateParts(d.date) : null;
              return (
                <button key={d.date} type="button" className="sleep-bar" aria-pressed={on} aria-label={labelOf(d)} onClick={() => (d.logged ? onPick(d.date) : openLog(d.date))}
                  style={q ? ({ '--bar': q.colour, '--bar-ink': q.ink } as CSSProperties) : undefined} data-testid="sleep-bar" data-date={d.date}>
                  <span className="sleep-bar__zone" aria-hidden="true">
                    {d.minutes != null ? (
                      <span className="sleep-bar__fill" style={{ height: y(d.minutes) }}>{hours(d.minutes)}</span>
                    ) : d.logged ? <span className="sleep-bar__dot" />
                      : <span className="sleep-bar__ghost"><Plus className="sleep-bar__plus" aria-hidden="true" /></span>}
                  </span>
                  <span className="sleep-bar__day" aria-hidden="true">
                    {dp ? (
                      <>
                        <span className="sleep-bar__num">{dp.num}</span>
                        <span className="sleep-bar__mon">{dp.mon}</span>
                      </>
                    ) : dayName(d.date, 'short')}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>{week.map((d) => <tr key={d.date}><th scope="row">{dayName(d.date, 'long')}</th><td>{d.minutes != null ? lenText(t, d.minutes) : d.logged ? t('sleep.week.noTimes') : '-'}</td><td>{level(d.quality)}</td></tr>)}</tbody>
      </table>
      {counted.length >= 3 && (
        <div className="sleep-week__foot" data-testid="sleep-week-foot">
          <span className="sleep-week__stat">{t('sleep.week.bestLabel', { best: dayName(best.date, 'short'), bh: hours(best.minutes!) })}</span>
          <span className="sleep-week__stat">{t('sleep.week.shortLabel', { short: dayName(short.date, 'short'), sh: hours(short.minutes!) })}</span>
        </div>
      )}
      <NightSheet open={!!logDay} onClose={() => setLogDay(null)} date={logDay ?? end} usual={usual} />
    </Card>
  );
}
