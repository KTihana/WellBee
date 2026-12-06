import { useMemo } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Coffee, Moon, Sun } from 'lucide-react';
import { Card, Tick } from '../../components/ui';
import type { DateKey, SleepEntry } from '../../lib/db/entities.ts';
import type { HabitEntry } from '../../lib/db/habit-entities.ts';
import { logCreate, logRemove, useLog } from '../../lib/log';
import { addDays } from '../../lib/recurrence.ts';
import { useSettings } from '../../store/settings.ts';
import { timeKeyOf } from '../nutrition/diary.ts';
import './strings.ts';

const TAG_MORNING_LIGHT = 'morningLight';
const TAG_BLUE_LIGHT = 'blueLightOff';
const TAG_CAFFEINE_OK = 'caffeineCutoff';

const findTag = (items: readonly HabitEntry[], date: DateKey, sub: string) =>
  items.find((e) => !e.deletedAt && e.date === date && e.kind === 'tag' && e.sub === sub);

const latestCaffeineTime = (items: readonly HabitEntry[], date: DateKey): string | null => {
  const c = items
    .filter((e) => !e.deletedAt && e.date === date && e.kind === 'caffeine')
    .map((e) => e.time)
    .filter(Boolean)
    .sort();
  return c.length ? c[c.length - 1] : null;
};

/**
 * Sleep > Light & rhythm: 1-tap morning sunlight (10 min), evening blue-light dim/off (with link to Auto Night Mode in Settings),
 * and caffeine cutoff (reading live caffeine logs from habitLog), plus a quiet sleep-quality link once enough nights are logged.
 */
export function CircadianCard({ day, entries, caffeineCutoff = '14:00' }: { day: DateKey; entries: readonly SleepEntry[]; caffeineCutoff?: string }) {
  const { t } = useTranslation();
  const { items: habits } = useLog('habitLog');
  const blueLight = useSettings((s) => s.blueLight);

  const morningRec = findTag(habits, day, TAG_MORNING_LIGHT);
  const blueRec = findTag(habits, day, TAG_BLUE_LIGHT);
  const caffOkRec = findTag(habits, day, TAG_CAFFEINE_OK);
  const lastCaff = latestCaffeineTime(habits, day);
  const caffBeforeCutoff = lastCaff !== null ? lastCaff <= caffeineCutoff : null;

  const toggleTag = async (sub: string, existing: HabitEntry | undefined) => {
    if (existing) {
      await logRemove('habitLog', existing.id);
    } else {
      await logCreate('habitLog', { kind: 'tag', category: 'general', sub, date: day, time: timeKeyOf() } as never);
    }
  };

  // Count how many of the last 7 days had morning sunlight
  const weekLight = useMemo(() => {
    const start = addDays(day, -6);
    const days = new Set<string>();
    for (const e of habits) {
      if (!e.deletedAt && e.kind === 'tag' && e.sub === TAG_MORNING_LIGHT && e.date >= start && e.date <= day) {
        days.add(e.date);
      }
    }
    return days.size;
  }, [habits, day]);

  // Quiet correlation: compare average sleep quality on nights following morning sunlight vs without (needs >= 3 nights each)
  const linkNote = useMemo(() => {
    const lightDays = new Set(habits.filter((e) => !e.deletedAt && e.kind === 'tag' && e.sub === TAG_MORNING_LIGHT).map((e) => e.date));
    const withL: number[] = [];
    const withoutL: number[] = [];
    for (const s of entries) {
      if (s.deletedAt || s.kind === 'nap' || !s.quality) continue;
      // Morning light on day D-1 helps sleep logged on morning D
      const prevDay = addDays(s.date, -1);
      if (lightDays.has(prevDay)) withL.push(s.quality);
      else withoutL.push(s.quality);
    }
    if (withL.length < 3 || withoutL.length < 3) return null;
    const avg = (a: number[]) => Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10;
    const a1 = avg(withL);
    const a2 = avg(withoutL);
    if (a1 <= a2) return null;
    return t('sleep.circ.link', { withLight: a1, without: a2 });
  }, [habits, entries, t]);

  const caffChecked = caffBeforeCutoff === true || (lastCaff === null && !!caffOkRec);

  return (
    <Card className="ui-stack sleep-circ" data-testid="sleep-circadian">
      <div className="sleep-circ__head">
        <h2 className="ui-card__title">{t('sleep.circ.title')}</h2>
        <span className="sleep-circ__count">{t('sleep.circ.weekCount', { count: weekLight })}</span>
      </div>

      <ul className="sleep-circ__list">
        <li className="sleep-circ__row">
          <Tick
            id={`circ-sun-${day}`}
            label={t('sleep.circ.morning')}
            checked={!!morningRec}
            onChange={() => void toggleTag(TAG_MORNING_LIGHT, morningRec)}
            data-testid="circ-morning-tick"
          />
          <label htmlFor={`circ-sun-${day}`} className="sleep-circ__body">
            <span className="sleep-circ__title">
              <Sun className="sleep-circ__ic" aria-hidden="true" />
              {t('sleep.circ.morning')}
            </span>
            <span className="sleep-circ__sub">{t('sleep.circ.morningSub')}</span>
          </label>
        </li>

        <li className="sleep-circ__row">
          <Tick
            id={`circ-blue-${day}`}
            label={t('sleep.circ.blue')}
            checked={!!blueRec}
            onChange={() => void toggleTag(TAG_BLUE_LIGHT, blueRec)}
            data-testid="circ-blue-tick"
          />
          <label htmlFor={`circ-blue-${day}`} className="sleep-circ__body">
            <span className="sleep-circ__title">
              <Moon className="sleep-circ__ic" aria-hidden="true" />
              {t('sleep.circ.blue')}
            </span>
            <span className="sleep-circ__sub">
              {blueLight.on
                ? t('sleep.circ.autoOn', { time: blueLight.start })
                : <Link to="/settings" className="sleep-circ__link">{t('sleep.circ.autoOff')}</Link>}
            </span>
          </label>
        </li>

        <li className="sleep-circ__row">
          <Tick
            id={`circ-caff-${day}`}
            label={t('sleep.circ.caff', { time: caffeineCutoff })}
            checked={caffChecked}
            disabled={lastCaff !== null}
            onChange={() => void toggleTag(TAG_CAFFEINE_OK, caffOkRec)}
            data-testid="circ-caff-tick"
          />
          <label htmlFor={`circ-caff-${day}`} className="sleep-circ__body">
            <span className="sleep-circ__title">
              <Coffee className="sleep-circ__ic" aria-hidden="true" />
              {lastCaff !== null
                ? t('sleep.circ.lastCaff', { time: lastCaff })
                : t('sleep.circ.caff', { time: caffeineCutoff })}
            </span>
            <span className="sleep-circ__sub">
              {lastCaff !== null
                ? (caffBeforeCutoff ? t('sleep.circ.caffOk', { time: caffeineCutoff }) : t('sleep.circ.caffLate', { time: caffeineCutoff }))
                : t('sleep.circ.caffSub')}
            </span>
          </label>
        </li>
      </ul>

      {linkNote && <p className="ui-muted sleep-circ__note" data-testid="sleep-circ-link">{linkNote}</p>}
    </Card>
  );
}
