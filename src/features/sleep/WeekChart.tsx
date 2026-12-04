import { useState, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Card } from '../../components/ui';
import type { DateKey, SleepEntry } from '../../lib/db/entities.ts';
import { goalPill, weekTop, weekSeries, type Usual } from '../../lib/sleep.ts';
import { SLEEP_SCALE } from '../today/scales.ts';
import { lenText } from './format.ts';
import { NightSheet } from './Sheets.tsx';
import './strings.ts';
import { GoalKey } from './SleepGoal.tsx';
import { useSleepGoal } from './useSleepGoal.ts';

interface Props { end: DateKey; selected: DateKey; entries: SleepEntry[]; usual: Usual; onPick: (d: DateKey) => void }

/** Top of the bar scale in hours: the goal or the longest night, whichever is more, plus 45 min of headroom, so a goal-length night is a long bar near the top. */

/**
 * Seven nights (oldest left), per docs/design-ref/last-7-nights: the week's average big with a chip when off the goal, then one bar
 * per night (height = length, value on top, filled with the mood colour of that night's sleep rating, cream when unrated; the picked night gets a heavier outline) over a dashed goal line, the day name below.
 * A night with only a rating is a dot on the baseline; an empty day is a dashed "+" box that opens the log sheet for that night.
 * Footer: best and shortest night once 3 nights have times, else a nudge with "Log a night" (the latest empty night).
 * Every column is a button with a full text label, and a visually hidden table repeats the values.
 */
export function WeekChart({ end, selected, entries, usual, onPick }: Props) {
  const { t, i18n } = useTranslation();
  const [logDay, setLogDay] = useState<DateKey | null>(null);
  const lang = i18n.language === 'hr' ? 'hr' : 'en';
  const loc = lang === 'hr' ? 'hr-HR' : 'en-GB';
  const week = weekSeries(entries, end);
  const counted = week.filter((d) => d.minutes != null);
  const logged = week.filter((d) => d.logged).length;
  const hasGaps = week.length > 1 && Math.round((Date.parse(week[week.length - 1].date) - Date.parse(week[0].date)) / 864e5) >= week.length;
  const avg = counted.length ? Math.round(counted.reduce((s, d) => s + d.minutes!, 0) / counted.length) : undefined;
  const goal = useSleepGoal();
  const top = weekTop(Math.max(0, ...counted.map((d) => d.minutes!)), goal);
  const y = (min: number) => `${(min / 60 / top) * 100}%`;
  const hours = (min: number) => (min / 60).toLocaleString(loc, { maximumFractionDigits: 1 });
  const dayName = (d: string, style: 'long' | 'short') => new Date(`${d}T12:00:00`).toLocaleDateString(loc,
    style === 'long' ? { weekday: 'long', day: 'numeric', month: 'short' } : hasGaps ? { day: 'numeric', month: 'short' } : { weekday: 'short' });
  const level = (q?: number) => (q ? t(`today.sleep.level.${SLEEP_SCALE[q - 1].key}`) : '');
  const labelOf = (d: (typeof week)[number]) => d.minutes != null ? [dayName(d.date, 'long'), lenText(t, d.minutes), level(d.quality)].filter(Boolean).join(', ')
    : d.logged ? t('sleep.week.barQ', { day: dayName(d.date, 'long'), q: level(d.quality) }) : t('sleep.week.barNone', { day: dayName(d.date, 'long') });
  const pill = goalPill(avg, goal); /* on goal: no pill, as in the reference */
  const chip = pill ? t(pill.kind === 'under' ? 'sleep.week.under' : 'sleep.week.over', { len: lenText(t, pill.min) }) : null;
  const sorted = [...counted].sort((a, b) => b.minutes! - a.minutes!);
  const best = sorted[0], short = sorted[sorted.length - 1];
  const openLog = (d: DateKey) => { onPick(d); setLogDay(d); };
  return (
    <Card className="sleep-week" data-testid="sleep-week" data-empty={logged ? undefined : ''}>
      <div className="sleep-week__head">
        <div className="sleep-week__title">{t('sleep.week.title')}</div>
        <GoalKey />
      </div>
      <div className="sleep-week__sum">
        {avg != null ? (
          <div className="sleep-week__avg">
            <span className="sleep-week__big">{lenText(t, avg)}</span>
            <span className="sleep-week__avg-word">{t('sleep.week.average')}</span>
            {chip && <span className="sleep-week__chip" data-testid="sleep-week-chip">{chip}</span>}
          </div>
        ) : null}
        <div className="sleep-week__sub">{logged ? t('sleep.week.logged', { n: logged }) : null}</div>
      </div>
      <div className="sleep-week__chart">
        <div className="sleep-week__zone" aria-hidden="true"><span className="sleep-week__line" style={{ bottom: y(goal) }} /></div>
        <div className="sleep-week__plot" role="group" aria-label={t('sleep.week.title')}>
          {week.map((d) => {
            const q = d.quality ? SLEEP_SCALE[d.quality - 1] : undefined;
            const on = d.date === selected;
            return (
              <button key={d.date} type="button" className="sleep-bar" aria-pressed={on} aria-label={labelOf(d)} onClick={() => (d.logged ? onPick(d.date) : openLog(d.date))}
                style={q ? ({ '--bar': q.colour, '--bar-ink': q.ink } as CSSProperties) : undefined} data-testid="sleep-bar" data-date={d.date}>
                <span className="sleep-bar__zone" aria-hidden="true">
                  {d.minutes != null ? (
                    <span className="sleep-bar__fill" style={{ height: y(d.minutes) }}>{hours(d.minutes)}</span>
                  ) : d.logged ? <span className="sleep-bar__dot" />
                    : <span className="sleep-bar__ghost"><Plus className="sleep-bar__plus" aria-hidden="true" /></span>}
                </span>
                <span className="sleep-bar__day" aria-hidden="true">{dayName(d.date, 'short')}</span>
              </button>
            );
          })}
        </div>
      </div>
      <table className="sr-only">
        <caption>{t('sleep.week.title')}</caption>
        <tbody>{week.map((d) => <tr key={d.date}><th scope="row">{dayName(d.date, 'long')}</th><td>{d.minutes != null ? lenText(t, d.minutes) : d.logged ? t('sleep.week.noTimes') : '-'}</td><td>{level(d.quality)}</td></tr>)}</tbody>
      </table>
      {counted.length >= 3 && (
        <div className="sleep-week__foot">
          <span>{t('sleep.week.bestShort', { best: dayName(best.date, 'short'), bh: hours(best.minutes!), short: dayName(short.date, 'short'), sh: hours(short.minutes!) })}</span>
        </div>
      )}
      <NightSheet open={!!logDay} onClose={() => setLogDay(null)} date={logDay ?? end} usual={usual} />
    </Card>
  );
}
